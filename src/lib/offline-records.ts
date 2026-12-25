import { RevisionReceiptError } from "./revision-receipts";
import { downloadRecordsSnapshot, type RecordsSnapshotProof, type RecordsSnapshotApi } from "./records-refresh-proof";
import { relationKind } from "./relation-cardinality";
import { createClientRequestId } from "./client-request-id";
import {
  EntityField,
  EntityRecord,
  EntityRecordPagination,
  EntityRecordsQuery,
  EntityRecordValue,
  OpcoApi,
  OpcoApiError,
  OpcoNetworkError,
} from "./opco-api";
import type { StateUpdateSyncErrorDetails } from "./state-update-offline";
import { classifySyncTelemetryError, SyncTelemetryStore } from "./sync-telemetry";

export type RecordSyncStatus = "synced" | "pending_create" | "pending_update" | "syncing" | "failed" | "conflict";

export class RecordLocalIdentityConflictError extends Error {
  readonly code = "LOCAL_RECORD_IDENTITY_CONFLICT";

  constructor() {
    super("El mismo registro tiene otra edición local pendiente. Revisa los cambios locales antes de reintentar; se conservó todo el trabajo local.");
    this.name = "RecordLocalIdentityConflictError";
  }
}

export type CachedEntityRecord = EntityRecord & {
  conflictRemoteDisplayName?: string | null;
  conflictRemoteUpdatedAt?: string | null;
  conflictRemoteValues?: Record<string, EntityRecordValue> | null;
  localId: string;
  remoteUpdatedAt: string | null;
  serverId: string | null;
  syncErrorCode?: string | null;
  syncErrorMessage?: string | null;
  syncStatus: RecordSyncStatus;
};

export type PendingOperationType = "CREATE" | "UPDATE" | "STATE_UPDATE" | "STATE_UPDATE_INDEPENDENT";

export type PendingOperation = {
  attempts: number;
  clientRequestId: string;
  contractId: string;
  createdAt: string;
  entityTypeId: string;
  id: string;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  localRecordId: string;
  operation: PendingOperationType;
  ownerKey: string;
  payload: OfflineRecordPayload | Record<string, unknown>;
  serverRecordId: string | null;
  updatedAt: string;
};

export type RecordUpdateCommand = {
  clientRequestId: string;
  expectedUpdatedAt: string;
  intentId: string;
  values: Record<string, EntityRecordValue>;
};

export type RecordCreateCommand = {
  clientRequestId: string;
  intentId: string;
  values: Record<string, EntityRecordValue>;
};

export type PreparedRecordUpdate = {
  command: RecordUpdateCommand | null;
  operation: PendingOperation;
  recovering: boolean;
};

export type OfflineRecordPayload = {
  clientRequestId?: string;
  intentId?: string;
  lastErrorDetails?: StateUpdateSyncErrorDetails | null;
  lastErrorHttpStatus?: number | null;
  integerReplacementRejected?: boolean;
  sentCreateCommand?: RecordCreateCommand;
  sentCommand?: RecordUpdateCommand;
  rejectedCommand?: RecordUpdateCommand;
  replacementOf?: string;
  values: Record<string, EntityRecordValue>;
};

export type CachedRecordsResult = {
  fromCache: boolean;
  offline: boolean;
  pagination: EntityRecordPagination;
  records: CachedEntityRecord[];
};

export type RecordsSyncSummary = {
  conflictCount: number;
  failedCount: number;
  pendingCount: number;
  syncingCount: number;
};

export type RecordsFailedOperationDiagnostics = {
  entityTypeId: string;
  hasStructuredDetails: boolean;
  lastErrorCode: string | null;
  lastErrorDetails: StateUpdateSyncErrorDetails | null;
  lastHttpStatus: number | null;
  lastErrorMessage: string | null;
  localRecordId: string;
  manualRetryToken: string | null;
  manualRetryable: boolean;
  operation: Extract<PendingOperationType, "CREATE" | "UPDATE">;
  retryCount: number;
  serverRecordId: string | null;
  syncErrorCode: string | null;
  syncErrorMessage: string | null;
  syncStatus: RecordSyncStatus;
  updatedAt: string;
};

export type RecordCacheStatusCounts = {
  conflict: number;
  failed: number;
  pendingCreate: number;
  pendingUpdate: number;
  synced: number;
  total: number;
};

