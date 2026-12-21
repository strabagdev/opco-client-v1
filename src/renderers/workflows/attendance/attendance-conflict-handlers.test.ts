import { withCaptureHandlerContext } from "../../../test/attendance-capture-handler-context";
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { awaitAttendanceDelivery } from "./attendance-delivery";
import { describe, expect, it, vi } from "vitest";
import { workflowWriteMetadata } from "../../../lib/workflow-write-contract";
import { stateUpdateResolutionFeedback } from "../state-update/state-update-workflow-logic";

// Execute the actual renderer handlers without a DOM/native renderer. Persistence is covered separately.
const sourcePath = process.env.ATTENDANCE_CONFLICT_HANDLER_SOURCE ?? `${process.cwd()}/src/renderers/workflows/attendance/AttendanceWorkflow.tsx`;
const source = ts.createSourceFile(sourcePath, readFileSync(sourcePath, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function handler(name: string, context: Record<string, unknown>) {
  let declaration: ts.FunctionDeclaration | undefined;
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) declaration = node;
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (!declaration) throw new Error(`Renderer handler missing: ${name}`);
  const code = ts.transpileModule(declaration.getText(source), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  context = withCaptureHandlerContext(context); return new Function(...Object.keys(context), `${code}; return ${name};`)(...Object.values(context)) as (record: typeof selected) => Promise<void>;
}
const selected = { localRecordId: "selected-attendance", conflictIdentity: "selected-snapshot-request", person: { id: "person", displayName: "Persona" },
  statusOptionId: "local", contextValues: {}, observation: null, conflictRemoteUpdatedAt: "remote-version" };
function fixture(outcome = "confirmed") {
  const c:any = {
    awaitAttendanceDelivery,workflowWriteMetadata,
    api:{isAuthSessionCurrent:()=>true},authGeneration:1,deliveryAbortRef:{current:null},deliveryObserversRef:{current:new Map()},draftRevisionRef:{current:0},
    ownerKey: "local:user", selectedContractId: "contract", appView: { id: "view", name: "Fixture", config: { targetEntityTypeId: "target", statusFieldId: "state" } },
    date: "2026-10-03", isSaving: false, isOnline: true, statuses: [], contextFields: [],
    requestSequenceRef: { current: 0 }, resolutionInFlightRef: { current: false }, resolutionMountedRef: { current: true },
    resolutionScope: "selected-scope", resolutionScopeRef: { current: "selected-scope" },
    attendanceEntryExtraValues: vi.fn(() => ({})), attendanceStateFields: vi.fn(() => []),
    definitionCache: {
      discardStateUpdateLocalChange:vi.fn(async()=>{}),
      saveStateUpdateLocally: vi.fn(async () => ({ localRecordId: selected.localRecordId, clientRequestId: "overwrite-request" })),
      resolveStateUpdateConflictWithLocal: vi.fn(async () => ({ localRecordId: selected.localRecordId, clientRequestId: "overwrite-request" })),
      getStateUpdateResolutionOutcome: vi.fn(async () => outcome),
    },
    syncPendingRecords: vi.fn(async () => undefined), refreshRecordsSyncSummary: vi.fn(async () => undefined),
    refreshLocalDayState: vi.fn(async () => undefined), clearVisibleError: vi.fn(), reportWriteFeedback: vi.fn(), recordVisibleError: vi.fn(),
    clearPersonFlow:vi.fn(),
    setIsSaving: vi.fn(), setError: vi.fn(), setRefreshError: vi.fn(), setSuccessMessage: vi.fn(), setResolutionFeedback: vi.fn(), stateUpdateResolutionFeedback,
  };
  c.listeners=new Set<()=>void>();c.deliveries=[];c.subscribeLocalDatabaseCacheChanges=(listener:()=>void)=>{c.listeners.add(listener);return()=>c.listeners.delete(listener);};
  c.observeAttendanceIntentDelivery=(...args:unknown[])=>{const r=(handler("observeAttendanceIntentDelivery",c) as any)(...args);if(r)c.deliveries.push(r);return r;};return c;
}

function deferred(){let resolve!:()=>void,reject!:(error:Error)=>void;const promise=new Promise<void>((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject};}
async function complete(c:any){await Promise.all(c.deliveries);}
describe("Attendance selected conflict durable release",()=>{
 it.each(["failed","pending","conflict","superseded"])("another operation cannot confirm selected %s intent",async(outcome)=>{
  const c=fixture(outcome);await handler("handleUseLocalConflictChange",c)(selected);await complete(c);
  expect(c.reportWriteFeedback.mock.calls.some(([f]:any[])=>f.kind==="server-confirmed")).toBe(false);
  expect(c.reportWriteFeedback).toHaveBeenCalledWith(expect.objectContaining({kind:"local-saved"}));
  expect(c.definitionCache.getStateUpdateResolutionOutcome).toHaveBeenCalledWith({appViewId:"view",contractId:"contract",date:"2026-10-03",ownerKey:"local:user",targetEntityTypeId:"target",localRecordId:selected.localRecordId,clientRequestId:"overwrite-request"});
  expect(c.definitionCache.resolveStateUpdateConflictWithLocal).toHaveBeenCalledWith(expect.objectContaining({conflictIdentity:selected.conflictIdentity,localRecordId:selected.localRecordId,subjectRecordId:"person"}));
  if(outcome!=="pending")expect(c.setError).toHaveBeenCalledWith(stateUpdateResolutionFeedback(outcome as any).message);
 });
 it("transport failure preserves durable pending without server confirmation",async()=>{const c=fixture("pending");c.syncPendingRecords.mockRejectedValue(Error("transport down"));await handler("handleUseLocalConflictChange",c)(selected);await complete(c);expect(c.setRefreshError).toHaveBeenCalledWith(expect.stringContaining("pendiente"));expect(c.reportWriteFeedback.mock.calls.some(([f]:any[])=>f.kind==="server-confirmed")).toBe(false);});
 it("releases before own ACK, unrelated sync, list and summary; confirms only selected durable receipt",async()=>{
  const c=fixture("pending"),hold=deferred(),started=deferred();let busy=false;c.setIsSaving.mockImplementation((v:boolean)=>{busy=v});
  c.syncPendingRecords.mockImplementation(async()=>{started.resolve();await hold.promise});c.refreshLocalDayState.mockImplementation(()=>hold.promise);c.refreshRecordsSyncSummary.mockImplementation(()=>hold.promise);
  await handler("handleUseLocalConflictChange",c)(selected);await started.promise;expect(busy).toBe(false);expect(c.reportWriteFeedback).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({kind:"local-saved"}));
  c.listeners.forEach((l:()=>void)=>l());await Promise.resolve();await Promise.resolve();expect(c.reportWriteFeedback.mock.calls.some(([f]:any[])=>f.kind==="server-confirmed")).toBe(false);
  c.definitionCache.getStateUpdateResolutionOutcome.mockResolvedValue("confirmed");c.listeners.forEach((l:()=>void)=>l());await complete(c);
  expect(c.reportWriteFeedback).toHaveBeenLastCalledWith(expect.objectContaining({kind:"server-confirmed"}));expect(c.listeners.size).toBe(0);expect(busy).toBe(false);hold.resolve();
 });
 it("offline resolution remains local pending",async()=>{const c=fixture("pending");c.isOnline=false;await handler("handleUseLocalConflictChange",c)(selected);expect(c.syncPendingRecords).not.toHaveBeenCalled();expect(c.setResolutionFeedback).toHaveBeenLastCalledWith(expect.objectContaining({outcome:"pending"}));});
 it.each(["scope","unmount"])("late result after %s cannot publish into another scope",async(change)=>{
  const c=fixture(),hold=deferred(),started=deferred();c.syncPendingRecords.mockImplementation(async()=>{started.resolve();await hold.promise});await handler("handleUseLocalConflictChange",c)(selected);await started.promise;
  c.reportWriteFeedback.mockClear();if(change==="scope")c.resolutionScopeRef.current="other";else c.resolutionMountedRef.current=false;
  hold.resolve();await complete(c);expect(c.reportWriteFeedback).not.toHaveBeenCalled();
 });
 it("use remote releases after durable discard while list and summary are held",async()=>{const c=fixture(),hold=deferred(),commit=deferred();let busy=false;c.setIsSaving.mockImplementation((v:boolean)=>{busy=v});c.definitionCache.discardStateUpdateLocalChange.mockImplementation(()=>commit.promise);c.refreshLocalDayState.mockImplementation(()=>hold.promise);c.refreshRecordsSyncSummary.mockImplementation(()=>hold.promise);const run=handler("handleUseRemoteConflictChange",c)(selected);await Promise.resolve();expect(busy).toBe(true);expect(c.clearPersonFlow).not.toHaveBeenCalled();commit.resolve();await run;expect(busy).toBe(false);expect(c.clearPersonFlow).toHaveBeenCalledOnce();expect(c.syncPendingRecords).not.toHaveBeenCalled();hold.resolve();});
});
