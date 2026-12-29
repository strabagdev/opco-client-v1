// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { OpcoApiError } from "../../../lib/opco-api";
import { attendanceReadScope } from "../../../lib/attendance-repetition";

const path = process.env.ATTENDANCE_CONTINUOUS_SOURCE ?? "src/renderers/workflows/attendance/AttendanceWorkflow.tsx";
const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function actual(name: string, context: Record<string, unknown>) {
  let body: ts.Node | undefined;
  function visit(n: ts.Node) { if (ts.isVariableDeclaration(n) && n.name.getText(source) === name && n.initializer && ts.isCallExpression(n.initializer)) body = n.initializer.arguments[0]; ts.forEachChild(n, visit); }
  visit(source); if (!body) throw Error("Missing real renderer callback: " + name);
  return new Function(...Object.keys(context), ts.transpileModule("return " + body.getText(source), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(context));
}
function deferred<T>() { let resolve!: (v: T) => void, reject!: (e: Error) => void; const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return {promise, resolve, reject}; }
function fixture(localReady=false) {
  const remote = deferred<any>();
  const c: Record<string, any> = {
    requestSequenceRef: {current: 0}, searchSequenceRef: {current: 0}, searchingRequestRef: {current: null}, loadingRequestRef: {current: null},
    selectedContractId: "contract-A", ownerKey: "owner-A", authGeneration: 0, date: "2026-12-20", calendar: null, token: "synthetic",
    appView: {id: "attendance-A", config: {sourceEntityTypeId: "people-A", targetEntityTypeId: "events-A", repetitionPolicy: "MULTIPLE", statusFieldId: "status"}},
    requiredContextMissing: false, isOnline: true, current: true, localInteractionReady: localReady,
    api: {isAuthSessionCurrent: () => c.current, getAttendanceWorkflow: vi.fn(() => remote.promise)},
    definitionCache: {getAttendanceCatalogState: vi.fn(async () => null), searchStateUpdateSubjects: vi.fn(async () => [{subject: {id: "local-person"}}]), getAppViewDefinition: vi.fn(async () => ({status: "ready", definition: {kind: "state-update", extraFields: []}}))},
    isPresentationReadCurrent: () => c.current,
    attendanceReadScope, attendanceContextFieldsFromPreparedDefinition: () => [], stateUpdateItemToAttendanceItem: (item: unknown) => item,
    cacheAttendanceOnlineResponseInBackground: vi.fn(), applyAttendanceResponse: vi.fn(), applyDayState: vi.fn(async () => {}),
    setIsSearching: vi.fn(), setIsLoading: vi.fn(), setLocalSearchPreview: vi.fn(), setError: vi.fn(), setRefreshError: vi.fn(), setComparisonMetadataAvailable: vi.fn(), setPresentationDefinition: vi.fn(), setItems: vi.fn(),
    clearVisibleError: vi.fn(), recordVisibleError: vi.fn(), finishSearchingRequest: vi.fn(), OpcoApiError,
  };
  c.beginSearchingRequest = actual("beginSearchingRequest", c);
  const search = actual("searchPeople", c) as (text: string) => Promise<void>;
  return {c, search, remote, beginHistory: actual("beginLoadingRequest", c) as () => number};
}
const response = {items: [{person: {id: "remote-person"}}], latest: [{recordId: "unrelated-history"}], searchComparison: {version: 1}, summary: {totalRegistered: 142}};
describe("continuous person search and independent history", () => {
  it("publishes the valid search even when a day refresh starts while HTTP is pending", async () => {
    const {c, search, remote, beginHistory} = fixture(); const pending = search("90000001");
    beginHistory(); remote.resolve(response); await pending;
    expect(c.setItems).toHaveBeenLastCalledWith(response.items);
    expect(c.applyDayState).not.toHaveBeenCalled();
    expect(c.cacheAttendanceOnlineResponseInBackground).toHaveBeenCalledWith({...response, latest: []}, {complete: false, refreshCatalog: false});
    expect(c.api.getAttendanceWorkflow).toHaveBeenCalledOnce();
  });
  it("does not let an obsolete search replace a newer RUT", async () => {
    const {c, search, remote} = fixture(); const pending = search("90000001");
    c.searchSequenceRef.current++; remote.resolve(response); await pending;
    expect(c.setItems).not.toHaveBeenCalled(); expect(c.applyAttendanceResponse).not.toHaveBeenCalled();
  });
  it("retires success on a different scope or authentication generation", async () => {
    const {c, search, remote} = fixture(); const pending = search("90000001");
    c.current = false; remote.resolve(response); await pending;
    expect(c.setItems).not.toHaveBeenCalled(); expect(c.finishSearchingRequest).not.toHaveBeenCalled();
  });
  it("can show a scoped verified local preview without waiting for Core, and explicitly marks it", async () => {
    const {c, search, remote} = fixture(); c.definitionCache.getAttendanceCatalogState.mockResolvedValue({preparationHash: "verified"});
    const pending = search("90000001"); for (let i = 0; i < 12; i++) await Promise.resolve();
    expect(c.definitionCache.getAttendanceCatalogState).toHaveBeenCalledWith({ownerKey: "owner-A", contractId: "contract-A", appViewId: "attendance-A", entityTypeId: "people-A"});
    expect(c.setItems).toHaveBeenLastCalledWith([{subject: {id: "local-person"}}]); expect(c.setLocalSearchPreview).toHaveBeenLastCalledWith(true);
    remote.resolve(response); await pending;
    expect(c.setItems).toHaveBeenLastCalledWith(response.items); expect(c.setLocalSearchPreview).toHaveBeenLastCalledWith(false);
  });
  it("withdraws a local preview on an explicit authorization rejection", async () => {
    const {c, search, remote} = fixture(); c.definitionCache.getAttendanceCatalogState.mockResolvedValue({preparationHash: "verified"});
    const pending = search("90000001"); for (let i = 0; i < 12; i++) await Promise.resolve();
    expect(c.setLocalSearchPreview).toHaveBeenLastCalledWith(true);
    remote.reject(new OpcoApiError("Access revoked", "FORBIDDEN", 403)); await pending;
    expect(c.setItems).toHaveBeenLastCalledWith([]); expect(c.setLocalSearchPreview).toHaveBeenLastCalledWith(false);
    expect(c.setError).toHaveBeenLastCalledWith("Access revoked"); expect(c.api.getAttendanceWorkflow).toHaveBeenCalledOnce();
  });
  it("does not use an unverified catalog as a preview", async () => {
    const {c, search, remote} = fixture(); c.definitionCache.getAttendanceCatalogState.mockResolvedValue({revision: "no-preparation-proof"});
    const pending = search("90000001"); for (let i = 0; i < 12; i++) await Promise.resolve();
    expect(c.definitionCache.searchStateUpdateSubjects).not.toHaveBeenCalled(); expect(c.setItems).not.toHaveBeenCalled(); remote.resolve(response); await pending;
  });
  it("never replaces a completed remote result with a late local read", async () => {
    const {c, search, remote} = fixture(); const local = deferred<any>(); c.definitionCache.getAttendanceCatalogState.mockImplementation(() => local.promise);
    const pending = search("90000001"); remote.resolve(response); await pending;
    local.resolve({preparationHash: "verified"}); for (let i = 0; i < 12; i++) await Promise.resolve();
    expect(c.setItems).toHaveBeenCalledExactlyOnceWith(response.items); expect(c.definitionCache.searchStateUpdateSubjects).not.toHaveBeenCalled();
  });
  it("displays the actual remote error once instead of treating it as legacy or looping", async () => {
    const {c, search, remote} = fixture(); const pending = search("90000001"); remote.reject(Error("synthetic outage")); await pending;
    expect(c.setError).toHaveBeenLastCalledWith("synthetic outage"); expect(c.recordVisibleError).toHaveBeenCalledOnce(); expect(c.api.getAttendanceWorkflow).toHaveBeenCalledOnce();
  });
});

it('uses the compatible prepared local search online without issuing a GET or leaving a preview lock',async()=>{
 const {c,search}=fixture(true);
 await search('90000001');
 expect(c.api.getAttendanceWorkflow).not.toHaveBeenCalled();
 expect(c.definitionCache.searchStateUpdateSubjects).toHaveBeenCalledOnce();
 expect(c.setItems).toHaveBeenLastCalledWith([{subject:{id:'local-person'}}]);
 expect(c.setLocalSearchPreview).toHaveBeenLastCalledWith(false);
});