export type RecordsScopeFingerprint = {
  contract: string;
  entity: string;
  owner: string;
  scope: string;
};

export type RecordsReconcileDiagnostics = {
  afterReconcile: RecordCacheStatusCounts;
  afterUpsert: RecordCacheStatusCounts;
  reconcileScope: RecordsScopeFingerprint;
  writeScope: RecordsScopeFingerprint;
};

export type RecordsRefreshDiagnostics = {
  afterReconcile?: RecordCacheStatusCounts;
  afterUpsert?: RecordCacheStatusCounts;
  beforeRefresh?: RecordCacheStatusCounts;
  beforeRender?: RecordCacheStatusCounts;
  lastHttpStatus: number | null;
  pages: { count: number; page: number; pageSize: number }[];
  recordsFetched: number;
  readScope?: RecordsScopeFingerprint;
  reconcileScope?: RecordsScopeFingerprint;
  remoteTotal: number | null;
  totalPages: number | null;
  writeScope?: RecordsScopeFingerprint;
};

export type RecordOutboxConsistencyIssueCode =
  | "ORPHANED_LOCAL_INTENT"
  | "ORPHANED_OUTBOX"
  | "INCONSISTENT_COMPLETION";

export type RecordOutboxConsistencyIssue = {
  code: RecordOutboxConsistencyIssueCode;
  contract: string;
  entity: string;
  localRecord: string;
  operation: "CREATE" | "UPDATE" | "none";
  operationId: string | null;
  owner: string;
  syncStatus: RecordSyncStatus | "missing-record";
};

export type RecordOutboxConsistency = {
  ok: boolean;
  issueCounts: Record<RecordOutboxConsistencyIssueCode, number>;
  issues: RecordOutboxConsistencyIssue[];
  scope: RecordsScopeFingerprint;
};

export type OfflineRecordStore = {
  getIntegerResolutionSnapshot?(input: RecordIdentityInput): Promise<import('./integer-replacement-resolution').IntegerResolutionSnapshot | null>;
  resolveIntegerReplacement?(input: RecordIdentityInput & { snapshot: import('./integer-replacement-resolution').IntegerResolutionSnapshot; definition: import('./opco-api').EntityDefinition; choices: Record<string,string>; isActive(): boolean }): Promise<CachedEntityRecord>;

  countPendingOperations(ownerKey: string): Promise<number>;
  clearOrphanedFailedRecordNotice(input: RecordIdentityInput): Promise<CachedEntityRecord>;
  createLocalRecord(input: CreateLocalRecordInput): Promise<CachedEntityRecord>;
  discardFailedRecord(input: DiscardFailedRecordInput): Promise<CachedEntityRecord | null>;
  getCachedRecord(input: RecordIdentityInput & { appViewId?: string; date?: string; identity?: import("./opco-api").CompositeStateIdentity }): Promise<CachedEntityRecord | null>;
  getRecordCacheStatusCounts(input: BaseScopedInput): Promise<RecordCacheStatusCounts>;
  getRecordOutboxConsistency(input: BaseScopedInput): Promise<RecordOutboxConsistency>;
  getRecordsSyncSummary(input: RecordsSyncSummaryInput): Promise<RecordsSyncSummary>;
  listCachedRecords(input: ListCachedRecordsInput): Promise<CachedRecordsResult>;
  listFailedRecordOperations(input: ListFailedRecordOperationsInput): Promise<RecordsFailedOperationDiagnostics[]>;
  listProblemRecords(input: ListProblemRecordsInput): Promise<CachedEntityRecord[]>;
  listUniqueValidationRecords(input: BaseScopedInput): Promise<CachedEntityRecord[]>;
  captureRecordsRefreshFence?(input: BaseScopedInput & {isActive?: () => boolean}): Promise<RecordsRefreshFence>;
  reconcileRemoteRecordsSnapshot(input: ReconcileRemoteRecordsSnapshotInput): Promise<RecordsReconcileDiagnostics | void>;
  retryFailedRecord(input: RetryFailedRecordInput): Promise<CachedEntityRecord>;
  resolveRecordConflictWithLocal(input: ResolveRecordConflictInput & { api: Pick<OpcoApi, "getEntityRecord">; token: string }): Promise<CachedEntityRecord>;
  resolveRecordConflictWithRemote(input: ResolveRecordConflictInput & { api: Pick<OpcoApi, "getEntityRecord">; token: string }): Promise<CachedEntityRecord>;
  updateLocalRecord(input: UpdateLocalRecordInput): Promise<CachedEntityRecord>;
  upsertRemoteRecords(input: UpsertRemoteRecordsInput): Promise<void>;
} & Partial<Pick<SyncTelemetryStore, "getSyncTelemetry" | "markSyncError" | "markSyncPhase" | "markSyncPhaseCompleted">>;

