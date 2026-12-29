import { stateUpdateReadFence } from "../../../lib/state-update-read-fence";
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

// Exercise the real cache callback; the complete-day verifier has its own versioned-page tests.
function cacheHarness() {
  const file = "src/renderers/workflows/attendance/AttendanceWorkflow.tsx";
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let callback: ts.Node | undefined;
  function visit(node: ts.Node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === "cacheAttendanceOnlineResponse" && node.initializer && ts.isCallExpression(node.initializer)) callback = node.initializer.arguments[0];
    ts.forEachChild(node, visit);
  }
  visit(source); if (!callback) throw Error("Missing actual day cache callback");
  const seed = { appView: { id: "view" }, date: "2026-12-01", sourceEntityType: { id: "people" }, latest: Array.from({ length: 10 }, (_, id) => ({ id })), summary: { totalRegistered: 137 }, codeSearchField: { id: "identity", key: "reference", type: "TEXT" } };
  const complete = { ...seed, latest: Array.from({ length: 137 }, (_, id) => ({ id })) };
  const context = {
    stateUpdateReadFence,
    ownerKey: "owner", selectedContractId: "contract", token: "synthetic", appView: { id: "view", config: {} }, authGeneration: 1, resolutionScope: "scope",
    resolutionMountedRef: { current: true }, resolutionScopeRef: { current: "scope" },
    api: { isAuthSessionCurrent: vi.fn(() => true), getRevisionRead: vi.fn(async () => ({})), getEntityDefinition: vi.fn(async () => ({ entity: { id: "people" } })) },
    definitionCache: { upsertEntityDefinition: vi.fn(), getAppViewDefinition: vi.fn(async () => null), upsertAppViewDefinition: vi.fn() },
    attendancePreparedDefinition: vi.fn(() => ({ kind: "state-update", fixture: true })),
    prepareAttendanceCatalog: vi.fn(), setRefreshError: vi.fn(),
    refreshEntityRecordsCache: vi.fn(), cacheAttendanceRemoteSnapshot: vi.fn(), attendanceHistoryMode: vi.fn(),
    completeAttendanceDay: vi.fn<(input: unknown) => Promise<{ response: typeof complete; pages: unknown[] }>>(async () => ({ response: complete, pages: [] })),
  };
  const js = ts.transpileModule("return " + callback.getText(source), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const cache = new Function(...Object.keys(context), js)(...Object.values(context));
  return { seed, complete, context, cache };
}
describe("day-list reads reuse full-day verification before persistence", () => {
  it("persists all verified rows rather than only the ten-row seed on opening/reload", async () => {
    const h = cacheHarness(); await h.cache(h.seed, { completeDay: true });
    expect(h.context.completeAttendanceDay).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ seed: h.seed, ownerKey: "owner", contractId: "contract", appViewId: "view" }));
    expect(h.context.cacheAttendanceRemoteSnapshot).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ response: h.complete }));
    expect(h.context.attendancePreparedDefinition).toHaveBeenCalledWith(h.context.appView, h.context.appView.config, h.complete);
    expect(h.context.definitionCache.upsertAppViewDefinition).toHaveBeenCalledWith(expect.objectContaining({ ownerKey: "owner", contractId: "contract", appViewId: "view", status: "ready" }));
    expect(h.context.definitionCache.upsertAppViewDefinition.mock.invocationCallOrder[0]).toBeLessThan(h.context.cacheAttendanceRemoteSnapshot.mock.invocationCallOrder[0]);
    expect(h.seed.latest).toHaveLength(10); expect(h.complete.latest).toHaveLength(137);
  });
  it("leaves person/search responses partial and starts no day-page download", async () => {
    const h = cacheHarness(); await h.cache(h.seed, { complete: false });
    expect(h.context.completeAttendanceDay).not.toHaveBeenCalled();
    expect(h.context.cacheAttendanceRemoteSnapshot).toHaveBeenCalledWith(expect.objectContaining({ response: h.seed, snapshotComplete: false }));
  });
  it("binds pages to the live owner/session scope and forwards the expected revision", async () => {
    const h = cacheHarness(); await h.cache(h.seed, { completeDay: true });
    const call = h.context.completeAttendanceDay.mock.calls[0]![0] as unknown as { isCurrent(): boolean; readPage(resource: object, revision: string): Promise<unknown> };
    expect(call.isCurrent()).toBe(true); const resource = { kind: "attendance" };
    await call.readPage(resource, "expected");
    expect(h.context.api.getRevisionRead).toHaveBeenCalledExactlyOnceWith("synthetic", "contract", resource, "expected", { diagnosticOperation: "DAY_LOAD" });
    h.context.resolutionScopeRef.current = "other"; expect(call.isCurrent()).toBe(false);
    h.context.resolutionScopeRef.current = "scope"; h.context.api.isAuthSessionCurrent.mockReturnValue(false); expect(call.isCurrent()).toBe(false);
    h.context.api.isAuthSessionCurrent.mockReturnValue(true); h.context.resolutionMountedRef.current = false; expect(call.isCurrent()).toBe(false);
  });
  it("does not persist a partial result when full-page verification fails", async () => {
    const h = cacheHarness(); const error = new Error("REVISION_PAGES_MIXED");
    h.context.completeAttendanceDay.mockRejectedValueOnce(error); await expect(h.cache(h.seed, { completeDay: true })).rejects.toBe(error);
    expect(h.context.cacheAttendanceRemoteSnapshot).not.toHaveBeenCalled(); expect(h.context.refreshEntityRecordsCache).not.toHaveBeenCalled();
    expect(h.context.prepareAttendanceCatalog).not.toHaveBeenCalled();
  });
});

