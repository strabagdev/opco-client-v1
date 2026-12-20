import { OpcoApiError, type EntityRecord, type EntityRecordsResponse, type OpcoApi } from "./opco-api";
import { assertRecordsPage } from "./records-revision-contract";
import { assertRevisionMatches, assertRevisionRequestBinding, assertRevisionScope, revisionCanonical, RevisionReceiptError, validateRevisionDownload, type RevisionDownload } from "./revision-receipts";

type Scope = { ownerKey: string; contractId: string; entityTypeId: string };
/** A composed read must restart its whole run after a page revision failure. */
export type RecordsSnapshotApi = Pick<OpcoApi,"getEntityRecords"> & Partial<Pick<OpcoApi,"getRevisionRead"|"getOfflineRevisionManifest">> & {readonly recordsSnapshotRetryLimit?:0};
export type RecordsSnapshotProof = { readonly revision: string };
const proofs = new WeakMap<RecordsSnapshotProof, { scope: Scope; content: string }>();
export function assertRecordsSnapshotProof(proof: RecordsSnapshotProof, scope: Scope, records: EntityRecord[]) {
  const stored = proofs.get(proof);
  if (!stored || revisionCanonical(stored.scope) !== revisionCanonical(scope) || stored.content !== revisionCanonical(records)) {
    throw new RevisionReceiptError("RECORDS_COVERAGE_UNVERIFIED");
  }
}
/** Download first, verify every page and the terminal manifest, then permit one SQLite application. */
async function downloadRecordsSnapshotAttempt(input: Scope & {
  api: RecordsSnapshotApi;
  token: string; pageSize: number; maxPages: number; assertActive(): void;
  onPage(data: EntityRecordsResponse): void;
}) {
  const { api, token, contractId, entityTypeId, ownerKey } = input;
  if (!api.getRevisionRead || !api.getOfflineRevisionManifest) throw new RevisionReceiptError("RECORDS_COVERAGE_UNVERIFIED");
  const manifest = await api.getOfflineRevisionManifest(token, contractId, { ownerKey, isCurrent: () => { input.assertActive(); return true; } }).catch(error => {
    // Only an explicit missing manifest endpoint permits a legacy, non-destructive read.
    if (error instanceof OpcoApiError && error.status === 404) throw new RevisionReceiptError("RECORDS_REVISION_UNAVAILABLE");
    throw error;
  });
  const scope = { ...manifest.scope, ownerKey };
  assertRevisionScope(scope, manifest);
  if (scope.contractId !== contractId) throw new RevisionReceiptError("REVISION_SCOPE_MISMATCH");
  input.assertActive();
  let first: EntityRecordsResponse | undefined, revision: string | undefined;
  const records: EntityRecord[] = [], ids = new Set<string>();
  for (let page = 1; ; page++) {
    input.assertActive();
    const resource = { kind: "records" as const, entityTypeId, query: { page: String(page), pageSize: String(input.pageSize) } };
    const download: RevisionDownload = await api.getRevisionRead(token, contractId, resource, revision);
    input.assertActive();
    await validateRevisionDownload(download);
    await assertRevisionRequestBinding(contractId, resource, download);
    assertRevisionMatches(manifest, download.readRevision);
    if (revision && revision !== download.readRevision.revision) throw new RevisionReceiptError("REVISION_PAGES_MIXED");
    revision = download.readRevision.revision;
    // Bind pagination to the actual request, regardless of a transport's echoed resource.
    assertRecordsPage({ ...download, resource });
    const data = download.normalized as EntityRecordsResponse;
    if (first && (data.pagination.total !== first.pagination.total || data.pagination.totalPages !== first.pagination.totalPages)) throw new RevisionReceiptError("RECORDS_COVERAGE_INCOMPLETE");
    first ??= data;
    for (const record of data.records) {
      if (typeof record.id !== "string" || !record.id || ids.has(record.id) || !Number.isFinite(Date.parse(record.updatedAt))) throw new RevisionReceiptError("RECORDS_COVERAGE_INCOMPLETE");
      ids.add(record.id); records.push(record);
    }
    input.onPage(data);
    if (page === first.pagination.totalPages) break;
    if (page >= input.maxPages) throw new RevisionReceiptError("RECORDS_COVERAGE_INCOMPLETE");
  }
  if (records.length !== first.pagination.total) throw new RevisionReceiptError("RECORDS_COVERAGE_INCOMPLETE");
  const finalManifest = await api.getOfflineRevisionManifest(token, contractId, { ownerKey, expected: manifest });
  assertRevisionScope(scope, finalManifest);
  if (finalManifest.version !== manifest.version || finalManifest.representationVersion !== manifest.representationVersion || finalManifest.epoch !== manifest.epoch || finalManifest.readDefinitionsRevision !== manifest.readDefinitionsRevision || finalManifest.readBindingVector.revision !== manifest.readBindingVector.revision) throw new RevisionReceiptError("REVISION_REMOTE_CHANGED");
  input.assertActive();
  const proof = Object.freeze({ revision: revision! });
  proofs.set(proof, { scope: { ownerKey, contractId, entityTypeId }, content: revisionCanonical(records) });
  return { records, proof };
}