const FULL_REFRESH_PAGE_SIZE = 100;
const FULL_REFRESH_MAX_PAGES = 1_000;

class RecordsRefreshInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RecordsRefreshInvariantError";
  }
}

type BaseScopedInput = {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
};

export type ListCachedRecordsInput = BaseScopedInput & {
  direction?: "asc" | "desc";
  fieldIdHasValue?: string;
  fields?: EntityField[];
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: EntityRecordsQuery["sort"];
};

export type ListProblemRecordsInput = BaseScopedInput;

export type RecordsSyncSummaryInput = {
  contractId: string;
  ownerKey: string;
};

export type ListFailedRecordOperationsInput = RecordsSyncSummaryInput & {
  limit?: number;
};

export type RecordIdentityInput = BaseScopedInput & {
  recordId: string;
};

export type CreateLocalRecordInput = BaseScopedInput & {
  clientRequestId?: string;
  fields?: EntityField[];
  localId?: string;
  values: Record<string, EntityRecordValue>;
};

export type UpdateLocalRecordInput = BaseScopedInput & {
  fields?: EntityField[];
  recordId: string;
  values: Record<string, EntityRecordValue>;
};

export type ResolveRecordConflictInput = RecordIdentityInput & {
  fields?: EntityField[];
};

export type RetryFailedRecordInput = RecordIdentityInput;

export type DiscardFailedRecordInput = RecordIdentityInput & {
  api: Pick<OpcoApi, "getEntityRecord">;
  token: string;
};

export type UpsertRemoteRecordsInput = BaseScopedInput & {
  cachedAt?: string;
  records: EntityRecord[];
};

export type RecordsRefreshFence = {generation: string; rows: Record<string, string>};
export type ReconcileRemoteRecordsSnapshotInput = UpsertRemoteRecordsInput & {
  proof?: RecordsSnapshotProof;
  fence?: RecordsRefreshFence;
  isActive?: () => boolean;
};

export class RecordsReadCancelledError extends Error {
  readonly code = "RECORDS_READ_CANCELLED";
  constructor() { super("La lectura de registros ya no está activa."); }
}

export function assertRecordsReadActive(isActive?: () => boolean) {
  if (isActive && !isActive()) throw new RecordsReadCancelledError();
}

type RecordsReadOptions = {
  isActive?(): boolean;
  onNetworkFallback?(error: unknown): void;
};

export type LoadRecordsParams = BaseScopedInput & RecordsReadOptions & {
  api: Pick<OpcoApi, "getEntityRecords">;
  direction?: "asc" | "desc";
  fieldIdHasValue?: string;
  fields?: EntityField[];
  page?: number;
  pageSize?: number;
  search?: string;
  sort?: EntityRecordsQuery["sort"];
  store: OfflineRecordStore;
  token: string;
};

export async function loadRecordsWithOfflineCache({
  api,
  contractId,
  entityTypeId,
  direction,
  fieldIdHasValue,
  fields,
  ownerKey,
  page = 1,
  pageSize = 25,
  search,
  sort,
  store,
  token,
  isActive,
  onNetworkFallback,
}: LoadRecordsParams): Promise<CachedRecordsResult> {
  try {
    assertRecordsReadActive(isActive);
    const remote = await api.getEntityRecords(token, contractId, entityTypeId, {
      page,
      pageSize,
      direction,
      fieldIdHasValue,
      search,
      sort,
    });

    assertRecordsReadActive(isActive);
    await store.upsertRemoteRecords({
      contractId,
      entityTypeId,
      ownerKey,
      records: remote.records,
    });

    assertRecordsReadActive(isActive);
    const cached = await store.listCachedRecords({
      contractId,
      entityTypeId,
      ownerKey,
      page,
      pageSize,
      direction,
      fieldIdHasValue,
      fields,
      search,
      sort,
    });
    assertRecordsReadActive(isActive);
    return cached;
  } catch (error) {
    assertRecordsReadActive(isActive);
    if (isNetworkLikeError(error)) {
      onNetworkFallback?.(error);
      const cached = await store.listCachedRecords({
        contractId,
        entityTypeId,
        ownerKey,
        page,
        pageSize,
        direction,
        fieldIdHasValue,
        fields,
        search,
        sort,
      });
      assertRecordsReadActive(isActive);

      return {
        ...cached,
        fromCache: true,
        offline: true,
      };
    }

    throw error;
  }
}