function held<T>() { let resolve!: (value:T)=>void, reject!: (error:Error)=>void; const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject}; }
async function drain() { for(let i=0;i<12;i++)await Promise.resolve(); }
describe("catalog work is outside the day-cache critical path",()=>{
 it("finishes day persistence while catalog revalidation remains held",async()=>{
  const h=cacheHarness(),catalog=held<void>();h.context.prepareAttendanceCatalog.mockReturnValue(catalog.promise);
  await h.cache(h.seed,{completeDay:true});await drain();
  expect(h.context.cacheAttendanceRemoteSnapshot).toHaveBeenCalledOnce();expect(h.context.prepareAttendanceCatalog).toHaveBeenCalledOnce();
  expect(h.context.cacheAttendanceRemoteSnapshot.mock.invocationCallOrder[0]).toBeLessThan(h.context.prepareAttendanceCatalog.mock.invocationCallOrder[0]);catalog.resolve();
 });
 it.each(["session","contract","unmount"])("retires a held source-definition result on %s change",async retirement=>{
  const h=cacheHarness(),definition=held<any>();h.context.api.getEntityDefinition.mockImplementation(()=>definition.promise);
  await h.cache(h.seed,{completeDay:true});
  if(retirement==="session")h.context.api.isAuthSessionCurrent.mockReturnValue(false);
  if(retirement==="contract")h.context.resolutionScopeRef.current="other-contract";
  if(retirement==="unmount")h.context.resolutionMountedRef.current=false;
  definition.resolve({entity:{id:"people"}});await drain();expect(h.context.prepareAttendanceCatalog).not.toHaveBeenCalled();expect(h.context.setRefreshError).not.toHaveBeenCalled();
 });
 it("captures background failure without undoing the persisted day",async()=>{
  const h=cacheHarness();h.context.prepareAttendanceCatalog.mockRejectedValue(Error("synthetic network failure"));
  await h.cache(h.seed,{completeDay:true});await drain();expect(h.context.cacheAttendanceRemoteSnapshot).toHaveBeenCalledOnce();
  expect(h.context.setRefreshError).toHaveBeenCalledWith("No se pudo actualizar el catálogo. Se conserva la copia local disponible.");
 });
});