/** Legacy Core may hydrate the cache, but cannot authorize deletion or full coverage. */
async function downloadLegacyRecordsPages(input: Parameters<typeof downloadRecordsSnapshotAttempt>[0]) {
  const records = new Map<string, EntityRecord>();
  for (let page = 1; ; page++) {
    input.assertActive();
    const data = await input.api.getEntityRecords(input.token, input.contractId, input.entityTypeId, {page,pageSize:input.pageSize});
    input.assertActive();
    if (data.pagination.page !== page || data.pagination.pageSize !== input.pageSize ||
        !Number.isInteger(data.pagination.totalPages) || data.pagination.totalPages < 1 ||
        !Number.isInteger(data.pagination.total) || data.pagination.total < 0) throw new RevisionReceiptError("RECORDS_COVERAGE_INCOMPLETE");
    for (const record of data.records) {
      if (typeof record.id !== "string" || !record.id || !Number.isFinite(Date.parse(record.updatedAt))) throw new RevisionReceiptError("RECORDS_COVERAGE_INCOMPLETE");
      const previous = records.get(record.id);
      if (!previous || Date.parse(previous.updatedAt) <= Date.parse(record.updatedAt)) records.set(record.id,record);
    }
    input.onPage(data);
    if (page >= data.pagination.totalPages) break;
    if (page >= input.maxPages) throw new RevisionReceiptError("RECORDS_COVERAGE_INCOMPLETE");
  }
  return {records:[...records.values()],proof:undefined};
}
export async function downloadRecordsSnapshot(input: Parameters<typeof downloadRecordsSnapshotAttempt>[0]) {
  let originalRevisionError: unknown;
  const retryable = ["REVISION_REMOTE_CHANGED","REVISION_PAGES_MIXED","READ_REVISION_CHANGED"];
  for (let attempt = 0; ; attempt++) {
    try { return await downloadRecordsSnapshotAttempt(input); }
    catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (attempt === 0 && input.api.recordsSnapshotRetryLimit !== 0 && code === "RECORDS_REVISION_UNAVAILABLE") return downloadLegacyRecordsPages(input);
      if (attempt >= (input.api.recordsSnapshotRetryLimit === 0 ? 0 : 1) || !retryable.includes(code)) {
        // A pinned outer read may reject the retry's new binding locally. Retain the actual HTTP409,
        // while allowing later authorization, SQL or content errors to surface in their own right.
        if (attempt >= 1 && error instanceof RevisionReceiptError && retryable.includes(code) &&
            originalRevisionError instanceof OpcoApiError && originalRevisionError.status === 409) throw originalRevisionError;
        throw error;
      }
      originalRevisionError = error;
      input.assertActive();
    }
  }
}