export type RefreshEntityRecordsCacheParams = BaseScopedInput & RecordsReadOptions & {
  api: RecordsSnapshotApi;
  onDiagnostics?: (diagnostics: RecordsRefreshDiagnostics) => void;
  pageSize?: number;
  resultPageSize?: number;
  store: Pick<OfflineRecordStore, "listCachedRecords" | "reconcileRemoteRecordsSnapshot" | "captureRecordsRefreshFence"> &
    Partial<Pick<OfflineRecordStore, "getRecordCacheStatusCounts">> &
    Partial<Pick<SyncTelemetryStore, "markSyncError" | "markSyncPhase" | "markSyncPhaseCompleted">>;
  suppressNetworkTelemetry?: boolean;
  token: string;
};

const refreshGenerations = new WeakMap<object, Map<string, object>>();

export async function refreshEntityRecordsCache({
  api,
  contractId,
  entityTypeId,
  ownerKey,
  onDiagnostics,
  pageSize = FULL_REFRESH_PAGE_SIZE,
  resultPageSize = 25,
  store,
  suppressNetworkTelemetry = false,
  token,
  isActive,
  onNetworkFallback,
}: RefreshEntityRecordsCacheParams): Promise<CachedRecordsResult> {
  const generationScope = JSON.stringify([ownerKey, contractId, entityTypeId]);
  const generations = refreshGenerations.get(store) ?? new Map<string, object>();
  refreshGenerations.set(store, generations);
  const generation = {};
  generations.set(generationScope, generation);
  const callerIsActive = isActive;
  isActive = () => (!callerIsActive || callerIsActive()) && generations.get(generationScope) === generation;
  assertRecordsReadActive(isActive);
  let currentTelemetryPhase: "refreshing" | "reconciling" = "refreshing";
  const diagnostics: RecordsRefreshDiagnostics = {
    lastHttpStatus: null,
    pages: [],
    recordsFetched: 0,
    readScope: fingerprintRecordsScope({ contractId, entityTypeId, ownerKey }),
    reconcileScope: fingerprintRecordsScope({ contractId, entityTypeId, ownerKey }),
    remoteTotal: null,
    totalPages: null,
    writeScope: fingerprintRecordsScope({ contractId, entityTypeId, ownerKey }),
  };

  diagnostics.beforeRefresh = await store.getRecordCacheStatusCounts?.({ contractId, entityTypeId, ownerKey });
  assertRecordsReadActive(isActive);

  if (!suppressNetworkTelemetry) {
    await store.markSyncPhase?.({
      attemptedAt: new Date().toISOString(),
      contractId,
      entityTypeId,
      ownerKey,
      phase: "refreshing",
    });
  }

  try {
    const fence = await store.captureRecordsRefreshFence?.({ ownerKey, contractId, entityTypeId, isActive });
    const { records, proof } = await downloadRecordsSnapshot({ api, token, ownerKey, contractId, entityTypeId, pageSize,
      maxPages: FULL_REFRESH_MAX_PAGES, assertActive: () => assertRecordsReadActive(isActive),
      onPage(remote) {
        if (remote.pagination.page === 1) { diagnostics.pages = []; diagnostics.recordsFetched = 0; }
        diagnostics.lastHttpStatus = 200;
        diagnostics.pages.push({ count: remote.records.length, page: remote.pagination.page, pageSize });
        diagnostics.recordsFetched += remote.records.length;
        diagnostics.remoteTotal = remote.pagination.total;
        diagnostics.totalPages = remote.pagination.totalPages;
      },
    });
    // Legacy pages may hydrate, but never certify a complete source for workflow preparation.
    if (!proof) diagnostics.remoteTotal = null;

    assertRecordsReadActive(isActive);
    if (!suppressNetworkTelemetry) {
      await store.markSyncPhaseCompleted?.({
        contractId,
        entityTypeId,
        ownerKey,
        phase: "refreshing",
      });
      assertRecordsReadActive(isActive);
      await store.markSyncPhase?.({
        contractId,
        entityTypeId,
        ownerKey,
        phase: "reconciling",
      });
    }
    assertRecordsReadActive(isActive);
    currentTelemetryPhase = "reconciling";
    const reconcileDiagnostics = await store.reconcileRemoteRecordsSnapshot({
      contractId,
      entityTypeId,
      ownerKey,
      records,
      proof, fence, isActive,
    });
    assertRecordsReadActive(isActive);
    diagnostics.afterUpsert = reconcileDiagnostics?.afterUpsert;
    diagnostics.afterReconcile = reconcileDiagnostics?.afterReconcile ?? await store.getRecordCacheStatusCounts?.({ contractId, entityTypeId, ownerKey });
    diagnostics.writeScope = reconcileDiagnostics?.writeScope ?? diagnostics.writeScope;
    diagnostics.reconcileScope = reconcileDiagnostics?.reconcileScope ?? diagnostics.reconcileScope;
    onDiagnostics?.(diagnostics);
    if ((diagnostics.remoteTotal ?? 0) > 0 && (diagnostics.recordsFetched > 0 || records.length > 0) && diagnostics.afterReconcile?.synced === 0) {
      throw new RecordsRefreshInvariantError("El refresco remoto devolvio registros, pero el cache local quedo sin registros sincronizados.");
    }
    if (!suppressNetworkTelemetry) {
      assertRecordsReadActive(isActive);
      await store.markSyncPhaseCompleted?.({
        contractId,
        entityTypeId,
        ownerKey,
        phase: "reconciling",
      });
    }
    assertRecordsReadActive(isActive);

    const cached = await store.listCachedRecords({
      contractId,
      entityTypeId,
      ownerKey,
      page: 1,
      pageSize: resultPageSize,
    });
    assertRecordsReadActive(isActive);
    diagnostics.beforeRender = await store.getRecordCacheStatusCounts?.({ contractId, entityTypeId, ownerKey });
    onDiagnostics?.(diagnostics);

    return {
      ...cached,
      fromCache: false,
      offline: false,
    };
  } catch (error) {
    assertRecordsReadActive(isActive);
    if (error instanceof RecordsReadCancelledError) throw error;
    if (error instanceof RecordsRefreshInvariantError) {
      onDiagnostics?.(diagnostics);
      await store.markSyncError?.({
        code: "SQLITE",
        contractId,
        entityTypeId,
        ownerKey,
        phase: currentTelemetryPhase,
      });
      throw error;
    }

    if (error instanceof OpcoApiError) {
      diagnostics.lastHttpStatus = error.status;
    }
    onDiagnostics?.(diagnostics);
    if (!(suppressNetworkTelemetry && isNetworkLikeError(error))) {
      await store.markSyncError?.({
        code: classifySyncTelemetryError(error),
        contractId,
        entityTypeId,
        ownerKey,
        phase: currentTelemetryPhase,
      });
    }

    if (currentTelemetryPhase === "refreshing" && isNetworkLikeError(error)) {
      onNetworkFallback?.(error);
      const cached = await store.listCachedRecords({
        contractId,
        entityTypeId,
        ownerKey,
        page: 1,
        pageSize: resultPageSize,
      });
      assertRecordsReadActive(isActive);

      return {
        ...cached,
        fromCache: true,
        offline: true,
      };
    }

    if (error instanceof RevisionReceiptError) {
      const degraded = new Error("No se pudo verificar una descarga completa de Opco. Se conserva la copia local anterior; vuelve a actualizar para comprobar la cobertura.");
      Object.assign(degraded, {code:"RECORDS_COVERAGE_DEGRADED",reason:error.code});
      throw degraded;
    }
    throw error;
  }
}

