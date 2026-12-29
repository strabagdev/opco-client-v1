import { withCaptureHandlerContext } from "../../../test/attendance-capture-handler-context";
// @ts-expect-error Node types are not part of the Expo application config.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { awaitAttendanceDelivery } from "./attendance-delivery";
import { afterEach, describe, expect, it, vi } from "vitest";
import { finalizeAttendanceDay, savedAttendanceBandNotice } from "../../../lib/attendance-operational-day";
import { operationalCalendarKey, resolveOperationalDay } from "../../../lib/operational-calendar";
import { attendanceDailyCount, attendanceReadScope } from "../../../lib/attendance-repetition";
import { captureTimeCommand } from "../../../lib/capture-time";
import { copyAttendanceEntry, attendanceAttemptKey } from "./attendance-edit-command";
import { attendanceEntryToStateUpdateEntry, attendanceEntryExtraValues, normalizeAttendanceSearch } from "./attendance-workflow-logic";
import { attendanceStateFields } from "../../../lib/attendance-offline";
import { createOpcoApi, OpcoApiError } from "../../../lib/opco-api";
import { workflowWriteMetadata } from "../../../lib/workflow-write-contract";

const source = ts.createSourceFile("AttendanceWorkflow.tsx", readFileSync(process.env.ATTENDANCE_CAPTURE_SOURCE ?? `${process.cwd()}/src/renderers/workflows/attendance/AttendanceWorkflow.tsx`, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function actual(name: string, context: Record<string, unknown>) {
  context = {awaitAttendanceDelivery,subscribeLocalDatabaseCacheChanges:()=>()=>{},personReadPending:false,personReadRef:{current:null},setPersonReadPending:vi.fn(),...context};
  if(name!=="observeAttendanceIntentDelivery")context.observeAttendanceIntentDelivery=(...args:unknown[])=>{const r=actual("observeAttendanceIntentDelivery",context)(...args);if(r)(context.deliveries as Promise<void>[]).push(r);return r;};
  let body: string | undefined;
  function visit(node: ts.Node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) body = `${node.getText(source)};return ${name};`;
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === name && node.initializer && ts.isCallExpression(node.initializer)) body = `return ${node.initializer.arguments[0].getText(source)};`;
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!body) throw Error(`Missing actual handler ${name}`);
  context = withCaptureHandlerContext(context); return new Function(...Object.keys(context), ts.transpileModule(body, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)(...Object.values(context));
}
const instant = "2026-11-24T09:10:11.092Z";
const calendar = { version: 1 as const, timeZone: "America/Santiago", dayStart: "08:00", bands: [{ optionId: "a", start: "08:00", end: "20:00" }, { optionId: "b", start: "20:00", end: "08:00" }] };
const mismatch = finalizeAttendanceDay({ statusOptionId: "a" }, { calendar, contract: { version: 1, calendarKey: operationalCalendarKey(calendar) }, date: "2026-11-23", mode: "AUTO", editing: false, instant }).notice!;
function fixture(online = false) {
  vi.useFakeTimers(); vi.setSystemTime(new Date(instant));
  const c: Record<string, any> = {deliveryAbortRef:{current:null},deliveryObserversRef:{current:new Map()},personReadRef:{current:null},personReadPending:false,setPersonReadPending:vi.fn(),
    calendar, operationalContract: { version: 1, calendarKey: operationalCalendarKey(calendar) },
    date: "2026-11-23", registrationReadDateRef: { current: "2026-11-23" }, editingDateRef: { current: null }, eventCapturedAtRef: { current: null },
    selectedItem: { person: { id: "person", displayName: "Synthetic" }, attendance: null }, editingTarget: null,
    ownerKey: "owner", selectedContractId: "contract", token: "synthetic", isOnline: online, isSaving: false,
    confirmationBasis: "basis", confirmationBasisRef: { current: "basis" }, resolutionScope: "scope", resolutionScopeRef: { current: "scope" }, resolutionMountedRef: { current: true },
    draftRevisionRef: { current: 0 }, confirmationSequenceRef: { current: 0 }, saveInFlightRef: { current: false }, repeatCheckingRef: { current: false }, onlineAttemptsRef: { current: new Map() },
    repeatWarning: null, contextFields: [], contextValues: {}, attendanceContextValidationErrors: () => [], observation: "", supportsObservation: false, conflict: null,
    writeContract: null, writeContractRequiredRef: { current: false }, captureWorkflowWriteCommand: () => ({}), captureTimeCommand,
    appView: { id: "view", name: "Synthetic", config: { operationalCalendar: calendar, captureTime: { fieldId: "capture", timeZone: calendar.timeZone }, repetitionPolicy: "MULTIPLE_WITH_WARNING", statusFieldId: "state", targetEntityTypeId: "target" } },
    captureContract: { version: 1, fieldId: "capture", timeZone: calendar.timeZone },
    statuses: [{ optionId: "a", label: "A", isDefaultCheckIn: true }, { optionId: "b", label: "B", isDefaultCheckIn: false }],
    resolveOperationalDay, finalizeAttendanceDay, savedAttendanceBandNotice, attendanceDailyCount, copyAttendanceEntry, attendanceAttemptKey, attendanceEntryToStateUpdateEntry, attendanceEntryExtraValues, normalizeAttendanceSearch, attendanceStateFields, workflowWriteMetadata, OpcoApiError,
    definitionCache: { getAttendanceDailyRecords: vi.fn(async () => []), saveStateUpdateLocally: vi.fn(async () => ({ localRecordId: "local", clientRequestId: "request" })), getStateUpdateResolutionOutcome: vi.fn(async () => "confirmed") },
    syncPendingRecords: vi.fn(async () => {}), refreshLocalDayState: vi.fn(async () => {}), refreshRecordsSyncSummary: vi.fn(async () => {}), clearVisibleError: vi.fn(), recordVisibleError: vi.fn(), reportWriteFeedback: vi.fn(),
    setError: vi.fn(), setConflict: vi.fn(), setRepeatChecking: vi.fn(), setContextErrors: vi.fn(), setIsSaving: vi.fn(), setRefreshError: vi.fn(), setSuccessMessage: vi.fn(),
  };
  for (const name of ["setPersonRecords", "setPersonRecordDate", "setConfirmationError", "setResolutionFeedback", "setSearchText", "setSearchFieldId", "setSearchReadId", "setItems", "setIsSearching", "setObservation", "setObservationExpanded", "setContextValues"]) c[name] = vi.fn();
  c.notice = mismatch; c.setTemporalNotice = vi.fn(value => { c.notice = value; });
  c.setSelectedItem = vi.fn(value => { c.selectedItem = value; });
  c.setEditingTarget = vi.fn(value => { c.editingTarget = value; });
  c.setRepeatWarning = vi.fn(value => { c.repeatWarning = value; });
  c.requestSequenceRef = { current: 0 };
  c.finalizeTemporalEntry = (...args: unknown[]) => actual("finalizeTemporalEntry", c)(...args);
  c.clearPersonFlow = () => actual("clearPersonFlow", c)();
  c.saveEntry = vi.fn(async () => {});
  c.deliveries=[];c.observeAttendanceIntentDelivery=(...args:unknown[])=>{const result=actual("observeAttendanceIntentDelivery",c)(...args);if(result)c.deliveries.push(result);return result;};
  return c;
}
afterEach(() => vi.useRealTimers());


function deferred<T>() { let resolve!: (value:T)=>void, reject!: (error:Error)=>void;const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject}; }
function sessionFixture() {
 const c=fixture(true);
 c.api=createOpcoApi({apiUrl:"http://isolated.invalid",platformOS:"web",fetcher:async()=>new Response(JSON.stringify({ok:true,data:{accessToken:"synthetic-current-token"}}),{status:200})});
 c.authGeneration=c.api.getAuthSessionGeneration();c.resolutionSessionRef={current:c.authGeneration};
 c.resolutionScope="owner-A/view/day";c.resolutionScopeRef.current=c.resolutionScope;
 c.busy=false;c.setIsSaving=vi.fn((value:boolean)=>{c.busy=value;});c.saveInFlightRef.current=null;
 for(const key of ["setWriteContract","setCaptureContract","setOperationalContract"])c[key]=vi.fn();c.writePolicyConfigured=false;
 return c;
}
function entry(c:Record<string,any>) { const f=c.finalizeTemporalEntry({personRecordId:"person",statusOptionId:"a",repetitionPolicy:"MULTIPLE_WITH_WARNING",contextValues:{}},false);return [f.entry,f.date,f.notice] as const; }
function scopeEffect(c:Record<string,any>) {
 let callback="";
 const visit=(node:ts.Node)=>{if(ts.isCallExpression(node)&&node.expression.getText(source)==="useLayoutEffect"&&node.arguments[0]?.getText(source).includes("resolutionSessionRef.current"))callback=node.arguments[0].getText(source);ts.forEachChild(node,visit);};visit(source);
 if(!callback)throw Error("Missing actual session/scope retirement effect");
 c = withCaptureHandlerContext(c); return new Function(...Object.keys(c),ts.transpileModule(`return (${callback})();`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText)(...Object.values(c));
}
async function savedWaiting(c:Record<string,any>) {
 const ack=deferred<void>();const entered=deferred<void>();c.syncPendingRecords.mockImplementation(()=>{entered.resolve();return ack.promise;});
 const save=actual("saveEntry",c)(...entry(c));await entered.promise;await save;
 c.setIsSaving.mockClear();c.setError.mockClear();c.setTemporalNotice.mockClear();c.reportWriteFeedback.mockClear();return {ack,save,delivery:c.deliveries.at(-1)};
}
function noPublication(c:Record<string,any>) {expect(c.reportWriteFeedback).not.toHaveBeenCalled();expect(c.setTemporalNotice).not.toHaveBeenCalled();expect(c.setError).not.toHaveBeenCalled();expect(c.setIsSaving).not.toHaveBeenCalled();expect(c.recordVisibleError).not.toHaveBeenCalled();}

describe("Attendance save action belongs to its C-08 generation",()=>{
 it.each(["ack","error"] as const)("logout during save suppresses a late %s and its finally indicators",async outcome=>{
  const c=sessionFixture(),old=await savedWaiting(c);await c.api.logout();if(outcome==="ack")old.ack.resolve();else old.ack.reject(Error("Controlled late transport failure"));
  await old.save;await old.delivery;noPublication(c);expect(c.saveInFlightRef.current).toBeNull();expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledOnce();
 });
 it.each(["B","A"])("a completed A action cannot publish into a new %s generation even with reused scope",async next=>{
  const c=sessionFixture(),old=await savedWaiting(c);await c.api.logout();await c.api.login(`${next}@example.invalid`,"synthetic");
  if(next==="B")c.resolutionScopeRef.current="owner-B/view/day";old.ack.resolve();await old.save;await old.delivery;noPublication(c);
 });
 it("an obsolete callback cannot create a new local intent in a later login",async()=>{
  const c=sessionFixture(),save=actual("saveEntry",c);await c.api.logout();await save(...entry(c));expect(c.definitionCache.saveStateUpdateLocally).not.toHaveBeenCalled();expect(c.setIsSaving).not.toHaveBeenCalled();expect(c.setError).not.toHaveBeenCalled();
 });
 it.each(["ack","error"] as const)("old %s/finally does not clear a current B save, and B completes",async outcome=>{
  const c=sessionFixture(),old=await savedWaiting(c);await c.api.logout();await c.api.login("B@example.invalid","synthetic");
  const next:Record<string,any>={...c,authGeneration:c.api.getAuthSessionGeneration(),resolutionScope:"owner-B/view/day",ownerKey:"owner-B",selectedItem:{person:{id:"person",displayName:"Synthetic B"},attendance:null},isSaving:false};
  next.resolutionScopeRef.current=next.resolutionScope;scopeEffect(next);next.definitionCache={...next.definitionCache,saveStateUpdateLocally:vi.fn(async()=>({localRecordId:"local-next",clientRequestId:"request-next"}))};const current=await savedWaiting(next);expect(c.busy).toBe(false);const slot=c.saveInFlightRef.current;
  if(outcome==="ack")old.ack.resolve();else old.ack.reject(Error("Controlled old failure"));await old.save;await old.delivery;noPublication(c);expect(c.saveInFlightRef.current).toBe(slot);expect(c.busy).toBe(false);
  current.ack.resolve();await current.save;await current.delivery;expect(c.busy).toBe(false);expect(c.saveInFlightRef.current).toBeNull();expect(c.reportWriteFeedback).toHaveBeenCalledOnce();
 });
 it("changing person blocks old messages; finally releases only the old action's busy slot",async()=>{
  const c=sessionFixture(),old=await savedWaiting(c);actual("changeSearchText",c)("another person");c.setError.mockClear();c.setTemporalNotice.mockClear();old.ack.resolve();await old.save;await Promise.all(c.deliveries);
  expect(c.reportWriteFeedback).not.toHaveBeenCalled();expect(c.setTemporalNotice).not.toHaveBeenCalled();expect(c.setError).not.toHaveBeenCalled();expect(c.busy).toBe(false);expect(c.saveInFlightRef.current).toBeNull();
 });
 it("a replaced operation in the same session owns its own indicators",async()=>{
  const c=sessionFixture(),old=await savedWaiting(c);const next:Record<string,any>={...c,isSaving:false,selectedItem:{person:{id:"person",displayName:"Next"},attendance:null}};next.draftRevisionRef.current++;next.saveInFlightRef.current=null;
  next.definitionCache={...next.definitionCache,saveStateUpdateLocally:vi.fn(async()=>({localRecordId:"local-next",clientRequestId:"request-next"}))};const current=await savedWaiting(next),slot=c.saveInFlightRef.current;old.ack.resolve();await old.save;await old.delivery;noPublication(c);expect(c.busy).toBe(false);expect(c.saveInFlightRef.current).toBe(slot);
  current.ack.resolve();await current.save;await current.delivery;expect(c.busy).toBe(false);expect(c.reportWriteFeedback).toHaveBeenCalledOnce();
 });
 it("a current local commit still reports local success without claiming a remote ACK",async()=>{
  const c=sessionFixture();c.isOnline=false;await actual("saveEntry",c)(...entry(c));expect(c.reportWriteFeedback).toHaveBeenCalledWith(expect.objectContaining({kind:"local-saved"}));expect(c.busy).toBe(false);
 });
});

describe("Attendance save publication across its dependent reads",()=>{
 it("does not publish or finish an obsolete refresh started by the save action",async()=>{
  const c=sessionFixture(),reply=deferred<any>(),entered=deferred<void>();c.requestSequenceRef={current:0};
  c.api.getAttendanceWorkflow=vi.fn(()=>{entered.resolve();return reply.promise;});
  c.beginLoadingRequest=()=>++c.requestSequenceRef.current;c.finishLoadingRequest=vi.fn();c.isAttendanceRequestCurrent=(current:number,id:number)=>current===id;
  c.cacheAttendanceOnlineResponse=vi.fn();c.applyAttendanceResponse=vi.fn();c.isContractBootstrapPending=false;
  const read=actual("loadDay",c)({operation:"refresh",isCurrent:()=>c.api.isAuthSessionCurrent(c.authGeneration)});await entered.promise;
  c.setError.mockClear();c.setRefreshError.mockClear();await c.api.logout();reply.resolve({latest:[],summary:{totalRegistered:0}});await read;
  expect(c.cacheAttendanceOnlineResponse).not.toHaveBeenCalled();expect(c.applyAttendanceResponse).not.toHaveBeenCalled();expect(c.finishLoadingRequest).not.toHaveBeenCalled();expect(c.setError).not.toHaveBeenCalled();expect(c.setRefreshError).not.toHaveBeenCalled();
 });
 it("rechecks the save guard after the local day read, before changing counters",async()=>{
  const c=sessionFixture(),summary=deferred<any>();c.attendanceReadScope=attendanceReadScope;
  Object.assign(c.definitionCache,{getStateUpdateSummary:()=>summary.promise,listStateUpdateLatest:async()=>({items:[]}),listStateUpdateConflicts:async()=>[],getAttendanceDaySnapshotHydration:async()=>null});
  for(const key of ["setLatest","setTotalRegistered","setPendingCount","setLocalConflicts","setDaySnapshotHydrated","setLoadedDate"])c[key]=vi.fn();
  const read=actual("refreshLocalDayState",c)(undefined,undefined,()=>c.api.isAuthSessionCurrent(c.authGeneration));await c.api.logout();summary.resolve({totalRegistered:0,pendingCount:0,failedCount:0,conflictCount:0,syncingCount:0});await read;
  for(const key of ["setLatest","setTotalRegistered","setPendingCount","setLocalConflicts","setDaySnapshotHydrated","setLoadedDate"])expect(c[key]).not.toHaveBeenCalled();
 });
 it("keeps a valid direct-write ACK but publishes no old-session result",async()=>{
  const c=sessionFixture(),reply=deferred<any>(),entered=deferred<void>();c.calendar=undefined;c.selectedItem.attendance={recordId:"direct-existing",updatedAt:"base"};
  c.api.saveStateUpdateWorkflow=vi.fn(()=>{entered.resolve();return reply.promise;});c.createClientRequestId=()=>"direct-stable-key";
  c.stateUpdateResultToAttendanceResult=(result:unknown)=>result;c.firstBlockingAttendanceResult=()=>null;c.hasSuccessfulAttendanceResult=()=>true;
  const save=actual("saveEntry",c)({personRecordId:"person",statusOptionId:"a"});await entered.promise;
  c.setIsSaving.mockClear();c.setError.mockClear();await c.api.logout();reply.resolve({results:[{result:"CREATED",recordId:"owned-A-row"}]});await save;
  expect(c.api.saveStateUpdateWorkflow).toHaveBeenCalledOnce();expect(c.definitionCache.saveStateUpdateLocally).not.toHaveBeenCalled();noPublication(c);expect(c.onlineAttemptsRef.current.size).toBe(0);expect(c.saveInFlightRef.current).toBeNull();
 });
});


describe("Attendance confirmation is independent of follow-up reads", () => {
 it("releases the direct ACK while the day and summary remain held", async () => {
  const c=sessionFixture(),ack=deferred<any>(),day=deferred<void>(),summary=deferred<void>();
  c.calendar=undefined;c.selectedItem.attendance={recordId:"direct-existing",updatedAt:"base"};c.createClientRequestId=()=>"stable-direct-key";
  c.api.saveStateUpdateWorkflow=vi.fn(()=>ack.promise);
  c.stateUpdateResultToAttendanceResult=(result:unknown)=>result;c.firstBlockingAttendanceResult=()=>null;c.hasSuccessfulAttendanceResult=()=>true;
  c.loadDay=vi.fn(()=>day.promise);c.refreshRecordsSyncSummary.mockImplementation(()=>summary.promise);
  const save=actual("saveEntry",c)({personRecordId:"person",statusOptionId:"a"});
  expect(c.reportWriteFeedback).not.toHaveBeenCalled();expect(c.busy).toBe(true);
  ack.resolve({results:[{result:"CREATED",recordId:"remote-synthetic"}]});await save;
  expect(c.reportWriteFeedback).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({kind:"server-confirmed"}));
  expect(c.busy).toBe(false);expect(c.selectedItem).toBeNull();
  const guard=c.loadDay.mock.calls[0][0].isCurrent;expect(guard()).toBe(true);
  c.draftRevisionRef.current++;expect(guard()).toBe(false);
  day.resolve();summary.resolve();
 });
 it("releases a durable ACK before provider diagnostics and local refresh resolve", async () => {
  const c=sessionFixture(),diagnostics=deferred<void>(),day=deferred<void>(),summary=deferred<void>(),started=deferred<void>();
  let notify=()=>{};let outcome="pending";
  c.subscribeLocalDatabaseCacheChanges=(listener:()=>void)=>{notify=listener;return vi.fn();};
  c.definitionCache.getStateUpdateResolutionOutcome.mockImplementation(async()=>outcome);
  c.syncPendingRecords.mockImplementation(()=>{started.resolve();return diagnostics.promise;});
  c.refreshLocalDayState.mockImplementation(()=>day.promise);c.refreshRecordsSyncSummary.mockImplementation(()=>summary.promise);
  const save=actual("saveEntry",c)(...entry(c));await started.promise;
  await save;expect(c.busy).toBe(false);expect(c.reportWriteFeedback).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({kind:"local-saved"}));
  notify();await Promise.resolve();expect(c.reportWriteFeedback.mock.calls.some(([f]:any[])=>f.kind==="server-confirmed")).toBe(false);
  outcome="confirmed";notify();await Promise.all(c.deliveries);
  expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledOnce();
  expect(c.definitionCache.getStateUpdateResolutionOutcome).toHaveBeenCalledWith(expect.objectContaining({localRecordId:"local",clientRequestId:"request",date:c.date}));
  expect(c.reportWriteFeedback).toHaveBeenLastCalledWith(expect.objectContaining({kind:"server-confirmed"}));expect(c.busy).toBe(false);
  diagnostics.reject(Error("late diagnostic failure"));day.resolve();summary.resolve();await Promise.resolve();
 });
 it("reports only durable local persistence when offline without awaiting the list", async () => {
  const c=sessionFixture(),commit=deferred<any>(),day=deferred<void>();c.isOnline=false;
  c.definitionCache.saveStateUpdateLocally.mockImplementation(()=>commit.promise);c.refreshLocalDayState.mockImplementation(()=>day.promise);
  const save=actual("saveEntry",c)(...entry(c));await Promise.resolve();expect(c.reportWriteFeedback).not.toHaveBeenCalled();
  commit.resolve({localRecordId:"local",clientRequestId:"request"});await save;
  expect(c.reportWriteFeedback).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({kind:"local-saved"}));expect(c.syncPendingRecords).not.toHaveBeenCalled();expect(c.busy).toBe(false);day.resolve();
 });
 it("releases a retired draft's loading ticket without publishing its response", async () => {
  const c=sessionFixture(),response=deferred<any>();let current=true;
  c.api.getAttendanceWorkflow=vi.fn(()=>response.promise);c.beginLoadingRequest=()=>1;c.finishLoadingRequest=vi.fn();c.isAttendanceRequestCurrent=()=>true;
  c.cacheAttendanceOnlineResponse=vi.fn();c.applyAttendanceResponse=vi.fn();
  const read=actual("loadDay",c)({isCurrent:()=>current});current=false;response.resolve({latest:[],summary:{totalRegistered:0}});await read;
  expect(c.applyAttendanceResponse).not.toHaveBeenCalled();expect(c.cacheAttendanceOnlineResponse).not.toHaveBeenCalled();expect(c.finishLoadingRequest).toHaveBeenCalledExactlyOnceWith(1);
 });
});


