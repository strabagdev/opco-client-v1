import { describe, expect, it, vi } from "vitest";
import { getHomeExperienceCards, getHomeExperienceSections } from "./home-experiences";
import { getHomeExperienceSection } from "./experience-category";
import { isAnalysisExperience, verifyAnalysisCore, ANALYSIS_CARD_NOTICE } from "./consultation-purpose";
import { deriveOfflineAvailability } from "./app-view-definitions-cache";
import { prewarmAssignedAppViews } from "./app-view-prewarm";
import { loadPanelDatasetWithOfflineCache } from "./offline-panels";
import { loadReportWithOfflineCache } from "./offline-reports";
import { OpcoNetworkError, type AppView } from "./opco-api";

const view = (type: string, config: object = {}, id = type) => ({
  id, type, config, name: "Synthetic experience", slug: "synthetic", icon: null, sortOrder: 0,
}) as AppView;
const analytical = [
  ...Array.from({ length: 9 }, (_, n) => view("PANEL", n % 2 ? { purpose: "OPERATIONAL" } : {}, `panel-${n}`)),
  view("REPORT", { presentationMode: "MATRIX" }, "report-matrix"),
  view("REPORT", { presentationMode: "CURRENT_STATUS" }, "report-current"),
];

describe("current decision by visual category, no independent persisted classification", () => {
  it.each(["PANEL", "REPORT", "BOARD", "DASHBOARD", "FUTURE_TYPE"])("keeps %s in the one shared analysis category", type => {
    const v = view(type, { purpose: "OPERATIONAL" });
    expect(getHomeExperienceSection(type).id).toBe("analytics");
    expect(isAnalysisExperience(v)).toBe(true);
    expect(deriveOfflineAvailability({ appView: v, definition: { status: "ready", definition: { kind: "unsupported", appView: v } } as never })).toBe("online-only");
  });
  it.each(["RECORDS", "WORKFLOW"])("does not change the operational category of %s", type => {
    expect(getHomeExperienceSection(type).id).not.toBe("analytics");
    expect(isAnalysisExperience(view(type, { purpose: "ANALYSIS" }))).toBe(false);
  });
  it("keeps all eleven inventory shapes visible, consistently labelled and disabled only offline", () => {
    const rows = [...analytical, view("RECORDS", { entityTypeId: "shared" }), view("WORKFLOW", { workflowKey: "attendance" })];
    const partial = Object.fromEntries(rows.map(v => [v.id, "query-scoped" as const]));
    const offline = getHomeExperienceCards(rows, partial, true), online = getHomeExperienceCards(rows, partial, false);
    expect(getHomeExperienceSections(offline).find(s => s.id === "analytics")?.cards).toHaveLength(11);
    for (let n = 0; n < 11; n++) {
      expect(offline[n]).toMatchObject({ disabled: true, availabilityLabel: ANALYSIS_CARD_NOTICE, href: `/view/${rows[n].id}` });
      expect(online[n].disabled).toBe(false);
      expect(offline[n].availabilityLabel).not.toBe("Disponibilidad offline según la consulta");
    }
    expect(offline.slice(11).every(v => !v.disabled)).toBe(true);
  });
  it("excludes the whole category from progress and datasets but keeps the shared operational source", async () => {
    const rows = [view("RECORDS", { entityTypeId: "shared" }, "records-a"), ...analytical,
      view("RECORDS", { entityTypeId: "shared" }, "records-b")];
    let cached: unknown; const terminals: any[] = [];
    const store = { upsertAppViews: vi.fn(async (_o, _c, views) => { cached = { views, syncedAt: "now" }; }),
      getAppViews: vi.fn(async () => cached), reconcileAppViewDefinitions: vi.fn(), upsertEntityDefinition: vi.fn(),
      upsertAppViewDefinition: vi.fn(), setOfflinePreparationDiagnostics: vi.fn(async (_o, d) => { terminals.push(d); }) };
    const api = { getEntityDefinition: vi.fn(async () => ({ entity: { id: "shared", name: "Shared source", fields: [] } })),
      getPanel: vi.fn(), getReport: vi.fn() };
    await prewarmAssignedAppViews({ api: api as never, store: store as never, appViews: rows, ownerKey: "owner", contractId: "contract", token: "synthetic" });
    expect(terminals.at(-1)).toMatchObject({ status: "completed", appViews: { total: 2, completed: 2, failed: 0 } });
    expect(api.getEntityDefinition).toHaveBeenCalledTimes(1);
    expect(api.getPanel).not.toHaveBeenCalled(); expect(api.getReport).not.toHaveBeenCalled();
    expect(store.upsertAppViewDefinition.mock.calls.map(([d]: any) => d.appViewId).sort()).toEqual(["records-a", "records-b"]);
    expect(store.reconcileAppViewDefinitions).toHaveBeenCalledWith("owner", "contract", rows.map(v => v.id));
  });
});

it("readiness never substitutes for data and a stale completion cannot proceed to another scope", async () => {
  let resolve!: () => void, active = true;
  const held = new Promise<void>(r => { resolve = r; });
  const assertActive = () => { if (!active) throw Error("retired"); };
  const api = { getReady: vi.fn(async () => { await held; return { status: "ready" }; }) };
  const pending = verifyAnalysisCore(api, assertActive); const rejected = expect(pending).rejects.toThrow("retired");
  active = false; resolve(); await rejected;
  await expect(verifyAnalysisCore({}, () => {})).rejects.toMatchObject({ code: "ANALYSIS_UPDATE_FAILED" });
});

it.each(["panel", "report"] as const)("%s cannot use saved results offline or when Core is inaccessible despite online", async kind => {
  const appView = view(kind === "panel" ? "PANEL" : "REPORT", { purpose: "OPERATIONAL", presentationMode: "CURRENT_STATUS" });
  const snapshots = vi.fn(); const api = { getReady: vi.fn(async () => { throw new OpcoNetworkError(); }), getPanel: vi.fn(), getReport: vi.fn() };
  const input = { api, appView: appView as never, appViewId: appView.id, contractId: "contract", ownerKey: "owner", token: "synthetic", query: { page: 1, pageSize: 25, search: "" },
    store: { getPanelSnapshot: snapshots, upsertPanelSnapshot: vi.fn(), getReportSnapshot: snapshots, upsertReportSnapshot: vi.fn() } };
  const read = () => kind === "panel" ? loadPanelDatasetWithOfflineCache(input) : loadReportWithOfflineCache(input);
  await expect(read()).rejects.toMatchObject({ code: "ANALYSIS_UPDATE_FAILED" });
  expect(api.getReady).toHaveBeenCalledOnce(); expect(api.getPanel).not.toHaveBeenCalled(); expect(api.getReport).not.toHaveBeenCalled(); expect(snapshots).not.toHaveBeenCalled();
  await expect(kind === "panel" ? loadPanelDatasetWithOfflineCache({ ...input, knownOffline: true }) : loadReportWithOfflineCache({ ...input, knownOffline: true })).rejects.toMatchObject({ code: "ANALYSIS_ONLINE_REQUIRED" });
  expect(api.getReady).toHaveBeenCalledOnce(); expect(snapshots).not.toHaveBeenCalled();
});