export type LoadRecordParams = BaseScopedInput & RecordsReadOptions & {
  knownOffline?:boolean;
  api: Pick<OpcoApi, "getEntityRecord">;
  recordId: string;
  store: Pick<OfflineRecordStore, "getCachedRecord" | "upsertRemoteRecords">;
  token: string;
};

export async function loadRecordWithOfflineCache({
  api,
  knownOffline=false, isActive,
  contractId,
  entityTypeId,
  ownerKey,
  recordId,
  store,
  token,
}: LoadRecordParams): Promise<{ fromCache: boolean; offline: boolean; record: CachedEntityRecord | null }> {
  assertRecordsReadActive(isActive);
  const cachedBeforeRemote = await store.getCachedRecord({ contractId, entityTypeId, ownerKey, recordId });

  assertRecordsReadActive(isActive);
  if(knownOffline)return{fromCache:true,offline:true,record:cachedBeforeRemote};

  if (cachedBeforeRemote && !cachedBeforeRemote.serverId) {
    return {
      fromCache: true,
      offline: false,
      record: cachedBeforeRemote,
    };
  }

  const remoteRecordId = cachedBeforeRemote?.serverId ?? recordId;

  try {
    const remote = await api.getEntityRecord(token, contractId, entityTypeId, remoteRecordId);

    assertRecordsReadActive(isActive);
    await store.upsertRemoteRecords({
      contractId,
      entityTypeId,
      ownerKey,
      records: [remote.record],
    });

    return {
      fromCache: false,
      offline: false,
      record: await store.getCachedRecord({ contractId, entityTypeId, ownerKey, recordId }),
    };
  } catch (error) {
    assertRecordsReadActive(isActive);
    if (isNetworkLikeError(error)) {
      return {
        fromCache: true,
        offline: true,
        record: await store.getCachedRecord({ contractId, entityTypeId, ownerKey, recordId }),
      };
    }

    const cached = await store.getCachedRecord({ contractId, entityTypeId, ownerKey, recordId });

    if (cached && cached.syncStatus !== "synced") {
      return {
        fromCache: true,
        offline: false,
        record: cached,
      };
    }

    throw error;
  }
}