it.each(["generation","contract"])("P2: real retirement effect releases the %s observer without cancelling HTTP",async change=>{
 const c=sessionFixture(),sender=deferred<void>(),started=deferred<void>(),stop=vi.fn();
 c.syncPendingRecords.mockImplementation(()=>{started.resolve();return sender.promise;});c.definitionCache.getStateUpdateResolutionOutcome.mockResolvedValue("pending");
 c.subscribeLocalDatabaseCacheChanges=()=>stop;
 const work=actual("saveEntry",c)(...entry(c));await started.promise;expect(c.deliveryAbortRef.current).toBeInstanceOf(AbortController);
 const next={...c};
 if(change==="generation"){await c.api.logout();await c.api.login("synthetic@example.invalid","synthetic");next.authGeneration=c.api.getAuthSessionGeneration();}
 else next.resolutionScope="different-contract/view/day";
 scopeEffect(next);expect(stop).toHaveBeenCalledOnce();expect(c.deliveryAbortRef.current).toBeNull();
 c.reportWriteFeedback.mockClear();c.setError.mockClear();c.setIsSaving.mockClear();await work;
 expect(c.reportWriteFeedback).not.toHaveBeenCalled();expect(c.setError).not.toHaveBeenCalled();expect(c.setIsSaving).not.toHaveBeenCalled();expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledOnce();
 sender.reject(Error("late synthetic HTTP outcome"));await Promise.resolve();
});

