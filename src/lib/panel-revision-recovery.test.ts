import { describe, expect, it, vi } from "vitest";
import { RevisionReceiptError, revisionHash, type RevisionDownload, type RevisionManifest, type RevisionResource } from "./revision-receipts";
import { getPanelReadEvents, subscribePanelReadEvents } from "./panel-read-diagnostics";
import { OpcoApiError, OpcoNetworkError, type PanelAppView, type PanelResponse } from "./opco-api";
const { loadPanelDatasetWithOfflineCache: load } = await import(process.env.PANEL_RECOVERY_BASE_MODULE ?? "./offline-panels") as typeof import("./offline-panels");
const hex = (n: number) => n.toString(16).padStart(64, "0");
const view: PanelAppView = { id: "view", name: "Synthetic panel", slug: "panel", type: "PANEL", icon: null, sortOrder: 0, configRevision: hex(99), config: { schemaVersion: 1, datasets: [], filters: [], modules: [] } };
const query = { datasetId: "history", page: 1, pageSize: 25, filters: { date: "2026-11-30" }, search: "" };
function deferred() { let resolve!: () => void; const promise = new Promise<void>(r => { resolve = r; }); return { resolve, promise }; }
function fixture(mutations = 1, during: "panel" | "views" = "panel") {
  let version = 1, remaining = mutations, current = true;
  const requests: { kind: string; requestId?: string }[] = [];
  const scope = { userId: "user", organizationId: "org", applicationId: "app", contractId: "contract", authorizationFingerprint: hex(80) };
  const manifest = (): RevisionManifest => ({ version: 1, representationVersion: 1, mode: "shadow", reuseAllowed: false, epoch: "epoch", scope,
    readDefinitionsRevision: hex(99), readBindingVector: { version: 1, representationVersion: 1, available: true, revision: hex(version) } });
  const panel = (datasetId = "history"): PanelResponse => ({ appView: { id: view.id, name: view.name, slug: view.slug ?? "panel" }, schemaVersion: 1, configRevision: view.configRevision!,
    calculatedAt: "2026-11-30T12:00:00Z", filters: [], modules: [], datasets: [{ id: datasetId, schema: { fields: [] }, pagination: { page: 1, pageSize: 25, total: 1, hasMore: false }, rows: [{ id: "exact-row", values: { value: version } }] }] });
  const api = { getReady: vi.fn(async () => ({ status: "ready" })),
    getOfflineRevisionManifest: vi.fn(async () => manifest()), getPanel: vi.fn(async () => panel()),
    getRevisionRead: vi.fn(async (_token: string, _contract: string, resource: RevisionResource, _expected?: string, transport?: { headers?: Record<string, string> }): Promise<RevisionDownload> => {
      requests.push({ kind: resource.kind, requestId: transport?.headers?.["X-Opco-Request-Id"] });
      if (resource.kind === during && remaining > 0) { remaining--; version++; }
      const data = resource.kind === "views" ? { views: [view] } : panel(String(resource.query?.datasetId ?? "history"));
      return { resource, data, normalized: data, readRevision: { version: 1, representationVersion: 1, mode: "shadow", reuseAllowed: false, clientMaySkipReads: false, coverageCertified: false,
        revision: hex(version), manifestVectorRevision: hex(version), epoch: "epoch", authorizationFingerprint: scope.authorizationFingerprint,
        selectionFingerprint: hex(60), requestFingerprint: hex(61), contentHash: await revisionHash(data), snapshot: { isolation: "repeatable-read", at: "2026-11-30T12:00:00Z" } } };
    }) };
  const store = { getPanelSnapshot: vi.fn(async () => null), upsertPanelSnapshot: vi.fn(async () => {}), beginConsultationRevision: vi.fn(async () => {}),
    commitConsultationRevision: vi.fn(async () => {}), recordConsultationRevisionStatus: vi.fn(async () => {}) };
  const input: Parameters<typeof load>[0] = { api, appView: view, appViewId: view.id, configRevision: view.configRevision, contractId: "contract", ownerKey: "org:user", token: "synthetic-A", query, store: store as unknown as Parameters<typeof load>[0]["store"], isActive: () => current };
  return { api, store, input, requests, panel, retire: () => { current = false; } };
}
describe("bounded recovery of a PANEL revision race in the existing read generation", () => {
  it("reobtains manifest and assignments once, accepting only the new coherent response", async () => {
    const f = fixture(), result = await load(f.input);
    expect(result.fromCache).toBe(false); expect(result.panel.datasets[0].rows[0].values.value).toBe(2);
    expect(f.api.getReady).toHaveBeenCalledOnce(); expect(f.api.getOfflineRevisionManifest).toHaveBeenCalledTimes(3);
    expect(f.requests.map(r => r.kind)).toEqual(["views", "panel", "views", "panel"]);
    expect(new Set(f.requests.filter(r => r.kind === "panel").map(r => r.requestId)).size).toBe(1);
    expect(f.store.upsertPanelSnapshot).toHaveBeenCalledOnce(); expect(f.store.commitConsultationRevision).toHaveBeenCalledOnce(); expect(f.api.getPanel).not.toHaveBeenCalled();
    expect(f.store.upsertPanelSnapshot.mock.calls[0]).toBeDefined(); expect(f.store.getPanelSnapshot).not.toHaveBeenCalled();
  });
  it("also renegotiates a changed preflight without downgrading to unversioned GET", async () => {
    const f = fixture(1, "views"), result = await load(f.input);
    expect(result.panel.datasets[0].rows[0].values.value).toBe(2); expect(f.requests.map(r => r.kind)).toEqual(["views", "views", "panel"]);
    expect(f.api.getPanel).not.toHaveBeenCalled(); expect(f.store.upsertPanelSnapshot).toHaveBeenCalledOnce();
  });
  it("does not degrade a known revision race if the recovery manifest cannot be obtained", async () => {
    const f = fixture(), get = f.api.getOfflineRevisionManifest.getMockImplementation()!;
    let manifests = 0;
    f.api.getOfflineRevisionManifest.mockImplementation(async () => { if (++manifests === 2) throw new OpcoNetworkError(); return get(); });
    await expect(load(f.input)).rejects.toMatchObject({ code: "ANALYSIS_UPDATE_FAILED" });
    expect(f.requests.map(r => r.kind)).toEqual(["views", "panel"]); expect(f.api.getPanel).not.toHaveBeenCalled();
    expect(f.store.upsertPanelSnapshot).not.toHaveBeenCalled(); expect(f.store.getPanelSnapshot).not.toHaveBeenCalled();
  });
  it.each(["panel", "views"] as const)("stops after two %s races, preserving technical cause and showing a useful message", async during => {
    const f = fixture(5, during);
    await expect(load(f.input)).rejects.toMatchObject({ message: "Los datos cambiaron mientras se cargaba el panel. Vuelve a intentarlo.", cause: { code: "REVISION_REMOTE_CHANGED" } });
    expect(f.requests.filter(r => r.kind === during)).toHaveLength(2); expect(f.api.getOfflineRevisionManifest).toHaveBeenCalledTimes(2);
    expect(f.store.upsertPanelSnapshot).not.toHaveBeenCalled(); expect(f.store.commitConsultationRevision).not.toHaveBeenCalled(); expect(f.store.getPanelSnapshot).not.toHaveBeenCalled(); expect(f.api.getPanel).not.toHaveBeenCalled();
    expect(getPanelReadEvents().at(-1)).toMatchObject({ result: "failed", errorCode: "PANEL_READ_FAILED", causeCode: "REVISION_REMOTE_CHANGED" });
  });
  it("does not start the recovery if connectivity/scope retires at the retry boundary", async () => {
    const f = fixture(), stop = subscribePanelReadEvents(() => {
      if (getPanelReadEvents().at(-1)?.result === "started" && getPanelReadEvents().at(-1)?.causeCode === "REVISION_REMOTE_CHANGED") f.retire();
    });
    try {
      await expect(load(f.input)).rejects.toMatchObject({ name: "PanelReadCancelledError" });
      expect(f.requests.map(r => r.kind)).toEqual(["views", "panel"]); expect(f.api.getOfflineRevisionManifest).toHaveBeenCalledOnce();
      expect(f.store.upsertPanelSnapshot).not.toHaveBeenCalled();
    } finally { stop(); }
  });
  it("reuses the existing same-query coordinator instead of reviving an older attempt", async () => {
    const f = fixture(), entered = deferred(), held = deferred(), read = f.api.getRevisionRead.getMockImplementation()!;
    let panels = 0;
    f.api.getRevisionRead.mockImplementation(async (...args) => { const result = await read(...args); if (args[2].kind === "panel" && ++panels === 1) { entered.resolve(); await held.promise; } return result; });
    const old = load(f.input), observed = old.then(() => null, error => error);
    await entered.promise; await load(f.input); held.resolve();
    expect(await observed).toMatchObject({ code: "REVISION_SCOPE_RETIRED" });
    expect(f.requests.filter(r => r.kind === "panel")).toHaveLength(2); expect(f.store.upsertPanelSnapshot).toHaveBeenCalledOnce();
  });
  it.each(["query", "contract", "owner", "experience", "session", "connectivity"])("discards recovery when %s retires, including a response after the newer scope succeeds", async change => {
    const f = fixture(), entered = deferred(), held = deferred(), read = f.api.getRevisionRead.getMockImplementation()!;
    let panels = 0;
    f.api.getRevisionRead.mockImplementation(async (...args) => { const result = await read(...args); if (args[2].kind === "panel" && ++panels === 2) { entered.resolve(); await held.promise; } return result; });
    const old = load(f.input), observed = old.then(() => null, error => error);
    await entered.promise; f.retire();
    const newScope = { ...f.input, isActive: () => true,
      ...(change === "query" ? { query: { ...query, filters: { date: "2026-12-01" } } } : {}),
      ...(change === "contract" ? { contractId: "new-contract" } : {}),
      ...(change === "owner" ? { ownerKey: "other:user" } : {}) };
    // A genuinely changed identity must use its own matching manifest. Here the
    // newer independent fixture supplies that scope and cannot revive this read.
    if (["query", "session", "connectivity", "experience"].includes(change)) await load(newScope);
    const writes = f.store.upsertPanelSnapshot.mock.calls.length; held.resolve();
    expect(await observed).toMatchObject({ name: "PanelReadCancelledError" }); expect(f.store.upsertPanelSnapshot).toHaveBeenCalledTimes(writes);
    expect(f.requests.filter(r => r.kind === "panel")).toHaveLength(["query", "session", "connectivity", "experience"].includes(change) ? 3 : 2);
  });
  it.each([new OpcoNetworkError(), new OpcoApiError("Synthetic invalid credentials", "UNAUTHORIZED", 401), new OpcoApiError("Synthetic conflict", "REVISION_CHANGED", 409), new RevisionReceiptError("READ_REVISION_CONTENT_MISMATCH")])("does not retry unrelated network, auth, page-continuation or content failures: %s", async failure => {
    const f = fixture(0), read = f.api.getRevisionRead.getMockImplementation()!;
    f.api.getRevisionRead.mockImplementation(async (...args) => { if (args[2].kind === "panel") throw failure; return read(...args); });
    await expect(load(f.input)).rejects.toBeDefined(); expect(f.api.getRevisionRead.mock.calls.filter(c => c[2].kind === "panel")).toHaveLength(1);
    expect(f.api.getOfflineRevisionManifest).toHaveBeenCalledOnce(); expect(f.store.upsertPanelSnapshot).not.toHaveBeenCalled();
  });
});