/** Edit is an exact local/server alias of the requested owner's row, never a create fallback. */
export function requireEditableRecord(record:CachedEntityRecord|null,input:{ownerKey:string;contractId:string;entityTypeId:string;recordId?:string}){
 if(!record||!input.recordId)throw new Error("Este registro no está guardado en este dispositivo. Conéctate para consultarlo; no se abrió un formulario de creación.");
 if(![record.localId,record.serverId].includes(input.recordId))throw new Error("La identidad del registro no corresponde a esta edición. No se eligió otro registro.");
 return record;
}

export function fingerprintRecordsScope({ contractId, entityTypeId, ownerKey }: BaseScopedInput): RecordsScopeFingerprint {
  return {
    contract: fingerprintValue(contractId),
    entity: fingerprintValue(entityTypeId),
    owner: fingerprintValue(ownerKey),
    scope: fingerprintValue(`${ownerKey}\u001f${contractId}\u001f${entityTypeId}`),
  };
}

function fingerprintValue(value: string) {
  let hash = 0x811c9dc5;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
}

export type SaveRecordParams = BaseScopedInput & {
  fields?: EntityField[];
  mode: "create" | "edit";
  recordId?: string;
  store: Pick<OfflineRecordStore, "createLocalRecord" | "updateLocalRecord">;
  values: Record<string, EntityRecordValue>;
};

export async function saveRecordLocally({
  contractId,
  entityTypeId,
  fields = [],
  mode,
  ownerKey,
  recordId,
  store,
  values,
}: SaveRecordParams) {
  if (mode === "create") {
    return store.createLocalRecord({
      clientRequestId: createClientRequestId(),
      contractId,
      entityTypeId,
      fields,
      ownerKey,
      values,
    });
  }

  if (!recordId) {
    throw new Error("No se encontro el registro a editar.");
  }

  return store.updateLocalRecord({
    contractId,
    entityTypeId,
    fields,
    ownerKey,
    recordId,
    values,
  });
}

export type ConflictDifference = {
  fieldId: string | null;
  fieldKey: string;
  fieldType: EntityField["type"] | null;
  label: string;
  localValue: EntityRecordValue | undefined;
  relationTargetEntityTypeId: string | null;
  technicalLocalValue: unknown;
  technicalRemoteValue: unknown;
  remoteValue: EntityRecordValue | undefined;
};