it.each(['ONE_PER_DAY','MULTIPLE','MULTIPLE_WITH_WARNING'])("%s: commit gates capture; own ACK does not gate next command",async policy=>{
 const c=sessionFixture(),commit=deferred<any>(),sender=deferred<void>(),started=deferred<void>();
 c.calendar=undefined;c.appView.config.repetitionPolicy=policy;let next=0;c.api.saveStateUpdateWorkflow=vi.fn();
 c.definitionCache.saveStateUpdateLocally.mockImplementation(()=>++next===1?commit.promise:Promise.resolve({localRecordId:'local-B',clientRequestId:'key-B'}));
 c.definitionCache.getStateUpdateResolutionOutcome.mockResolvedValue('pending');c.syncPendingRecords.mockImplementation(()=>{started.resolve();return sender.promise;});
 const first=actual('saveEntry',c)({personRecordId:'person',statusOptionId:'a',repetitionPolicy:policy,...(policy==='MULTIPLE_WITH_WARNING'?{repetitionAcknowledged:true}:{})});
 await Promise.resolve();expect(c.busy).toBe(true);expect(c.reportWriteFeedback).not.toHaveBeenCalled();expect(c.selectedItem).not.toBeNull();
 commit.resolve({localRecordId:'local-A',clientRequestId:'key-A'});await first;await started.promise;
 expect(c.busy).toBe(false);expect(c.saveInFlightRef.current).toBeNull();expect(c.selectedItem).toBeNull();expect(c.reportWriteFeedback).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({kind:'local-saved'}));
 c.selectedItem={person:{id:'person-B',displayName:'Synthetic B'},attendance:null};c.draftRevisionRef.current++;
 await actual('saveEntry',c)({personRecordId:'person-B',statusOptionId:'a',repetitionPolicy:policy,...(policy==='MULTIPLE_WITH_WARNING'?{repetitionAcknowledged:true}:{})});
 expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledTimes(2);expect(c.definitionCache.saveStateUpdateLocally.mock.calls[1][0]).toMatchObject({subjectRecordId:'person-B',historyMode:policy==='ONE_PER_DAY'?'update-current':'append'});
 expect(c.busy).toBe(false);expect(c.deliveryObserversRef.current.size).toBe(2);expect(c.api.saveStateUpdateWorkflow).not.toHaveBeenCalled();
 sender.resolve();await Promise.all(c.deliveries);expect(c.deliveryObserversRef.current.size).toBe(0);expect(c.reportWriteFeedback.mock.calls.some(([f]:any[])=>f.kind==='server-confirmed')).toBe(false);
});

