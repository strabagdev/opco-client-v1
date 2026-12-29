// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it, vi } from "vitest";
import { captureWorkflowWriteCommand, workflowWriteMetadata } from "../../../lib/workflow-write-contract";
import { stateUpdateScheduleMetadata, stateUpdateSchedulesEqual, scheduleForStateUpdateEdit } from "../../../lib/state-update-schedule";
import {isOperationalFact,operationPolicyKey} from "../../../lib/operation-integrity";
import { hasCompatibleLocalWorkflow } from "../../../lib/app-view-definitions-cache";
import { compositeConfirmationKey } from "../../../lib/state-update-identity";

const source = ts.createSourceFile("StateUpdateWorkflow.tsx", readFileSync(`${process.cwd()}/src/renderers/workflows/state-update/StateUpdateWorkflow.tsx`, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function confirmHandler(context: Record<string, unknown>, name = "confirmConflict") {
  let declaration: ts.FunctionDeclaration | undefined;
  const visit = (node: ts.Node) => { if (ts.isFunctionDeclaration(node) && node.name?.text === name) declaration = node; ts.forEachChild(node, visit); };
  visit(source);
  if (!declaration) throw Error("Actual confirmation handler missing");
  const code = ts.transpileModule(declaration.getText(source), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  return new Function(...Object.keys(context), `${code}; return ${name};`)(...Object.values(context)) as () => Promise<void>;
}
const schedule = { schemaVersion: 1 as const, bindingId: "binding", revisionId: "r1", revisionDigest: "digest" };
function fixture(metadata = {}) {
  return {
    conflict: { existing: { updatedAt: "base" }, confirmationKey: compositeConfirmationKey("scope", "subject", "base", [], {}, metadata) },
    compositeMode: true, selectedItem: { subject: { id: "subject" }, current: { updatedAt: "base", stateValues: [], ...metadata } },
    response: { stateFields: [], extraFields: [] }, resolutionScope: "scope", stateValues: {}, extraValues: {},
    compositeConfirmationKey, buildEffectiveStateSnapshot: () => ({ stateValues: [] }), buildStateUpdateExtraSubmit: () => ({}),
    setConflict: vi.fn(), setError: vi.fn(), saveSelected: vi.fn(), handleUseLocalConflictChange: vi.fn(),
  };
}
it("actual confirmation without schedule retains the existing authorization call and version", async () => {
  const context = fixture(); await confirmHandler(context)();
  expect(context.saveSelected).toHaveBeenCalledExactlyOnceWith(true, "base");
  expect(context.setError).not.toHaveBeenCalled();
});
it("actual confirmation accepts the same pinned revision only", async () => {
  const context = fixture({ schedule }); await confirmHandler(context)();
  expect(context.saveSelected).toHaveBeenCalledExactlyOnceWith(true, "base");
});
it("a revision change invalidates the shown confirmation without authorizing another command", async () => {
  const context = fixture({ schedule });
  Object.assign(context.selectedItem.current, { schedule: { ...schedule, revisionId: "r2" } });
  await confirmHandler(context)();
  expect(context.saveSelected).not.toHaveBeenCalled();
  expect(context.setConflict).toHaveBeenCalledExactlyOnceWith(null);
  expect(context.setError).toHaveBeenCalledOnce();
});

function saveFixture() {
  return {
    saveInFlightRef:{current:null as object|null},revokedLocalScopeRef:{current:null as string|null},hasCompatibleLocalWorkflow,
    rejectedCorrection:null as null | {scope:string;record:{localRecordId:string;clientRequestId:string}}, correctionEnabled:false, stateFieldValidationErrors:()=>({}), setStateErrors:vi.fn(), api:{getAuthSessionGeneration:()=>0,isAuthSessionCurrent:()=>true},
    isOperationalFact, operationPolicyKey, captureWorkflowWriteCommand, workflowWriteMetadata, writeContractRequirementRef:{current:{required:false}}, conflict:null,
    response: { stateFields: [], extraFields: [], historyMode: "update-current", uniqueness: "subject-date-fields", targetEntityType: { id: "target" } },
    selectedItem: { subject: { id: "subject", displayName: "Synthetic" }, current: { recordId: "local", updatedAt: "local-cache-time", localExpectedUpdatedAt: null, stateValues: [], schedule } },
    selectedContractId: "contract", ownerKey: "owner", appView: { id: "view", name: "Synthetic", config: {} }, isSaving: false, contextReady: true,
    stateValues: {}, extraValues: {}, extraReadIssues: {}, compositeMode: true, isOnline: false, hasDate: true, date: "2026-10-25", identity: undefined,
    resolutionScope: "scope", resolutionScopeRef: { current: "scope" }, resolutionMountedRef: { current: true },
    scheduleForStateUpdateEdit, stateUpdateScheduleMetadata, buildEffectiveStateSnapshot: () => ({ stateValues: [], hasChanges: true }), validateFormFields: () => ({}), stateUpdateExtraMetadataErrors: () => ({}), buildStateUpdateExtraSubmit: () => ({}), compositeConfirmationKey,
    definitionCache: { getCachedRecord: vi.fn(async () => ({ serverId: null })), saveStateUpdateLocally: vi.fn(async (_input: unknown) => ({ localRecordId: "local", subject: { id: "subject" } })) },
    setIsSaving: vi.fn(), setError: vi.fn(), setExtraErrors: vi.fn(), setRefreshError: vi.fn(), setSuccessMessage: vi.fn(), setResolutionFeedback: vi.fn(), setConflict: vi.fn(),
    reportWriteFeedback: vi.fn(), insertSavedLatestItem: vi.fn(), clearVisibleError: vi.fn(), clearEditor: vi.fn(), refreshRecordsSyncSummary: vi.fn(), recordVisibleError: vi.fn(),
  };
}
it("editing an unsent scheduled create uses its durable null base rather than the cache timestamp", async () => {
  const context = saveFixture();
  await confirmHandler(context, "saveSelected")();
  expect(context.recordVisibleError).not.toHaveBeenCalled();
  expect(context.definitionCache.saveStateUpdateLocally).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({expectedUpdatedAt:null, schedule}));
});

it("schedule review reads the failed row's durable command without querying the eligible autosync list",async()=>{
 const application={...schedule,scheduleRecordId:"catalog-row",operationalDate:"2026-10-25",applied:{name:"Original",startTime:"20:00",endTime:"08:00",endDayOffset:1,timeZone:"America/Santiago",nominalMinutes:720,durationPolicy:"civil-clock" as const}};
 const next={...application,revisionId:"r2",revisionDigest:"digest2"};
 const context={ownerKey:"owner",selectedContractId:"contract",appView:{id:"view"},date:"2026-10-25",identity:undefined,resolutionScope:"scope",resolutionScopeRef:{current:"scope"},resolutionMountedRef:{current:true},
  selectedItem:{subject:{id:"subject"},current:{recordId:"local",scheduleApplication:application}},visibleResponse:{schedulePolicy:{bindingId:"binding"},targetEntityType:{id:"target"},dateFieldId:"date"},
  definitionCache:{reviewStateUpdateSchedule:vi.fn(),getCachedRecord:vi.fn(async()=>({localId:"local",syncStatus:"failed",syncErrorCode:"SCHEDULE_REVISION_CHANGED",values:{clientRequestId:"durable-id"}})),listPendingStateUpdateOperations:vi.fn(()=>{throw Error("Not eligible; must not be queried");})},
  stateUpdateScheduleMetadata,stateUpdateSchedulesEqual,scheduleForStateUpdateEdit:()=>({scheduleApplication:next}),setScheduleReview:vi.fn(),setError:vi.fn()};
 await confirmHandler(context,"openScheduleReview")();expect(context.setError).not.toHaveBeenCalled();expect(context.definitionCache.listPendingStateUpdateOperations).not.toHaveBeenCalled();expect(context.definitionCache.reviewStateUpdateSchedule).not.toHaveBeenCalled();expect(context.setScheduleReview).toHaveBeenCalledWith(expect.objectContaining({clientRequestId:"durable-id",previousApplication:application,application:next}));
});
it("a late explicit review completion releases its activity without publishing into a different scope",async()=>{
 const context={scheduleReview:{ownerKey:"owner",contractId:"contract",appViewId:"view",date:"2026-10-25",identity:undefined},isSaving:false,ownerKey:"owner",selectedContractId:"contract",appView:{id:"view"},date:"2026-10-25",identityKey:"",compositeIdentityKey:()=>"",resolutionScope:"scope",resolutionScopeRef:{current:"scope"},resolutionMountedRef:{current:true},resolutionInFlightRef:{current:false},
  definitionCache:{reviewStateUpdateSchedule:vi.fn(async()=>{context.resolutionScopeRef.current="other";})},setIsSaving:vi.fn(),setScheduleReview:vi.fn(),clearEditor:vi.fn(),refreshRecordsSyncSummary:vi.fn(),isOnline:true,syncPendingRecords:vi.fn(),loadWorkflow:vi.fn(),setError:vi.fn()};
 await confirmHandler(context,"confirmScheduleReview")();expect(context.definitionCache.reviewStateUpdateSchedule).toHaveBeenCalledOnce();expect(context.clearEditor).not.toHaveBeenCalled();expect(context.loadWorkflow).not.toHaveBeenCalled();expect(context.setIsSaving).toHaveBeenLastCalledWith(false);expect(context.resolutionInFlightRef.current).toBe(false);
});

it("the real save handler corrects only the explicitly selected rejection and passes session guards to durable storage",async()=>{
 const context=Object.assign(saveFixture(),{rejectedCorrection:{scope:"scope",record:{localRecordId:"rejected-local",clientRequestId:"rejected-request"}},correctionEnabled:true});
 await confirmHandler(context,"saveSelected")();
 expect(context.recordVisibleError).not.toHaveBeenCalled();
 expect(context.definitionCache.saveStateUpdateLocally).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({targetLocalRecordId:"rejected-local",correctRejectedRequestId:"rejected-request",expectedUpdatedAt:null}));
 const input=context.definitionCache.saveStateUpdateLocally.mock.calls[0][0] as unknown as {assertCorrectionActive():boolean};
 expect(input.assertCorrectionActive()).toBe(true);context.resolutionScopeRef.current="another-scope";expect(input.assertCorrectionActive()).toBe(false);
});
it("the real save handler cannot correct a rejection without the explicit action",async()=>{
 const context=Object.assign(saveFixture(),{rejectedCorrection:{scope:"scope",record:{localRecordId:"rejected-local",clientRequestId:"rejected-request"}},correctionEnabled:false});
 await confirmHandler(context,"saveSelected")();
 expect(context.definitionCache.saveStateUpdateLocally).not.toHaveBeenCalled();expect(context.setError).toHaveBeenCalledWith(expect.stringContaining("Corregir registro"));
});

it("ordinary selection adds no rejection lookup to the capture critical path",async()=>{
 const fixture=saveFixture();
 const context={...fixture,attentionParams:{},rejectedCorrection:null,setRejectedCorrection:vi.fn(),setCorrectionEnabled:vi.fn(),unavailableCompositeAbsence:()=>false,
  setSelectedItem:vi.fn(),setStateValues:vi.fn(),setExtraValues:vi.fn(),setExtraReadIssues:vi.fn(),setUnresolvedExtraValues:vi.fn(),initialStateValues:()=>({}),extraDefinition:null,loadWorkflow:vi.fn(),
  definitionCache:{...fixture.definitionCache,getRejectedStateUpdateCandidate:vi.fn(async()=>null)}};
 const select=confirmHandler(context,"selectSubject") as unknown as (item:unknown)=>Promise<void>;
 await select({subject:{id:"subject",displayName:"Synthetic"},current:null});
 expect(context.definitionCache.getRejectedStateUpdateCandidate).not.toHaveBeenCalled();expect(context.setSelectedItem).toHaveBeenCalledOnce();
});

it("C2 releases a durable composite save without awaiting summary, sync or refresh",async()=>{
 let release!:()=>void;const pending=new Promise<void>(resolve=>{release=resolve;});
 const context={...saveFixture(),isOnline:true,refreshRecordsSyncSummary:vi.fn(()=>pending),syncPendingRecords:vi.fn(()=>pending),loadWorkflow:vi.fn(()=>pending)};
 let done=false;const save=confirmHandler(context,"saveSelected")().then(()=>{done=true;});
 for(let n=0;n<12;n++)await Promise.resolve();
 const released=done;release();await save;
 expect(released).toBe(true);expect(context.clearEditor).toHaveBeenCalledOnce();expect(context.setIsSaving).toHaveBeenLastCalledWith(false);
 expect(context.syncPendingRecords).toHaveBeenCalledOnce();expect(context.loadWorkflow).not.toHaveBeenCalled();
});
it("C2 a failed durable save keeps the editor and does not start delivery",async()=>{
 const context={...saveFixture(),isOnline:true,syncPendingRecords:vi.fn(),loadWorkflow:vi.fn()};context.definitionCache.saveStateUpdateLocally.mockRejectedValueOnce(Error("SQLite failure"));
 await confirmHandler(context,"saveSelected")();expect(context.clearEditor).not.toHaveBeenCalled();expect(context.reportWriteFeedback).not.toHaveBeenCalled();expect(context.syncPendingRecords).not.toHaveBeenCalled();expect(context.setError).toHaveBeenCalledWith("SQLite failure");expect(context.setIsSaving).toHaveBeenLastCalledWith(false);
});

function preparedSimple(current: null | {recordId:string;updatedAt:string;localExpectedUpdatedAt?:string|null;stateValues:never[]} = null) {
 const c={...saveFixture(),compositeMode:false,isOnline:true,token:"synthetic",syncPendingRecords:vi.fn(async()=>{}),loadWorkflow:vi.fn()};
 Object.assign(c.selectedItem,{current});
 Object.assign(c.definitionCache,{getAppViewDefinition:vi.fn(async()=>({status:"ready",ownerKey:c.ownerKey,contractId:c.selectedContractId,appViewId:c.appView.id,definition:{kind:"state-update",appView:c.appView}}))});
 return c;
}
it("C2 prepared simple online create uses exactly the durable offline writer, not a direct POST",async()=>{
 const c=preparedSimple();Object.assign(c.api,{saveStateUpdateWorkflow:vi.fn(()=>new Promise(()=>{}))});
 await confirmHandler(c,"saveSelected")();expect(c.recordVisibleError).not.toHaveBeenCalled();expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledOnce();expect((c.api as any).saveStateUpdateWorkflow).not.toHaveBeenCalled();expect(c.syncPendingRecords).toHaveBeenCalledOnce();expect(c.reportWriteFeedback).toHaveBeenCalledWith(expect.objectContaining({kind:"local-saved"}));expect(c.setIsSaving).toHaveBeenLastCalledWith(false);
});
it("C2 online edit preserves the selected base, including a pinned pending base",async()=>{
 const c=preparedSimple({recordId:"remote",updatedAt:"newer-display",localExpectedUpdatedAt:"original-base",stateValues:[]});
 await confirmHandler(c,"saveSelected")();expect(c.recordVisibleError).not.toHaveBeenCalled();expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledWith(expect.objectContaining({expectedUpdatedAt:"original-base"}));
});
it("C2 rejects a second click while durable work is active and retires a late publication",async()=>{
 const c=preparedSimple();let release!:(r:any)=>void;c.definitionCache.saveStateUpdateLocally.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));const save=confirmHandler(c,"saveSelected");const first=save();for(let n=0;n<15;n++)await Promise.resolve();
 await save();expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledOnce();c.resolutionScopeRef.current="another-context";release({localRecordId:"local",subject:{id:"subject"}});await first;expect(c.clearEditor).not.toHaveBeenCalled();expect(c.insertSavedLatestItem).not.toHaveBeenCalled();expect(c.syncPendingRecords).not.toHaveBeenCalled();expect(c.saveInFlightRef.current).toBeNull();
});
it("C2 explicit authorization denial cannot be treated as offline permission",async()=>{
 const c=preparedSimple();c.revokedLocalScopeRef.current=JSON.stringify([c.resolutionScope,0]);await confirmHandler(c,"saveSelected")();expect(c.definitionCache.saveStateUpdateLocally).not.toHaveBeenCalled();expect(c.syncPendingRecords).not.toHaveBeenCalled();
});