export function getConflictDifferences(
  fields: EntityField[],
  record: Pick<CachedEntityRecord, "conflictRemoteValues" | "values">,
) {
  const remoteValues = record.conflictRemoteValues ?? {};
  const keys = new Set([...Object.keys(record.values), ...Object.keys(remoteValues)]);
  const fieldsByKey = new Map(fields.map((field) => [field.key, field]));
  const differences: ConflictDifference[] = [];

  for (const key of keys) {
    const localValue = record.values[key];
    const remoteValue = remoteValues[key];

    const field = fieldsByKey.get(key) ?? null;

    if (areConflictValuesEqual(field, localValue, remoteValue)) {
      continue;
    }

    differences.push({
      fieldId: field?.id ?? null,
      fieldKey: key,
      fieldType: field?.type ?? null,
      label: field?.name ?? "Campo",
      localValue,
      relationTargetEntityTypeId: field ? getRelationTargetEntityTypeId(field) : null,
      remoteValue,
      technicalLocalValue: field?.type === "RELATION" ? normalizeRelationConflictIdentity(field, localValue) : localValue,
      technicalRemoteValue: field?.type === "RELATION" ? normalizeRelationConflictIdentity(field, remoteValue) : remoteValue,
    });
  }

  return differences.sort((a, b) => {
    const aOrder = fields.find((field) => field.key === a.fieldKey)?.order ?? Number.MAX_SAFE_INTEGER;
    const bOrder = fields.find((field) => field.key === b.fieldKey)?.order ?? Number.MAX_SAFE_INTEGER;

    return aOrder - bOrder || a.label.localeCompare(b.label);
  });
}

function areConflictValuesEqual(
  field: EntityField | null,
  localValue: EntityRecordValue | undefined,
  remoteValue: EntityRecordValue | undefined,
) {
  if (field?.type === "RELATION") {
    return JSON.stringify(normalizeRelationConflictIdentity(field, localValue)) ===
      JSON.stringify(normalizeRelationConflictIdentity(field, remoteValue));
  }

  return JSON.stringify(localValue) === JSON.stringify(remoteValue);
}

function normalizeRelationConflictIdentity(field: EntityField, value: EntityRecordValue | undefined): unknown {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (isManyRelationField(field) || Array.isArray(value)) {
    const items = Array.isArray(value) ? value : [value];

    return items.map((item) => readRelationRecordId(item)).filter(Boolean).sort();
  }

  return readRelationRecordId(value);
}

export function createLocalRecordId() {
  return `local_${createClientRequestId()}`;
}

export function buildLocalDisplayName(values: Record<string, EntityRecordValue>) {
  const firstValue = Object.values(values).find((value) => {
    if (value === null || value === undefined) {
      return false;
    }

    if (typeof value === "string") {
      return value.trim().length > 0;
    }

    return typeof value === "number" || typeof value === "boolean";
  });

  return firstValue === undefined || firstValue === null ? "Registro sin nombre" : String(firstValue);
}

export function normalizeRecordValuesForPersistence(
  fields: EntityField[],
  values: Record<string, EntityRecordValue>,
) {
  if (fields.length === 0) {
    return values;
  }

  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => {
      const field = fields.find((item) => item.key === key);

      return [key, field ? normalizeRecordValueForPersistence(field, value) : value];
    }),
  ) as Record<string, EntityRecordValue>;
}

function normalizeRecordValueForPersistence(field: EntityField, value: EntityRecordValue): EntityRecordValue {
  if (field.type !== "RELATION") {
    return value;
  }

  const many = isManyRelationField(field);

  if (value === null) {
    return null;
  }

  if (many && Array.isArray(value)) {
    return value
      .map((item) => readRelationRecordId(item))
      .filter((item): item is string => Boolean(item));
  }

  if (!many && typeof value === "string") {
    return value;
  }

  if (many && typeof value === "string") {
    return value;
  }

  const relationId = readRelationRecordId(value);

  return relationId ?? value;
}

function isManyRelationField(field: EntityField) {
  return relationKind(field.config) === "MANY";
}

function getRelationTargetEntityTypeId(field: EntityField) {
  if (field.type !== "RELATION") {
    return null;
  }

  const config = readObject(field.config);
  const relationConfig = readObject(config?.relation);
  const candidates = [
    relationConfig?.targetEntityTypeId,
    relationConfig?.relatedEntityTypeId,
    config?.targetEntityTypeId,
    config?.relatedEntityTypeId,
  ];

  return candidates.find((candidate): candidate is string => typeof candidate === "string" && candidate.trim().length > 0) ?? null;
}

function readRelationRecordId(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object" && "id" in value && typeof value.id === "string") {
    return value.id;
  }

  return null;
}

function readObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function isNetworkLikeError(error: unknown) {
  return error instanceof OpcoNetworkError || !(error instanceof Error && "code" in error);
}