it("ONE_PER_DAY: pending same person/date blocks a second command without touching its body/key",async()=>{
 const c=sessionFixture();c.calendar=undefined;c.definitionCache.getAttendanceDailyRecords.mockResolvedValue([{localRecordId:'original',syncStatus:'syncing'}]);
 await actual('saveEntry',c)({personRecordId:'person',statusOptionId:'a',repetitionPolicy:'ONE_PER_DAY'});
 expect(c.definitionCache.getAttendanceDailyRecords).toHaveBeenCalledWith(expect.objectContaining({subjectRecordId:'person',date:c.date,ownerKey:c.ownerKey,contractId:c.selectedContractId,appViewId:c.appView.id}));
 expect(c.definitionCache.saveStateUpdateLocally).not.toHaveBeenCalled();expect(c.reportWriteFeedback).not.toHaveBeenCalled();expect(c.setError).toHaveBeenCalledWith(expect.stringContaining('intención pendiente'));expect(c.busy).toBe(false);
});


describe("provisional local search is not online write authority", () => {
  it.each([false, true])("preserves an unverified selection without creating an intent (online=%s)", async online => {
    const c = sessionFixture(); c.isOnline = online; c.localSearchPreview = true; vi.spyOn(c.api, "saveStateUpdateWorkflow");
    await actual("saveEntry", c)(...entry(c));
    expect(c.definitionCache.saveStateUpdateLocally).not.toHaveBeenCalled();
    expect(c.api.saveStateUpdateWorkflow).not.toHaveBeenCalled();
    expect(c.setSelectedItem).not.toHaveBeenCalled();
  });
});

it("does not block an ordinary verified offline capture", async () => {
  const c = sessionFixture(); c.isOnline = false; c.localSearchPreview = false;
  await actual("saveEntry", c)(...entry(c));
  expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledOnce();
});

it("B1/C1 keeps the committed day projection eligible while the operator starts the next draft",async()=>{
 const c=sessionFixture();c.isOnline=false;
 await actual("saveEntry",c)(...entry(c));
 expect(c.definitionCache.saveStateUpdateLocally).toHaveBeenCalledOnce();
 const guard=c.refreshLocalDayState.mock.calls[0][2];expect(guard()).toBe(true);
 c.draftRevisionRef.current++;
 expect(guard()).toBe(true);
 c.resolutionScopeRef.current="another-authorized-scope";expect(guard()).toBe(false);
});
