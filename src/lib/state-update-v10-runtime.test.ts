import { withCaptureHandlerContext } from "../test/attendance-capture-handler-context";
import { copyAttendanceEntry, attendanceAttemptKey } from "../renderers/workflows/attendance/attendance-edit-command";
import { attendanceEntryToStateUpdateEntry, attendanceEntryExtraValues } from "../renderers/workflows/attendance/attendance-workflow-logic";
import { attendanceStateFields } from "./attendance-offline";
import { workflowWriteMetadata } from "./workflow-write-contract";
import { OpcoApiError } from "./opco-api";
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { awaitAttendanceDelivery } from "../renderers/workflows/attendance/attendance-delivery";
import { syncPendingStateUpdatesOnce } from "../sync/state-update-sync";
import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "../test/sqlite-script";
// Runtime regression against real SQLite v10 storage and the shared functions.
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { spawn } from "node:child_process";
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { mkdtempSync, rmSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getLocalDatabase, __resetLocalDatabaseForTests, subscribeLocalDatabaseCacheChanges } from "./local-db";
import { cacheAttendanceRemoteSnapshot } from "./attendance-snapshot-cache";
const sqlite = vi.hoisted(() => ({
  openDatabaseAsync: vi.fn()
}));
vi.mock("expo-sqlite", () => sqlite);
function sqliteHarness(databasePath = ":memory:") {
  const worker = spawn("python3", ["-u", "-c", `
import sqlite3,json,sys
c=sqlite3.connect(sys.argv[1], isolation_level=None)
c.row_factory=sqlite3.Row
${PYTHON_SQLITE_SCRIPT_EXECUTOR}
for line in sys.stdin:
 try:
  q=json.loads(line); sql=q['sql']; args=q.get('args',[])
  if q['kind']=='exec':
   if sql.strip() in ('BEGIN','COMMIT','ROLLBACK'): c.execute(sql)
   else: exec_sqlite_script(sql)
   result=None
  else:
   cur=c.execute(sql,args)
   result=[dict(r) for r in cur.fetchall()] if q['kind']=='read' else {'changes':cur.rowcount}
  print(json.dumps({'result':result}))
 except Exception as e: print(json.dumps({'error':str(e),'sqliteCode':getattr(e,'sqlite_errorcode',None),'sqliteName':getattr(e,'sqlite_errorname',None)}))
`, databasePath]);
  let buffer = "";
  const queue: {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
  }[] = [];
  worker.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const end = buffer.indexOf("\n");
      const reply = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      const task = queue.shift()!;
      if (reply.error) task.reject(Object.assign(new Error(reply.error), {
        sqliteCode: reply.sqliteCode,
        sqliteName: reply.sqliteName
      }));else task.resolve(reply.result);
    }
  });
  const query = (kind: string, sql: string, args: unknown[] = []) => new Promise<any>((resolve, reject) => {
    queue.push({
      resolve,
      reject
    });
    worker.stdin.write(JSON.stringify({
      kind,
      sql,
      args
    }) + "\n");
  });
  const db = {
    execAsync: (sql: string) => query("exec", sql),
    getAllAsync: (sql: string, ...args: unknown[]) => query("read", sql, args),
    getFirstAsync: async (sql: string, ...args: unknown[]) => (await query("read", sql, args))[0] ?? null,
    runAsync: vi.fn((sql: string, ...args: unknown[]) => query("write", sql, args)),
    withTransactionAsync: async (task: () => Promise<void>) => {
      await query("exec", "BEGIN");
      try {
        await task();
        await query("exec", "COMMIT");
      } catch (error) {
        await query("exec", "ROLLBACK");
        throw error;
      }
    },
    closeAsync: async () => {
      worker.kill();
    }
  };
  return {
    db,
    stop: () => worker.kill()
  };
}

const scope = { ownerKey: "synthetic-owner", contractId: "synthetic-contract", targetEntityTypeId: "synthetic-target", date: "2026-10-12" };
const subject = { id: "synthetic-subject", displayName: "Synthetic subject" };
const event = { recordId: "shared-remote-event", updatedAt: "2026-10-12T12:00:00Z", date: scope.date, subject, stateValues: [{ fieldId: "date", value: scope.date, label: null, optionId: null }] };
let temporaryDirectory: string | undefined;
let harness: ReturnType<typeof sqliteHarness>, store: ReturnType<typeof getLocalDatabase>;
beforeEach(async () => { __resetLocalDatabaseForTests(); harness = sqliteHarness(); sqlite.openDatabaseAsync.mockResolvedValue(harness.db); store = getLocalDatabase(); await store.getSelectedContractId(); });
afterEach(() => { harness.stop(); __resetLocalDatabaseForTests(); if (temporaryDirectory) { rmSync(temporaryDirectory, { recursive: true, force: true }); temporaryDirectory = undefined; } });
const attendanceScope = { ...scope, appViewId: "attendance-view", historyMode: "update-current" as const, uniqueness: "subject-date" as const };
const genericScope = { ...scope, appViewId: "generic-view", dateFieldId: "date", historyMode: "append" as const, uniqueness: "subject" as const };
async function snapshot(view: typeof attendanceScope | typeof genericScope, status = "present") {
 const configuredEvent = { ...event, stateValues: [{ fieldId: "status", optionId: status, label: status === "present" ? "PRESENTE" : "AUSENTE" }] };
 return store.upsertStateUpdateSnapshot({ ...view, items: [{ subject, current: configuredEvent }], latest: [configuredEvent] });
}
const inputFor = (view = attendanceScope) => ({ ...view, subjectRecordId: subject.id,
  subjectDisplayName: subject.displayName, stateFields: [], stateValues: [{ fieldId: "status", optionId: "absent" }], extraValues: {} });
async function projections() {
 return harness.db.getAllAsync("SELECT key,value FROM app_metadata WHERE substr(key,1,26)='state_update_v10_snapshot:' ORDER BY key");
}
async function reopenFile() {
 harness.stop(); __resetLocalDatabaseForTests();
 harness = sqliteHarness(temporaryDirectory + "/db.sqlite"); sqlite.openDatabaseAsync.mockResolvedValue(harness.db);
 store = getLocalDatabase(); await store.getSelectedContractId();
}
async function fileDatabase() {
 harness.stop(); __resetLocalDatabaseForTests(); temporaryDirectory = mkdtempSync("/tmp/opco-v10-runtime-");
 harness = sqliteHarness(temporaryDirectory + "/db.sqlite"); sqlite.openDatabaseAsync.mockResolvedValue(harness.db);
 store = getLocalDatabase(); await store.getSelectedContractId();
}
async function seedSubject() {
 await store.upsertRemoteRecords({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: "source",
   records: [{ id: subject.id, displayName: subject.displayName, updatedAt: event.updatedAt, values: {} }] });
}
async function search(view: typeof attendanceScope | typeof genericScope) {
 return store.searchStateUpdateSubjects({ ...view, sourceEntityTypeId: "source", search: "Synthetic" });
}
async function seedLegacy(view = genericScope) {
 const row = { ...scope, appViewId: view.appViewId, subjectRecordId: subject.id, subjectDisplayName: subject.displayName,
   stateValues: [{ fieldId: "status", optionId: "present" }, { fieldId: "date", value: scope.date }], expectedUpdatedAt: event.updatedAt };
 await harness.db.runAsync(`INSERT INTO entity_records(local_id,server_id,owner_key,contract_id,entity_type_id,display_name,values_json,remote_updated_at,cached_at,sync_status)
   VALUES (?,?,?,?,?,?,?,?,?,'synced')`, "legacy-row", event.recordId, scope.ownerKey, scope.contractId, scope.targetEntityTypeId,
   subject.displayName, JSON.stringify(row), event.updatedAt, event.updatedAt);
}
it.each(["attendance-first", "generic-first"])("persists shared remote identity and isolated snapshots in either order: %s", async order => {
 await fileDatabase(); await seedSubject();
 const views = order === "attendance-first" ? [attendanceScope, genericScope] : [genericScope, attendanceScope];
 const schema = await harness.db.getAllAsync("SELECT name,sql FROM sqlite_master WHERE type IN ('table','index') ORDER BY name");
 for (const view of views) { expect((await snapshot(view)).contentVerified).toBe(true); await snapshot(view); }
 expect((await store.listStateUpdateLatest(attendanceScope)).pagination.total).toBe(1);
 expect((await store.listStateUpdateLatest(genericScope)).pagination.total).toBe(1);
 expect(await harness.db.getFirstAsync("SELECT COUNT(*) n FROM app_metadata WHERE key LIKE 'state_update_v10_remote:%'")).toEqual({ n: 1 });
 const before = await projections(); expect(before).toHaveLength(2);
 await reopenFile(); expect(await projections()).toEqual(before);
 for (const view of views) expect((await search(view))[0].current?.stateValues[0].optionId).toBe("present");
 expect(await harness.db.getAllAsync("SELECT name,sql FROM sqlite_master WHERE type IN ('table','index') ORDER BY name")).toEqual(schema);
});
it("keeps legacy rows and RECORDS source identity while hydrating both AppViews", async () => {
 await seedSubject(); await seedLegacy(); const before = await harness.db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id");
 await snapshot(attendanceScope); await snapshot(genericScope);
 expect(await harness.db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id")).toEqual(before);
 expect((await search(genericScope))[0].current?.recordId).toBe("legacy-row");
 const records = await store.listCachedRecords({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: "source" });
 expect(records.records[0].serverId).toBe(subject.id);
});
it("preserves equal-date distinct events, current/latest reuse, historical dates and confirmed null", async () => {
 await fileDatabase(); await seedSubject();
 const a = { ...event, recordId: "A", date: "2026-08-13", stateValues: [{ fieldId: "date", value: "2026-08-13", label: null, optionId: null }] };
 const b = { ...a, recordId: "B" };
 const r = await store.upsertStateUpdateSnapshot({ ...genericScope, items: [{ subject, current: a }], latest: [a, b], complete: true, expectedRemoteEventCount: 2 });
 expect(r).toMatchObject({ contentVerified: true, persistedRemoteEventCount: 2 });
 const latest = await store.listStateUpdateLatest(genericScope); expect(latest.pagination.total).toBe(2);
 expect((await search(genericScope))[0].current?.stateValues[0].value).toBe("2026-08-13");
 const selected = latest.items[0].recordId;
 expect((await store.getCachedRecord({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId, recordId: selected }))?.serverId).toBe("A");
 expect(await store.getCachedRecord({ ownerKey: "another-owner", contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId, recordId: selected })).toBeNull();
 await store.upsertStateUpdateSnapshot({ ...genericScope, items: [{ subject, current: null }], latest: [] });
 await reopenFile(); expect((await search(genericScope))[0].current).toBeNull();
 expect((await store.listStateUpdateLatest(genericScope)).pagination.total).toBe(2);
});
it("completes only the selected intention against a foreign legacy binding, retaining append and authorization", async () => {
 await fileDatabase(); await seedLegacy(); await snapshot(attendanceScope);
 const own = await store.saveStateUpdateLocally({ ...inputFor(), overwrite: true, expectedUpdatedAt: event.updatedAt });
 const one = await store.saveStateUpdateLocally({ ...inputFor(), ...genericScope });
 const two = await store.saveStateUpdateLocally({ ...inputFor(), ...genericScope });
 expect(one.localRecordId).not.toBe(two.localRecordId);
 const op = (await store.listPendingStateUpdateOperations(scope.ownerKey)).find(p => p.localRecordId === own.localRecordId)!;
 const before = await harness.db.getAllAsync("SELECT * FROM pending_operations WHERE id!=? ORDER BY id", op.id);
 const physical = await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id='legacy-row'");
 await store.saveStateUpdateLocally({ ...inputFor(), preserveIdenticalConfirmedIntent: true });
 expect((await store.listPendingStateUpdateOperations(scope.ownerKey)).find(p => p.id === op.id)).toEqual(op);
 await store.completeStateUpdateOperation(op, { result: "UPDATED", recordId: event.recordId, subjectRecordId: subject.id, updatedAt: "2026-10-12T13:00:00Z" });
 expect(await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id")).toEqual(before);
 expect(await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id='legacy-row'")).toEqual(physical);
 expect(await store.getStateUpdateResolutionOutcome({ ...attendanceScope, localRecordId: own.localRecordId, clientRequestId: own.clientRequestId! })).toBe("confirmed");
 await reopenFile();
 const receipt = await store.getCachedRecord({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId, recordId: own.localRecordId });
 expect(receipt?.serverId).toBe(event.recordId);
 expect(await harness.db.getFirstAsync("SELECT server_id FROM entity_records WHERE local_id=?", own.localRecordId)).toEqual({ server_id: null });
});
it("Use Opco restores only one durable conflict after reopen, without consuming another AppView", async () => {
 await fileDatabase(); await seedLegacy(); await snapshot(attendanceScope);
 const own = await store.saveStateUpdateLocally(inputFor());
 const other = await store.saveStateUpdateLocally({ ...inputFor(), ...genericScope });
 const ops = await store.listPendingStateUpdateOperations(scope.ownerKey);
 for (const op of ops) await store.markStateUpdateOperationConflict(op, { result: "CONFLICT", subjectRecordId: subject.id,
   requested: { stateValues: [] }, existing: { recordId: event.recordId, updatedAt: event.updatedAt, stateValues: [{ fieldId: "status", optionId: "present", label: null }] } });
 const beforeRow = await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?", other.localRecordId);
 const beforeOp = await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE local_record_id=?", other.localRecordId);
 const selected = (await store.listStateUpdateConflicts(attendanceScope))[0]; await reopenFile();
 await store.discardStateUpdateLocalChange({ ...attendanceScope, subjectRecordId: subject.id, localRecordId: own.localRecordId, conflictIdentity: selected.conflictIdentity! });
 expect(await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?", other.localRecordId)).toEqual(beforeRow);
 expect(await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE local_record_id=?", other.localRecordId)).toEqual(beforeOp);
 expect(await store.listStateUpdateConflicts(attendanceScope)).toEqual([]);
 expect((await store.listStateUpdateConflicts(genericScope))[0].localRecordId).toBe(other.localRecordId);
});
it("rollback preserves receipts, metadata and outbox, and the shared queue continues", async () => {
 await snapshot(attendanceScope);
 const own = await store.saveStateUpdateLocally(inputFor()); const op = (await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 const rows = await harness.db.getAllAsync("SELECT * FROM entity_records"), outbox = await harness.db.getAllAsync("SELECT * FROM pending_operations"), meta = await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key");
 const run = harness.db.runAsync.getMockImplementation()!;
 harness.db.runAsync.mockImplementation((sql, ...args) => { if (sql.startsWith("INSERT INTO app_metadata") && String(args[0]).startsWith("state_update_v10_snapshot:")) throw Error("injected projection failure"); return run(sql, ...args); });
 await expect(store.completeStateUpdateOperation(op, { result: "UPDATED", recordId: event.recordId, subjectRecordId: subject.id, updatedAt: "2026-10-12T13:00:00Z" })).rejects.toThrow("injected projection failure");
 harness.db.runAsync.mockImplementation(run);
 expect(await harness.db.getAllAsync("SELECT * FROM entity_records")).toEqual(rows);
 expect(await harness.db.getAllAsync("SELECT * FROM pending_operations")).toEqual(outbox);
 expect(await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(meta);
 await store.completeStateUpdateOperation(op, { result: "UPDATED", recordId: event.recordId, subjectRecordId: subject.id, updatedAt: "2026-10-12T13:00:00Z" });
 expect(await store.getStateUpdateResolutionOutcome({ ...attendanceScope, localRecordId: own.localRecordId, clientRequestId: own.clientRequestId! })).toBe("confirmed");
});
it("late responses cannot consume a new edit or mutate another scope", async () => {
 await snapshot(attendanceScope); const saved = await store.saveStateUpdateLocally(inputFor());
 const old = (await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 await store.saveStateUpdateLocally({ ...inputFor(), extraValues: { changed: "synthetic" } });
 const before = { rows: await harness.db.getAllAsync("SELECT * FROM entity_records"), outbox: await harness.db.getAllAsync("SELECT * FROM pending_operations"), meta: await projections() };
 await store.completeStateUpdateOperation(old, { result: "UPDATED", recordId: event.recordId, subjectRecordId: subject.id, updatedAt: "2026-10-12T13:00:00Z" });
 expect(await harness.db.getAllAsync("SELECT * FROM entity_records")).toEqual(before.rows);
 expect(await harness.db.getAllAsync("SELECT * FROM pending_operations")).toEqual(before.outbox);
 expect(await projections()).toEqual(before.meta);
 expect(await store.getStateUpdateResolutionOutcome({ ...attendanceScope, localRecordId: saved.localRecordId, clientRequestId: saved.clientRequestId! })).toBe("superseded");
});
it("an ACK does not certify full snapshot/current coverage", async () => {
 await seedSubject(); await snapshot(genericScope);
 await store.setStateUpdateCurrentCoverage({ ...genericScope, sourceEntityTypeId: "source", coverage: {
   status: "complete", sourceComplete: true, totalSubjects: 1, subjects: { [subject.id]: { status: "verified", remoteRecordId: event.recordId } }, requestCount: 1, durationMs: 1, refreshedAt: event.updatedAt } });
 expect((await store.getStateUpdateCurrentCoverage({ ...genericScope, sourceEntityTypeId: "source" }))?.status).toBe("complete");
 const own = await store.saveStateUpdateLocally({ ...inputFor(), ...genericScope });
 const op = (await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 await store.completeStateUpdateOperation(op, { result: "CREATED", recordId: "new-event", subjectRecordId: subject.id, updatedAt: "2026-10-12T13:00:00Z" });
 expect((await store.getStateUpdateCurrentCoverage({ ...genericScope, sourceEntityTypeId: "source" }))?.status).toBe("partial");
 expect(await store.getStateUpdateResolutionOutcome({ ...genericScope, localRecordId: own.localRecordId, clientRequestId: own.clientRequestId! })).toBe("confirmed");
});
it("resolves a scoped remote ID without borrowing another AppView's physical row", async () => {
 await seedLegacy(); await snapshot(attendanceScope);
 const cached = await store.getCachedRecord({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId,
   recordId: event.recordId, appViewId: attendanceScope.appViewId, date: scope.date });
 expect(cached?.values.appViewId).toBe(attendanceScope.appViewId);
 const saved = await store.saveStateUpdateLocally({ ...inputFor(), overwrite: true, expectedUpdatedAt: event.updatedAt });
 const pending = await store.getCachedRecord({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId,
   recordId: event.recordId, appViewId: attendanceScope.appViewId, date: scope.date });
 expect(pending?.localId).toBe(saved.localRecordId); expect(pending?.serverId).toBe(event.recordId);
});
it("isolates new intentions sharing legacy keys across owners without changing existing IDs", async () => {
 const first = await store.saveStateUpdateLocally(inputFor());
 const before = await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?", first.localRecordId);
 const second = await store.saveStateUpdateLocally({ ...inputFor(), ownerKey: "second-owner" });
 expect(second.localRecordId).not.toBe(first.localRecordId);
 await store.saveStateUpdateLocally({ ...inputFor(), ownerKey: "second-owner" });
 expect((await store.listPendingStateUpdateOperations("second-owner"))[0].localRecordId).toBe(second.localRecordId);
 expect(await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?", first.localRecordId)).toEqual(before);
 expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toHaveLength(1);
});
it("does not expose workflow receipts as RECORDS and preserves a canonical RECORDS identity", async () => {
 await store.upsertRemoteRecords({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId,
   records: [{ id: event.recordId, displayName: "Canonical synthetic", values: { status: "canonical" }, updatedAt: event.updatedAt }] });
 const before = await harness.db.getAllAsync("SELECT * FROM entity_records"); await snapshot(attendanceScope);
 const saved = await store.saveStateUpdateLocally(inputFor());
 const op = (await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 await store.completeStateUpdateOperation(op, { result: "UPDATED", recordId: event.recordId, subjectRecordId: subject.id, updatedAt: "2026-10-12T13:00:00Z" });
 expect(await harness.db.getAllAsync("SELECT * FROM entity_records WHERE local_id<>?", saved.localRecordId)).toEqual(before);
 const records = await store.listCachedRecords({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId });
 expect(records.records).toHaveLength(1); expect(records.records[0].serverId).toBe(event.recordId);
});

it("confirmed null never revives an old accepted receipt when creating the next intention", async () => {
 await fileDatabase(); await snapshot(attendanceScope);
 const saved = await store.saveStateUpdateLocally(inputFor());
 const op = (await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 await store.completeStateUpdateOperation(op, { result: "UPDATED", recordId: event.recordId, subjectRecordId: subject.id, updatedAt: event.updatedAt });
 await store.upsertStateUpdateSnapshot({ ...attendanceScope, items: [{ subject, current: null }], latest: [] });
 await reopenFile(); await store.saveStateUpdateLocally(inputFor());
 const next = (await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 expect(next.localRecordId).toBe(saved.localRecordId); expect(next.serverRecordId).toBeNull();
 expect((next.payload as Record<string, unknown>).expectedUpdatedAt).toBeNull();
});
it("hydrates the same real remote event in both AppViews without a physical UNIQUE collision", async () => {
 await snapshot(attendanceScope); await snapshot(genericScope);
 expect(await projections()).toHaveLength(2);
});
it("a pending overlay for another query date does not hide the remote event in this date", async () => {
 await seedSubject(); await snapshot(attendanceScope); await store.saveStateUpdateLocally(inputFor());
 const next = { ...attendanceScope, date: "2026-10-13" };
 const remote = { ...event, updatedAt: "2026-10-13T12:00:00Z", stateValues: [{ fieldId: "status", optionId: "present", label: null, value: null }] };
 await store.upsertStateUpdateSnapshot({ ...next, items: [{ subject, current: remote }], latest: [] });
 expect((await store.searchStateUpdateSubjects({ ...next, sourceEntityTypeId: "source", search: "Synthetic" }))[0].current?.stateValues[0].optionId).toBe("present");
 expect((await search(attendanceScope))[0].current?.stateValues[0].optionId).toBe("absent");
 expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toHaveLength(1);
});

it("refuses to claim or complete an outbox whose durable row belongs to a different owner", async () => {
 await store.saveStateUpdateLocally(inputFor()); const op = (await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 await harness.db.runAsync("UPDATE entity_records SET owner_key=? WHERE local_id=?", "other-owner", op.localRecordId);
 const before = { row: await harness.db.getAllAsync("SELECT * FROM entity_records"), operations: await harness.db.getAllAsync("SELECT * FROM pending_operations") };
 expect(await store.markStateUpdateOperationSyncing(op.id, op.clientRequestId)).toBe(false);
 await store.completeStateUpdateOperation(op, { result: "UPDATED", recordId: event.recordId, subjectRecordId: subject.id, updatedAt: event.updatedAt });
 expect(await harness.db.getAllAsync("SELECT * FROM entity_records")).toEqual(before.row);
 expect(await harness.db.getAllAsync("SELECT * FROM pending_operations")).toEqual(before.operations);
});

async function cacheAttendanceDefinition() {
 await store.upsertAppViewDefinition({ ownerKey: scope.ownerKey, contractId: scope.contractId,
  appViewId: attendanceScope.appViewId, appViewType: "WORKFLOW", workflowKey: "attendance", status: "ready", lastPreparedAt: event.updatedAt,
  definition: { kind: "state-update", appView: { id: attendanceScope.appViewId, name: "Attendance", slug: "attendance", icon: null, sortOrder: 0, type: "WORKFLOW",
    config: { workflowKey: "attendance", personFieldId: "subject-field", dateFieldId: "date", statusFieldId: "status", sourceEntityTypeId: "source", targetEntityTypeId: scope.targetEntityTypeId } },
    historyMode: "update-current", uniqueness: "subject-date", sourceEntityTypeId: "source", sourceEntityTypeName: "Synthetic", targetEntityTypeId: scope.targetEntityTypeId, targetEntityTypeName: "States",
    subjectFieldId: "subject-field", dateFieldId: "date", stateFields: [{ fieldId: "status", label: "Status", required: true, options: [] }], extraFields: [] } });
}
it("Attendance hydration retains distinct latest IDs and the authoritative current for the same person/day", async () => {
 await fileDatabase(); await seedSubject();
 await cacheAttendanceDefinition();
 const current = { recordId: "B", statusOptionId: "absent", statusLabel: "Absent", observation: null, updatedAt: "2026-10-12T14:00:00Z" };
 const result = await cacheAttendanceRemoteSnapshot({ appViewId: attendanceScope.appViewId, contractId: scope.contractId,
  ownerKey: scope.ownerKey, config: { statusFieldId: "status", personFieldId: "subject-field", dateFieldId: "date" }, store,
  response: { appView: { id: attendanceScope.appViewId, name: "Attendance", slug: "attendance" }, date: scope.date,
    sourceEntityType: { id: "source", name: "Synthetic" }, targetEntityType: { id: scope.targetEntityTypeId, name: "States" },
    statuses: [{ optionId: "present", label: "Present", isDefaultCheckIn: true }, { optionId: "absent", label: "Absent", isDefaultCheckIn: false }],
    items: [{ person: subject, attendance: current }], summary: { totalRegistered: 2 },
    latest: [{ attendanceRecordId: "B", person: subject, statusOptionId: "absent", statusLabel: "Absent", updatedAt: current.updatedAt },
      { attendanceRecordId: "A", person: subject, statusOptionId: "present", statusLabel: "Present", updatedAt: event.updatedAt }] } });
 expect(result.complete).toBe(true); expect((await store.listStateUpdateLatest(attendanceScope)).pagination.total).toBe(2);
 await reopenFile(); expect((await search(attendanceScope))[0].current?.stateValues[0].optionId).toBe("absent");
});

it("normalizes historical cached uniqueness at the SQL reader boundary after SQLite reopen", async () => {
 await fileDatabase(); await cacheAttendanceDefinition(); await snapshot(attendanceScope);
 const cached = await harness.db.getFirstAsync("SELECT definition_json FROM app_view_definitions WHERE app_view_id=?", attendanceScope.appViewId);
 const definition = JSON.parse(cached.definition_json); definition.uniqueness = { mode: "subject-date" };
 await harness.db.runAsync("UPDATE app_view_definitions SET definition_json=? WHERE app_view_id=?", JSON.stringify(definition), attendanceScope.appViewId);
 const before = await projections(); await reopenFile();
 const input = { ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId,
   recordId: event.recordId, appViewId: attendanceScope.appViewId, date: scope.date };
 expect((await store.getAppViewDefinition(scope.ownerKey, scope.contractId, attendanceScope.appViewId))?.definition.kind).toBe("state-update");
 expect((await store.getCachedRecord(input))?.serverId).toBe(event.recordId);
 expect(await store.getCachedRecord({ ...input, date: "2026-10-13" })).toBeNull();
 expect(await projections()).toEqual(before);
 definition.uniqueness = { mode: "unsupported" };
 await harness.db.runAsync("UPDATE app_view_definitions SET definition_json=? WHERE app_view_id=?", JSON.stringify(definition), attendanceScope.appViewId);
 expect((await store.getAppViewDefinition(scope.ownerKey, scope.contractId, attendanceScope.appViewId))?.definition.kind).toBe("error");
 expect(await store.getCachedRecord(input)).toBeNull();
});

it("snapshot recovery consumes only the matching update-current intention and preserves append and foreign conflicts", async()=>{
 await fileDatabase();await snapshot(attendanceScope);await snapshot(genericScope);
 const input={...inputFor(),stateValues:[{fieldId:"status",optionId:"absent"}]};
 const own=await store.saveStateUpdateLocally(input);
 const foreign=await store.saveStateUpdateLocally({...input,...genericScope});
 const ops=await store.listPendingStateUpdateOperations(scope.ownerKey),ownOp=ops.find(op=>op.localRecordId===own.localRecordId)!,foreignOp=ops.find(op=>op.localRecordId===foreign.localRecordId)!;
 await store.failStateUpdateOperation(ownOp,"OpcoNetworkError","Synthetic timeout");
 await store.markStateUpdateOperationConflict(foreignOp,{result:"CONFLICT",subjectRecordId:subject.id,existing:{recordId:event.recordId,updatedAt:event.updatedAt,stateValues:[]},requested:{stateValues:[]},extraValues:[]});
 const foreignBefore=await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",foreign.localRecordId),outboxBefore=await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE id=?",foreignOp.id);
 await snapshot(attendanceScope,"absent");await snapshot(genericScope,"absent");
 expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:own.localRecordId,clientRequestId:own.clientRequestId!})).toBe("confirmed");
 expect(await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",foreign.localRecordId)).toEqual(foreignBefore);expect(await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE id=?",foreignOp.id)).toEqual(outboxBefore);
 await reopenFile();expect((await harness.db.getAllAsync("SELECT id FROM pending_operations")).map((op:{id:string})=>op.id)).toEqual([foreignOp.id]);
});
it("snapshot equality cannot consume an append intention or a known different remote identity",async()=>{
 await snapshot(attendanceScope);await snapshot(genericScope);
 const stateValues=[{fieldId:"status",optionId:"absent",label:null}],own=await store.saveStateUpdateLocally({...inputFor(),stateValues}),append=await store.saveStateUpdateLocally({...inputFor(),...genericScope,stateValues});
 const before=await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id");
 await store.upsertStateUpdateSnapshot({...attendanceScope,items:[{subject,current:{...event,recordId:"different-event",stateValues}}]});await snapshot(genericScope,"absent");
 expect(await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id")).toEqual(before);
 expect((await store.getCachedRecord({ownerKey:scope.ownerKey,contractId:scope.contractId,entityTypeId:scope.targetEntityTypeId,recordId:own.localRecordId}))?.syncStatus).not.toBe("synced");expect(append.clientRequestId).toBeTruthy();
});
it("a receipt failure rolls back snapshot reconciliation and retains the exact authorized intention",async()=>{
 await fileDatabase();await snapshot(attendanceScope);
 const saved=await store.saveStateUpdateLocally({...inputFor(),overwrite:true,expectedUpdatedAt:event.updatedAt,stateValues:[{fieldId:"status",optionId:"absent"}]});
 const beforeRows=await harness.db.getAllAsync("SELECT * FROM entity_records"),beforeOps=await harness.db.getAllAsync("SELECT * FROM pending_operations"),beforeMeta=await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key");
 const run=harness.db.runAsync.getMockImplementation()!;
 harness.db.runAsync.mockImplementation((sql,...args)=>{if(sql.includes("sync_status='synced'"))throw Error("injected receipt failure");return run(sql,...args);});
 await expect(snapshot(attendanceScope,"absent")).rejects.toThrow("injected receipt failure");harness.db.runAsync.mockImplementation(run);
 expect(await harness.db.getAllAsync("SELECT * FROM entity_records")).toEqual(beforeRows);expect(await harness.db.getAllAsync("SELECT * FROM pending_operations")).toEqual(beforeOps);expect(await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(beforeMeta);
 await reopenFile();expect((await store.listPendingStateUpdateOperations(scope.ownerKey))[0].clientRequestId).toBe(saved.clientRequestId);await snapshot(attendanceScope,"absent");expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toEqual([]);
});

it("an exact current snapshot does not silently resolve an update-current conflict",async()=>{
 await fileDatabase();await snapshot(attendanceScope);
 const saved=await store.saveStateUpdateLocally({...inputFor(),stateValues:[{fieldId:"status",optionId:"absent"}]});const op=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 await store.markStateUpdateOperationConflict(op,{result:"CONFLICT",subjectRecordId:subject.id,existing:{recordId:event.recordId,updatedAt:event.updatedAt,stateValues:[]},requested:{stateValues:[]},extraValues:[]});
 const beforeRow=await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",saved.localRecordId),beforeOp=await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE id=?",op.id);
 await snapshot(attendanceScope,"absent");await reopenFile();
 expect(await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",saved.localRecordId)).toEqual(beforeRow);expect(await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE id=?",op.id)).toEqual(beforeOp);expect((await store.listStateUpdateConflicts(attendanceScope)).length).toBe(1);
});

it("observes the durable SQLite ACK before the real provider callback's blocked diagnostics", async () => {
 await fileDatabase();await seedSubject();await snapshot(attendanceScope);
 const saved=await store.saveStateUpdateLocally(inputFor());
 const original=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 let release!:()=>void,entered!:()=>void;
 const held=new Promise<void>(resolve=>{release=resolve;});const started=new Promise<void>(resolve=>{entered=resolve;});
 const refreshPendingRecordsCount=vi.fn(async()=>{});
 const source=ts.createSourceFile("lifecycle.ts",readFileSync("src/state/use-pending-work-lifecycle.ts","utf8"),ts.ScriptTarget.Latest,true);
 let callback="";const visit=(node:ts.Node)=>{if(ts.isVariableDeclaration(node)&&node.name.getText(source)==="syncPendingRecords"&&node.initializer&&ts.isCallExpression(node.initializer))callback=node.initializer.arguments[0].getText(source);ts.forEachChild(node,visit);};visit(source);expect(callback).not.toBe("");
 const result={result:"UPDATED" as const,recordId:event.recordId,subjectRecordId:subject.id,updatedAt:"2026-10-12T13:00:00Z"};
 const api={saveStateUpdateWorkflow:vi.fn(async (..._args:unknown[])=>({appView:{id:attendanceScope.appViewId,name:"Synthetic",slug:"synthetic"},results:[result]}))};
 const context={token:"synthetic",ownerKey:scope.ownerKey,authGeneration:1,selectedContractIdState:scope.contractId,createSyncRunId:()=>"synthetic-run",
  runPendingWorkAfterReadiness:async()=>{await syncPendingStateUpdatesOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"});return "completed";},
  isSessionLifecycleScopeCurrent:()=>true,readCurrentScope:()=>({}),setRecordsReconnectRefreshKeyRef:{current:vi.fn()},shouldShowStateUpdateDiagnostics:true,
  refreshStateUpdateDiagnostics:()=>{entered();return held;},refreshPendingRecordsCount};
 const sync=new Function(...Object.keys(context),ts.transpileModule("return "+callback,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText)(...Object.values(context));
 const delivery=await awaitAttendanceDelivery({sync,readOutcome:()=>store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:saved.localRecordId,clientRequestId:saved.clientRequestId!}),
  subscribe:listener=>subscribeLocalDatabaseCacheChanges(listener,{ownerKey:scope.ownerKey,contractId:scope.contractId,kinds:["sync"]})});
 await started;expect(delivery.delivery).toBe("confirmed");expect(refreshPendingRecordsCount).not.toHaveBeenCalled();
 expect(api.saveStateUpdateWorkflow).toHaveBeenCalledExactlyOnceWith("synthetic",scope.contractId,attendanceScope.appViewId,expect.objectContaining({clientRequestId:original.clientRequestId,date:scope.date,subjectRecordId:subject.id,stateValues:[expect.objectContaining({fieldId:"status",optionId:"absent"})]}),expect.any(Object));
 expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toHaveLength(0);
 expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:saved.localRecordId,clientRequestId:original.clientRequestId!})).toBe("confirmed");
 release();await Promise.resolve();await Promise.resolve();await reopenFile();
 expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:saved.localRecordId,clientRequestId:original.clientRequestId!})).toBe("confirmed");
 expect((await store.listStateUpdateLatest(attendanceScope)).items).toEqual([expect.objectContaining({recordId:saved.localRecordId,subject,stateValues:[{fieldId:"status",optionId:"absent",label:null}],updatedAt:result.updatedAt})]);
 const receipt=await harness.db.getFirstAsync("SELECT server_id,sync_status,values_json FROM entity_records WHERE local_id=?",saved.localRecordId);
 expect(receipt).toMatchObject({server_id:null,sync_status:"synced"});
 expect(JSON.parse(receipt.values_json)).toMatchObject({clientRequestId:original.clientRequestId,__opcoStateUpdateRemote:{format:1,recordId:event.recordId}});
});


it("P2: A releases the real save handler after its durable receipt while B remains in HTTP", async () => {
 await fileDatabase();
 const b=await store.saveStateUpdateLocally({...inputFor(),subjectRecordId:"synthetic-B",subjectDisplayName:"Synthetic B",historyMode:"append",repetitionPolicy:"MULTIPLE"});
 let releaseB!:()=>void,enteredB!:()=>void;const heldB=new Promise<void>(resolve=>{releaseB=resolve;});const startedB=new Promise<void>(resolve=>{enteredB=resolve;});
 const api:any={getAuthSessionGeneration:()=>0,isAuthSessionCurrent:(g:number)=>g===0,
  getStateUpdateWorkflow:vi.fn(async()=>({appView:{id:attendanceScope.appViewId},date:scope.date,repetitionPolicy:"MULTIPLE",historyMode:"append",uniqueness:"subject-date"})),
  saveStateUpdateWorkflow:vi.fn(async(_t:unknown,_c:unknown,_v:unknown,body:any)=>{if(body.subjectRecordId==="synthetic-B"){enteredB();await heldB;}return {appView:{id:attendanceScope.appViewId,name:"Synthetic",slug:"synthetic"},results:[{result:"CREATED",recordId:body.subjectRecordId===subject.id?"remote-A":"remote-B",subjectRecordId:body.subjectRecordId,updatedAt:"2026-10-12T13:00:00Z"}]};})};
 let engine!:Promise<unknown>;const queued:any[]=[];
 const c:Record<string,any>={api,authGeneration:0,resolutionScope:"A-scope",resolutionScopeRef:{current:"A-scope"},resolutionMountedRef:{current:true},deliveryAbortRef:{current:null},deliveryObserversRef:{current:new Map()},
  selectedContractId:scope.contractId,ownerKey:scope.ownerKey,token:"synthetic",date:scope.date,isOnline:true,isSaving:false,selectedItem:{person:subject,attendance:null},
  saveInFlightRef:{current:null},draftRevisionRef:{current:0},confirmationSequenceRef:{current:0},onlineAttemptsRef:{current:new Map()},contextFields:[],conflict:null,calendar:undefined,
  statuses:[{optionId:"absent",label:"Synthetic status",isDefaultCheckIn:true}],appView:{id:attendanceScope.appViewId,name:"Synthetic",config:{statusFieldId:"status",targetEntityTypeId:scope.targetEntityTypeId}},
  copyAttendanceEntry,attendanceAttemptKey,attendanceEntryToStateUpdateEntry,attendanceEntryExtraValues,attendanceStateFields,workflowWriteMetadata,OpcoApiError,awaitAttendanceDelivery,
  subscribeLocalDatabaseCacheChanges,definitionCache:store,
  syncPendingRecords:()=>{engine=syncPendingStateUpdatesOnce({api,ownerKey:scope.ownerKey,token:"synthetic",store:{...store,listPendingStateUpdateOperations:async owner=>{
   const operations=await store.listPendingStateUpdateOperations(owner);operations.sort((one,two)=>Number(("subjectRecordId" in one.payload ? one.payload.subjectRecordId : null)!==subject.id)-Number(("subjectRecordId" in two.payload ? two.payload.subjectRecordId : null)!==subject.id));queued.push(...operations);return operations;
  }}});return engine;},
  busy:false,setIsSaving:(busy:boolean)=>{c.busy=busy;},setError:vi.fn(),setRefreshError:vi.fn(),setSuccessMessage:vi.fn(),setTemporalNotice:vi.fn(),clearVisibleError:vi.fn(),recordVisibleError:vi.fn(),reportWriteFeedback:vi.fn(),
  refreshLocalDayState:async()=>{},refreshRecordsSyncSummary:async()=>{},clearPersonFlow:()=>{c.draftRevisionRef.current++;c.selectedItem=null;}};
 const source=ts.createSourceFile("AttendanceWorkflow.tsx",readFileSync("src/renderers/workflows/attendance/AttendanceWorkflow.tsx","utf8"),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 let handler="",observer="";const visit=(node:ts.Node)=>{if(ts.isFunctionDeclaration(node)&&node.name?.text==="observeAttendanceIntentDelivery")observer=node.getText(source);if(ts.isFunctionDeclaration(node)&&node.name?.text==="saveEntry")handler=node.getText(source);ts.forEachChild(node,visit);};visit(source);expect(handler).not.toBe("");
 withCaptureHandlerContext(c);
 const save=new Function(...Object.keys(c),ts.transpileModule(observer+";"+handler+";return saveEntry;",{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText)(...Object.values(c));
 const work=save({personRecordId:subject.id,statusOptionId:"absent",repetitionPolicy:"MULTIPLE"});
 try {
  await startedB;const a=queued.find(op=>op.payload.subjectRecordId===subject.id)!;expect(a).toBeDefined();
  const resultScope={...attendanceScope,localRecordId:a.localRecordId,clientRequestId:a.clientRequestId};
  expect(await store.getStateUpdateResolutionOutcome(resultScope)).toBe("confirmed");
  const receipt=await harness.db.getFirstAsync("SELECT values_json,sync_status FROM entity_records WHERE local_id=?",a.localRecordId);
  expect(receipt.sync_status).toBe("synced");expect(JSON.parse(receipt.values_json)).toMatchObject({clientRequestId:a.clientRequestId,__opcoStateUpdateRemote:{format:1,recordId:"remote-A"},subjectRecordId:subject.id,date:scope.date});
  const sent=api.saveStateUpdateWorkflow.mock.calls.find((call:any[])=>call[3].subjectRecordId===subject.id)[3];
  expect(sent).toEqual({clientRequestId:a.clientRequestId,date:a.payload.date,subjectRecordId:a.payload.subjectRecordId,extraValues:a.payload.extraValues,stateValues:a.payload.stateValues.map((v:any)=>({fieldId:v.fieldId,label:v.label,optionId:v.optionId,value:v.value})),repetitionPolicy:"MULTIPLE",identity:a.payload.identity,expectedUpdatedAt:a.payload.expectedUpdatedAt??undefined,overwrite:a.payload.overwrite});
  expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:b.localRecordId,clientRequestId:b.clientRequestId!})).toBe("pending");
  // SQLite reads above are deterministic barriers, not a timer or latency assertion.
  expect(c.reportWriteFeedback).toHaveBeenCalledWith(expect.objectContaining({kind:"local-saved"}));expect(c.reportWriteFeedback).toHaveBeenLastCalledWith(expect.objectContaining({kind:"server-confirmed"}));
  expect(c.busy).toBe(false);expect(c.saveInFlightRef.current).toBeNull();
 } finally {releaseB();await work;await engine;}
 const a=queued.find(op=>op.payload.subjectRecordId===subject.id)!;await reopenFile();
 expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:a.localRecordId,clientRequestId:a.clientRequestId})).toBe("confirmed");
 expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toEqual([]);expect(api.saveStateUpdateWorkflow).toHaveBeenCalledTimes(2);
});


it.each(["commit","rollback"] as const)("P2: individual receipt notification follows %s and never precedes it",async outcome=>{
 await fileDatabase();const saved=await store.saveStateUpdateLocally(inputFor());const operation=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 const before=await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",saved.localRecordId);
 const beforeOutbox=await harness.db.getAllAsync("SELECT * FROM pending_operations");
 let entered!:()=>void,release!:()=>void;const ready=new Promise<void>(resolve=>{entered=resolve;}),gate=new Promise<void>(resolve=>{release=resolve;});
 const transaction=harness.db.withTransactionAsync;
 vi.spyOn(harness.db,"withTransactionAsync").mockImplementationOnce(task=>transaction(async()=>{await task();entered();await gate;if(outcome==="rollback")throw Error("synthetic rollback before commit");}));
 const own=vi.fn(),foreign=vi.fn();const stop=subscribeLocalDatabaseCacheChanges(own,{ownerKey:scope.ownerKey,contractId:scope.contractId,kinds:["sync"]});
 const stopOther=subscribeLocalDatabaseCacheChanges(foreign,{ownerKey:"other-owner",contractId:scope.contractId,kinds:["sync"]});
 const stopContract=subscribeLocalDatabaseCacheChanges(foreign,{ownerKey:scope.ownerKey,contractId:"other-contract",kinds:["sync"]});
 let done=false;const read=vi.fn(()=>store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:saved.localRecordId,clientRequestId:saved.clientRequestId!}));
 const waiting=awaitAttendanceDelivery({sync:()=>store.completeStateUpdateOperation(operation,{result:"CREATED",recordId:"receipt-A",subjectRecordId:subject.id,updatedAt:"2026-10-12T13:00:00Z"}),readOutcome:read,
  subscribe:listener=>subscribeLocalDatabaseCacheChanges(listener,{ownerKey:scope.ownerKey,contractId:scope.contractId,kinds:["sync"]})}).then(result=>{done=true;return result;});
 try {
  await ready;expect(own).not.toHaveBeenCalled();expect(read).not.toHaveBeenCalled();expect(done).toBe(false);
  release();const result=await waiting;expect(foreign).not.toHaveBeenCalled();
  if(outcome==="commit"){
   expect(result.delivery).toBe("confirmed");expect(own).toHaveBeenCalledOnce();
  }else{
   expect(result.delivery).toBe("pending");expect(result.syncFailure).toEqual(Error("synthetic rollback before commit"));expect(own).not.toHaveBeenCalled();
   expect(await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",saved.localRecordId)).toEqual(before);
   expect(await harness.db.getAllAsync("SELECT * FROM pending_operations")).toEqual(beforeOutbox);
  }
 }finally{release();await waiting;stop();stopOther();stopContract();}
});

it("overlays only the exact pending creation, persists the remote projection and preserves two legitimate same-person/date intentions", async () => {
 await fileDatabase(); await seedSubject();
 const view={...attendanceScope,historyMode:"append" as const};
 const a=await store.saveStateUpdateLocally({...inputFor(),...view});
 const b=await store.saveStateUpdateLocally({...inputFor(),...view});
 expect(a.clientRequestId).not.toBe(b.clientRequestId);
 const before=await harness.db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id");
 const outbox=await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id");
 const origin={version:1 as const,clientRequestId:b.clientRequestId!,recordId:"remote-B",subjectRecordId:subject.id,
   contractId:scope.contractId,appViewId:view.appViewId,targetEntityTypeId:scope.targetEntityTypeId,date:scope.date};
 const remote={...event,recordId:"remote-B",attendanceCreationCommand:origin,stateValues:[{fieldId:"status",optionId:"absent",label:null}]};
 await store.upsertStateUpdateSnapshot({...view,items:[{subject,current:remote}],latest:[remote]});
 const read=()=>store.getAttendanceDailyRecords({...view,subjectRecordId:subject.id});
 const rows=await read();expect(rows).toHaveLength(2);
 expect(rows.map(r=>r.clientRequestId).sort()).toEqual([a.clientRequestId,b.clientRequestId].sort());
 expect(rows.every(r=>r.syncStatus!=="synced")).toBe(true);
 expect(await harness.db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id")).toEqual(before);
 expect(await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id")).toEqual(outbox);
 await reopenFile();expect((await read()).map(r=>r.clientRequestId).sort()).toEqual([a.clientRequestId,b.clientRequestId].sort());
 expect(await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id")).toEqual(outbox);
});

it("S07 FACT: a snapshot of another equal intention cannot complete the local command", async()=>{
 await fileDatabase();await cacheAttendanceDefinition();
 const prepared=(await store.getAppViewDefinition(scope.ownerKey,scope.contractId,attendanceScope.appViewId))!;
 await store.upsertAppViewDefinition({...prepared,definition:{...prepared.definition,appView:{...prepared.definition.appView!,config:{...prepared.definition.appView!.config,operationIntegrity:{version:1,semantics:"FACT",allowAdditionalResolution:true}}}}} as Parameters<typeof store.upsertAppViewDefinition>[0]);
 const own=await store.saveStateUpdateLocally(inputFor());
 const before=await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",own.localRecordId);
 await snapshot(attendanceScope,"absent");
 expect(await harness.db.getAllAsync("SELECT client_request_id FROM pending_operations WHERE client_request_id=?",own.clientRequestId)).toHaveLength(1);
 expect((await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",own.localRecordId)).values_json).toBe(before.values_json);
 await reopenFile();expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:own.localRecordId,clientRequestId:own.clientRequestId!})).not.toBe("confirmed");
});

function coreOriginalFromPayload(raw:unknown){
 const p=raw as import("./state-update-offline").OfflineStateUpdatePayload;
 return {clientRequestId:p.clientRequestId,subjectRecordId:p.subjectRecordId,dateValue:p.date,states:Object.fromEntries(p.stateValues.map(value=>[value.fieldId,value.optionId??value.value])),extraValues:p.extraValues??{},overwrite:p.overwrite===true,expectedUpdatedAt:p.expectedUpdatedAt??undefined,targetRecordId:p.targetRecordId,repetitionPolicy:p.repetitionPolicy,repetitionAcknowledged:p.repetitionAcknowledged,eventOccurredAt:p.eventOccurredAt,captureTime:p.captureTime,operationalDay:p.operationalDay,writeCommand:p.writeCommand,schedule:p.schedule,identity:p.identity,independentOperation:p.independentOperation};
}
async function independentFixture() {
 await fileDatabase(); await cacheAttendanceDefinition(); await seedSubject();
 const prepared=(await store.getAppViewDefinition(scope.ownerKey,scope.contractId,attendanceScope.appViewId))!;
 await store.upsertAppViewDefinition({...prepared,definition:{...prepared.definition,appView:{...prepared.definition.appView!,config:{...prepared.definition.appView!.config,operationIntegrity:{version:1,semantics:"FACT",allowAdditionalResolution:true}}}}} as Parameters<typeof store.upsertAppViewDefinition>[0]);
 const own=await store.saveStateUpdateLocally(inputFor());
 const operation=(await store.listPendingStateUpdateOperations(scope.ownerKey)).find(op=>op.clientRequestId===own.clientRequestId)!;
 const marker=(operation.payload as import("./state-update-offline").OfflineStateUpdatePayload).independentOperation!;
 const proof={version:1 as const,semantics:"FACT" as const,kind:"CREATE" as const,outcome:"CONFLICT" as const,clientRequestId:own.clientRequestId!,policyKey:marker.policyKey};
 const conflict={result:"CONFLICT" as const,subjectRecordId:subject.id,conflictReason:"INDEPENDENT_OPERATION" as const,operationReceipt:proof,existing:{recordId:event.recordId,updatedAt:event.updatedAt,stateValues:[{fieldId:"status",optionId:"absent",label:null}]},requested:{stateValues:[]},differences:[]};
 await store.markStateUpdateOperationConflict(operation,conflict);
 const selected=(await store.listStateUpdateConflicts(attendanceScope))[0];
 return {own,operation,marker,proof,selected,conflict};
}
it.each(["DISCARD","CONFIRM_ADDITIONAL"] as const)("S07 persists %s and accepts only its own central decision after reopening",async action=>{
 const f=await independentFixture();
 const original=(await harness.db.getFirstAsync("SELECT payload_json FROM pending_operations WHERE id=?",f.operation.id)).payload_json;
 await store.queueIndependentResolution!({...attendanceScope,localRecordId:f.own.localRecordId,subjectRecordId:subject.id,conflictIdentity:f.selected.conflictIdentity!,action});
 await reopenFile();
 const pending=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 expect(pending.operation).toBe("STATE_UPDATE_INDEPENDENT");expect(pending.clientRequestId).toBe(f.own.clientRequestId);
 expect(pending.payload).toMatchObject({...JSON.parse(original),independentResolution:{action}});
 expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:f.own.localRecordId,clientRequestId:f.own.clientRequestId!})).toBe("pending");
 const receipt={version:1 as const,intentRequestId:f.own.clientRequestId!,action,appView:{id:attendanceScope.appViewId},resolverUserId:"synthetic-operator",resolvedAt:"2026-10-12T13:00:00Z",originalRecordId:event.recordId,result:action==="DISCARD"?{result:"DISCARDED" as const,subjectRecordId:subject.id}:{result:"CREATED" as const,subjectRecordId:subject.id,recordId:"own-exception",updatedAt:"2026-10-12T13:00:00Z",operationReceipt:{...f.proof,outcome:"ACCEPTED" as const}}};
 await expect(store.completeIndependentResolution!(pending,{...receipt,intentRequestId:"foreign-intention"})).rejects.toThrow();
 expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toHaveLength(1);
 await store.completeIndependentResolution!(pending,receipt);
 expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toHaveLength(0);
 expect(await harness.db.getAllAsync("SELECT key FROM app_metadata WHERE key LIKE 'state_update_independent_resolution:%'")).toHaveLength(1);
 await reopenFile();
 expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:f.own.localRecordId,clientRequestId:f.own.clientRequestId!})).toBe(action==="DISCARD"?"discarded":"confirmed");
});
it("S07 restores a centrally owned conflict without sending or minting a new CREATE",async()=>{
 const f=await independentFixture();
 await harness.db.runAsync("DELETE FROM pending_operations");await harness.db.runAsync("DELETE FROM entity_records WHERE local_id=?",f.own.localRecordId);
 const item={clientRequestId:f.own.clientRequestId!,intent:{version:1 as const,operatorUserId:"synthetic-operator",clientRequestId:f.own.clientRequestId!,policyKey:f.marker.policyKey,receivedAt:"2026-10-12T12:00:00Z",original:coreOriginalFromPayload(f.operation.payload)},result:f.conflict,resolution:null};
 const input={...attendanceScope,items:[item]};
 await store.restoreIndependentOperations!(input);await store.restoreIndependentOperations!(input);await reopenFile();
 const outbox=await harness.db.getAllAsync("SELECT * FROM pending_operations");expect(outbox).toHaveLength(1);expect(outbox[0].client_request_id).toBe(f.own.clientRequestId);expect(outbox[0].attempts).toBe(1);
 const conflicts=await store.listStateUpdateConflicts(attendanceScope);expect(conflicts).toHaveLength(1);expect(conflicts[0].independentConflict?.clientRequestId).toBe(f.own.clientRequestId);
 expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toHaveLength(0);
});
it("S07 a definition rewritten by V3 cannot erase the durable FACT fence",async()=>{
 const f=await independentFixture();
 const definition=(await store.getAppViewDefinition(scope.ownerKey,scope.contractId,attendanceScope.appViewId))!;
 const legacy=JSON.parse(JSON.stringify(definition.definition));delete legacy.appView.config.operationIntegrity;
 await harness.db.runAsync("UPDATE app_view_definitions SET definition_json=? WHERE owner_key=? AND contract_id=? AND app_view_id=?",JSON.stringify(legacy),scope.ownerKey,scope.contractId,attendanceScope.appViewId);
 const next=await store.saveStateUpdateLocally({...inputFor(),subjectRecordId:"another-synthetic-subject",subjectDisplayName:"Another synthetic subject"});
 expect(next.independentOperation?.kind).toBe("CREATE");expect(next.independentOperation?.policyKey).toBe(f.marker.policyKey);
 expect(next.clientRequestId).not.toBe(f.own.clientRequestId);
 await reopenFile();
 expect(await harness.db.getAllAsync("SELECT client_request_id FROM pending_operations WHERE client_request_id IN (?,?)",next.clientRequestId,f.own.clientRequestId)).toHaveLength(2);
});
it("S07 an owned remote discard settles a local conflict and stale recovery cannot resurrect it",async()=>{
 const f=await independentFixture();
 const receipt={version:1 as const,intentRequestId:f.own.clientRequestId!,action:"DISCARD" as const,appView:{id:attendanceScope.appViewId},resolverUserId:"synthetic-operator",resolvedAt:"2026-10-12T13:00:00Z",originalRecordId:event.recordId,result:{result:"DISCARDED" as const,subjectRecordId:subject.id}};
 const item={clientRequestId:f.own.clientRequestId!,intent:{version:1 as const,operatorUserId:"synthetic-operator",clientRequestId:f.own.clientRequestId!,policyKey:f.marker.policyKey,receivedAt:"2026-10-12T12:00:00Z",original:coreOriginalFromPayload(f.operation.payload)},result:f.conflict,resolution:receipt};
 await store.restoreIndependentOperations!({...attendanceScope,items:[item]});
 expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:f.own.localRecordId,clientRequestId:f.own.clientRequestId!})).toBe("discarded");
 await store.restoreIndependentOperations!({...attendanceScope,items:[{...item,resolution:null}]});await reopenFile();
 expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toHaveLength(0);
 expect(await store.listStateUpdateConflicts(attendanceScope)).toHaveLength(0);
});
it("S07 remote version review preserves the original intention and archives the superseded proposal",async()=>{
 const f=await independentFixture();const identity={...attendanceScope,localRecordId:f.own.localRecordId,subjectRecordId:subject.id};
 await store.queueIndependentResolution!({...identity,conflictIdentity:f.selected.conflictIdentity!,action:"CONFIRM_ADDITIONAL"});
 const pending=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 const changed={...f.conflict,resolutionReviewRequired:true,existing:{...f.conflict.existing,updatedAt:"2026-10-12T14:00:00.000Z"}};
 await store.markStateUpdateOperationConflict(pending,changed);
 const review=(await store.listStateUpdateConflicts(attendanceScope))[0];expect(review.independentReviewRequired).toBe(true);expect(review.independentResolution?.expectedUpdatedAt).toBe(event.updatedAt);
 await store.queueIndependentResolution!({...identity,conflictIdentity:review.conflictIdentity!,action:"CONFIRM_ADDITIONAL"});
 const next=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];expect(next.clientRequestId).toBe(f.own.clientRequestId);expect(next.payload).toMatchObject({...f.operation.payload,independentResolution:{expectedUpdatedAt:changed.existing.updatedAt}});
 expect(await harness.db.getAllAsync("SELECT key FROM app_metadata WHERE key LIKE 'state_update_resolution_attempt:%'")).toHaveLength(1);
 // The first in-flight response cannot put this newer explicit proposal back into conflict.
 await store.markStateUpdateOperationConflict(pending,f.conflict);
 expect((await store.listPendingStateUpdateOperations(scope.ownerKey))[0].payload).toEqual(next.payload);
});
it("S07 legacy recovery uses exact own central provenance and refuses a changed body",async()=>{
 await fileDatabase();await cacheAttendanceDefinition();const own=await store.saveStateUpdateLocally(inputFor());const op=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 const proof={version:1 as const,semantics:"FACT" as const,kind:"CREATE" as const,outcome:"CONFLICT" as const,clientRequestId:own.clientRequestId!,policyKey:"sealed-policy"};
 const original={clientRequestId:own.clientRequestId,subjectRecordId:subject.id,dateValue:scope.date,states:{status:"absent"},extraValues:{},overwrite:false};
 const result={result:"CONFLICT" as const,subjectRecordId:subject.id,conflictReason:"INDEPENDENT_OPERATION" as const,operationReceipt:proof,existing:{recordId:event.recordId,updatedAt:event.updatedAt,stateValues:[{fieldId:"status",optionId:"absent",label:null}]},requested:{stateValues:[]},differences:[]};
 const item={clientRequestId:own.clientRequestId!,intent:{version:1 as const,operatorUserId:"synthetic-operator",clientRequestId:own.clientRequestId!,policyKey:proof.policyKey,receivedAt:event.updatedAt,original},result,resolution:null};
 await store.restoreIndependentOperations!({...attendanceScope,items:[{...item,intent:{...item.intent,original:{...original,extraValues:{changed:"not the original"}}}}]});
 expect((await harness.db.getFirstAsync("SELECT operation FROM pending_operations WHERE id=?",op.id)).operation).toBe("STATE_UPDATE");
 await store.restoreIndependentOperations!({...attendanceScope,items:[item]});
 const restored=(await store.listStateUpdateConflicts(attendanceScope))[0];expect(restored.clientRequestId).toBe(own.clientRequestId);expect(restored.independentOperation?.kind).toBe("CREATE");
 expect((await harness.db.getFirstAsync("SELECT operation FROM pending_operations WHERE id=?",op.id)).operation).toBe("STATE_UPDATE_INDEPENDENT");
 const archive=await harness.db.getFirstAsync("SELECT value FROM app_metadata WHERE key LIKE 'state_update_independent_legacy:%'");expect(JSON.parse(archive.value).original).toEqual(op.payload);
 expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toHaveLength(0);
});
it("S07 editing an unsent FACT preserves its intention and never creates a second physical intent",async()=>{
 await fileDatabase();await cacheAttendanceDefinition();const prepared=(await store.getAppViewDefinition(scope.ownerKey,scope.contractId,attendanceScope.appViewId))!;
 await store.upsertAppViewDefinition({...prepared,definition:{...prepared.definition,appView:{...prepared.definition.appView!,config:{...prepared.definition.appView!.config,operationIntegrity:{version:1,semantics:"FACT",allowAdditionalResolution:true}}}}} as Parameters<typeof store.upsertAppViewDefinition>[0]);
 const first=await store.saveStateUpdateLocally(inputFor());const [original]=await store.listPendingStateUpdateOperations(scope.ownerKey);
 const edited=await store.saveStateUpdateLocally({...inputFor(),targetLocalRecordId:first.localRecordId,editLocalIntent:true,overwrite:true,extraValues:{note:"Explicit local edit"},expectedUpdatedAt:null});
 expect(edited.localRecordId).toBe(first.localRecordId);expect(edited.clientRequestId).toBe(first.clientRequestId);expect(edited.independentOperation?.kind).toBe("CREATE");
 const [pending]=await store.listPendingStateUpdateOperations(scope.ownerKey);expect(pending.clientRequestId).toBe(original.clientRequestId);expect(pending.payload).toMatchObject({extraValues:{note:"Explicit local edit"},overwrite:false,independentOperation:{kind:"CREATE"},eventOccurredAt:(original.payload as {eventOccurredAt?:string}).eventOccurredAt});
 expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toHaveLength(1);
 await store.markStateUpdateOperationSyncing(pending.id,pending.clientRequestId);const frozen=await harness.db.getFirstAsync("SELECT payload_json FROM pending_operations WHERE id=?",pending.id);
 await expect(store.saveStateUpdateLocally({...inputFor(),targetLocalRecordId:first.localRecordId,editLocalIntent:true,extraValues:{note:"Too late"},expectedUpdatedAt:null})).rejects.toThrow();
 expect((await harness.db.getFirstAsync("SELECT payload_json FROM pending_operations WHERE id=?",pending.id)).payload_json).toBe(frozen.payload_json);
 expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toHaveLength(1);
});
it("S07 an explicit FACT marker is durable even before its cached definition exists",async()=>{
 await fileDatabase();const own=await store.saveStateUpdateLocally({...inputFor(),independentOperation:{version:1,kind:"CREATE",policyKey:"explicit-prepared-policy"}});
 expect(own.independentOperation?.kind).toBe("CREATE");expect(await store.hasIndependentPolicyFence!({...attendanceScope})).toBe(true);
 const before=await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",own.localRecordId);
 expect(JSON.parse(JSON.parse(before.values_json).snapshotConfiguration).slice(-2)).toEqual(["independent-operation-v1","explicit-prepared-policy"]);
 await snapshot(attendanceScope,"absent");
 expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toHaveLength(1);
 expect((await harness.db.getFirstAsync("SELECT values_json FROM entity_records WHERE local_id=?",own.localRecordId)).values_json).toBe(before.values_json);
 await reopenFile();expect(await store.hasIndependentPolicyFence!({...attendanceScope})).toBe(true);
 expect((await store.listPendingStateUpdateOperations(scope.ownerKey))[0].operation).toBe("STATE_UPDATE_INDEPENDENT");
});

it("S07 a contradictory decision from another device stays visible and cannot erase the local proposal",async()=>{
 const f=await independentFixture();await store.queueIndependentResolution!({...attendanceScope,localRecordId:f.own.localRecordId,subjectRecordId:subject.id,conflictIdentity:f.selected.conflictIdentity!,action:"DISCARD"});
 const receipt={version:1 as const,intentRequestId:f.own.clientRequestId!,action:"CONFIRM_ADDITIONAL" as const,appView:{id:attendanceScope.appViewId},resolverUserId:"synthetic-operator",resolvedAt:"2026-10-12T13:00:00Z",originalRecordId:event.recordId,result:{result:"CREATED" as const,subjectRecordId:subject.id,recordId:"own-exception",updatedAt:"2026-10-12T13:00:00Z",operationReceipt:{...f.proof,outcome:"ACCEPTED" as const}}};
 const item={clientRequestId:f.own.clientRequestId!,intent:{version:1 as const,operatorUserId:"synthetic-operator",clientRequestId:f.own.clientRequestId!,policyKey:f.marker.policyKey,receivedAt:event.updatedAt,original:coreOriginalFromPayload(f.operation.payload)},result:f.conflict,resolution:receipt};
 await store.restoreIndependentOperations!({...attendanceScope,items:[item]});await reopenFile();
 expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toHaveLength(1);const conflict=(await store.listStateUpdateConflicts(attendanceScope))[0];
 expect(conflict.independentResolution?.action).toBe("DISCARD");expect(conflict.independentResolutionDisagreement?.action).toBe("CONFIRM_ADDITIONAL");
 expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:f.own.localRecordId,clientRequestId:f.own.clientRequestId!})).toBe("conflict");
 await store.queueIndependentResolution!({...attendanceScope,localRecordId:f.own.localRecordId,subjectRecordId:subject.id,conflictIdentity:conflict.conflictIdentity!,action:"CONFIRM_ADDITIONAL"});
 const op=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];await store.completeIndependentResolution!(op,receipt);
 expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toHaveLength(0);expect(await harness.db.getAllAsync("SELECT key FROM app_metadata WHERE key LIKE 'state_update_resolution_attempt:%'")).toHaveLength(1);
});
it("S07 a recovery read without mutations does not invalidate the active capture view",async()=>{
 const {own}=await independentFixture();const before=await harness.db.getAllAsync("SELECT * FROM pending_operations");const events:unknown[]=[];const unsubscribe=subscribeLocalDatabaseCacheChanges(()=>{events.push(true);});
 try{await store.restoreIndependentOperations!({...attendanceScope,items:[]});expect(events).toEqual([]);expect(await harness.db.getAllAsync("SELECT * FROM pending_operations")).toEqual(before);expect((await store.listStateUpdateConflicts(attendanceScope))[0].localRecordId).toBe(own.localRecordId);}finally{unsubscribe();}
});
it("S07 accepted central history without a local pending command leaves its receipt and view unchanged",async()=>{
 await fileDatabase();await cacheAttendanceDefinition();await seedSubject();const prepared=(await store.getAppViewDefinition(scope.ownerKey,scope.contractId,attendanceScope.appViewId))!;await store.upsertAppViewDefinition({...prepared,definition:{...prepared.definition,appView:{...prepared.definition.appView!,config:{...prepared.definition.appView!.config,operationIntegrity:{version:1,semantics:"FACT",allowAdditionalResolution:true}}}}} as Parameters<typeof store.upsertAppViewDefinition>[0]);
 const own=await store.saveStateUpdateLocally(inputFor()),op=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0],payload=op.payload as import("./state-update-offline").OfflineStateUpdatePayload;const marker=payload.independentOperation!;
 const accepted={result:"CREATED" as const,recordId:"owned-accepted-history",updatedAt:event.updatedAt,subjectRecordId:subject.id,operationReceipt:{version:1 as const,semantics:"FACT" as const,kind:"CREATE" as const,outcome:"ACCEPTED" as const,clientRequestId:own.clientRequestId!,policyKey:marker.policyKey}};await store.completeStateUpdateOperation(op,accepted);const before=await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",own.localRecordId);const events:unknown[]=[];const unsubscribe=subscribeLocalDatabaseCacheChanges(()=>{events.push(true);});
 try{await store.restoreIndependentOperations!({...attendanceScope,items:[{clientRequestId:own.clientRequestId!,intent:{version:1,operatorUserId:"operator",clientRequestId:own.clientRequestId!,policyKey:marker.policyKey,receivedAt:event.updatedAt,original:coreOriginalFromPayload(payload)},result:accepted,resolution:null}]});expect(events).toEqual([]);expect(await harness.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",own.localRecordId)).toEqual(before);expect(await harness.db.getAllAsync("SELECT id FROM pending_operations")).toEqual([]);}finally{unsubscribe();}
});

const rejectionDetails = { entityTypeId:scope.targetEntityTypeId, fields:[{fieldId:"status",source:"state",messages:["Este campo es obligatorio."]}] };
async function rejectedCreate() {
  await fileDatabase();await cacheAttendanceDefinition();
  const own=await store.saveStateUpdateLocally({...inputFor(),independentOperation:{version:1,kind:"CREATE",policyKey:"test-policy"}});
  const [operation]=await store.listPendingStateUpdateOperations(scope.ownerKey);
  await store.markStateUpdateOperationSyncing(operation.id,operation.clientRequestId);
  await store.failStateUpdateOperation(operation,"INVALID_FIELD_VALUE","Completa el campo.",rejectionDetails,400);
  return {own,operation};
}
it("validation correction preserves rejection, atomically creates one successor, survives reopen and rejects stale delivery",async()=>{
  const {own,operation}=await rejectedCreate();await reopenFile();
  const candidate=await store.getRejectedStateUpdateCandidate!({...attendanceScope,subjectRecordId:subject.id,localRecordId:own.localRecordId});
  expect(candidate?.record.clientRequestId).toBe(operation.clientRequestId);
  const other=await store.saveStateUpdateLocally({...inputFor(),subjectRecordId:"independent-other",independentOperation:{version:1,kind:"CREATE",policyKey:"test-policy"}});
  const input={...inputFor(),stateValues:[{fieldId:"status",optionId:"present"}],targetLocalRecordId:own.localRecordId,
    correctRejectedRequestId:operation.clientRequestId,expectedUpdatedAt:null,assertCorrectionActive:()=>true};
  const corrected=await store.saveStateUpdateLocally(input);
  expect(corrected.localRecordId).toBe(own.localRecordId);expect(corrected.clientRequestId).not.toBe(operation.clientRequestId);
  expect(corrected.independentOperation?.kind).toBe("CREATE");
  const traceRows=await harness.db.getAllAsync("SELECT value FROM app_metadata WHERE key LIKE '%state-update-validation-correction%'");
  expect(traceRows).toHaveLength(1);expect(JSON.parse(traceRows[0].value)).toMatchObject({originalOperation:{clientRequestId:operation.clientRequestId},successorClientRequestId:corrected.clientRequestId});
  expect(await store.markStateUpdateOperationSyncing(operation.id,operation.clientRequestId)).toBe(false);
  await expect(store.saveStateUpdateLocally(input)).rejects.toThrow();
  await reopenFile();const pending=await store.listPendingStateUpdateOperations(scope.ownerKey);
  expect(pending).toHaveLength(2);expect(pending.find(p=>p.localRecordId===own.localRecordId)).toMatchObject({clientRequestId:corrected.clientRequestId,attempts:0});
  expect(pending.find(p=>p.localRecordId===other.localRecordId)).toBeDefined();
  const next=pending.find(p=>p.localRecordId===own.localRecordId)!;
  expect((next.payload as {localDelivery:string}).localDelivery).toBe("never-dispatched");
  await store.completeStateUpdateOperation(next,{result:"CREATED",recordId:"corrected-remote",subjectRecordId:subject.id,updatedAt:event.updatedAt,
    operationReceipt:{version:1,semantics:"FACT",kind:"CREATE",outcome:"ACCEPTED",clientRequestId:next.clientRequestId,policyKey:"test-policy"}});
  await store.completeStateUpdateOperation(next,{result:"CREATED",recordId:"corrected-remote",subjectRecordId:subject.id,updatedAt:event.updatedAt,
    operationReceipt:{version:1,semantics:"FACT",kind:"CREATE",outcome:"ACCEPTED",clientRequestId:next.clientRequestId,policyKey:"test-policy"}});
  await reopenFile();
  expect(await store.getStateUpdateResolutionOutcome({...attendanceScope,localRecordId:own.localRecordId,clientRequestId:next.clientRequestId})).toBe("confirmed");
  expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toHaveLength(1);
  expect(await harness.db.getAllAsync("SELECT value FROM app_metadata WHERE key LIKE '%state-update-validation-correction%'")).toHaveLength(1);

});
it.each([["OpcoNetworkError",null],["INVALID_FIELD_VALUE",503],["AUTH_SESSION_CHANGED",400],["CONFLICT",409],["INVALID_FIELD_VALUE",400]] as const)("does not unlock missing/ambiguous rejection evidence: %s/%s",async(code,status)=>{
  await fileDatabase();const own=await store.saveStateUpdateLocally(inputFor());const [op]=await store.listPendingStateUpdateOperations(scope.ownerKey);
  await store.markStateUpdateOperationSyncing(op.id,op.clientRequestId);
  await store.failStateUpdateOperation(op,code,"Synthetic failure",undefined,status);
  const before=await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE id=?",op.id);
  await expect(store.saveStateUpdateLocally({...inputFor(),targetLocalRecordId:own.localRecordId,correctRejectedRequestId:op.clientRequestId,assertCorrectionActive:()=>true,expectedUpdatedAt:null})).rejects.toThrow();
  expect(await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE id=?",op.id)).toEqual(before);
});
it("correction rolls back both trace and successor when the session retires",async()=>{
  const {own,operation}=await rejectedCreate();let active=true;
  const run=harness.db.runAsync.getMockImplementation()!;
  harness.db.runAsync.mockImplementation((sql,...args)=>{if(sql.startsWith("DELETE FROM pending_operations"))active=false;return run(sql,...args);});
  await expect(store.saveStateUpdateLocally({...inputFor(),targetLocalRecordId:own.localRecordId,correctRejectedRequestId:operation.clientRequestId,expectedUpdatedAt:null,assertCorrectionActive:()=>active})).rejects.toThrow();
  harness.db.runAsync.mockImplementation(run);await reopenFile();
  expect(await store.getRejectedStateUpdateCandidate!({...attendanceScope,subjectRecordId:subject.id,localRecordId:own.localRecordId})).not.toBeNull();
  expect(await harness.db.getAllAsync("SELECT value FROM app_metadata WHERE key LIKE '%state-update-validation-correction%'")).toHaveLength(0);
});

it("a corrected successor with a lost HTTP response keeps its own frozen identity instead of permitting another correction",async()=>{
 const {own,operation}=await rejectedCreate();
 const corrected=await store.saveStateUpdateLocally({...inputFor(),targetLocalRecordId:own.localRecordId,correctRejectedRequestId:operation.clientRequestId,assertCorrectionActive:()=>true,expectedUpdatedAt:null});
 const [next]=await store.listPendingStateUpdateOperations(scope.ownerKey);await store.markStateUpdateOperationSyncing(next.id,next.clientRequestId);
 await store.failStateUpdateOperation(next,"OpcoNetworkError","Response lost",undefined,null);
 expect(await store.getRejectedStateUpdateCandidate!({...attendanceScope,subjectRecordId:subject.id,localRecordId:own.localRecordId})).toBeNull();
 await expect(store.saveStateUpdateLocally({...inputFor(),targetLocalRecordId:own.localRecordId,correctRejectedRequestId:corrected.clientRequestId,assertCorrectionActive:()=>true,expectedUpdatedAt:null})).rejects.toThrow();
 await reopenFile();expect((await harness.db.getFirstAsync("SELECT client_request_id FROM pending_operations WHERE id=?",next.id)).client_request_id).toBe(next.clientRequestId);
});
it("correction cannot change composite identity, logical day or ownership",async()=>{
 const {own,operation}=await rejectedCreate();
 const before=await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE id=?",operation.id);
 await expect(store.saveStateUpdateLocally({...inputFor(),targetLocalRecordId:own.localRecordId,correctRejectedRequestId:operation.clientRequestId,assertCorrectionActive:()=>true,expectedUpdatedAt:null,
   identity:{version:1,definitionId:"different",values:{slot:"B"}}})).rejects.toThrow();
 expect(await harness.db.getFirstAsync("SELECT * FROM pending_operations WHERE id=?",operation.id)).toEqual(before);
 expect(await store.getRejectedStateUpdateCandidate!({...attendanceScope,ownerKey:"other-owner",subjectRecordId:subject.id,localRecordId:own.localRecordId})).toBeNull();
});

it("bounds a person's day read in SQLite while preserving snapshot and pending overlays", async()=>{
 await fileDatabase(); await seedSubject(); await snapshot(attendanceScope);
 const template=(await harness.db.getAllAsync("SELECT key,value FROM app_metadata WHERE key LIKE 'state_update_v10_snapshot:%'"))[0];
 expect(template).toBeTruthy();
 for(let i=0;i<150;i++){
  const envelope=JSON.parse(template.value),key=JSON.parse(template.key.slice('state_update_v10_snapshot:'.length));
  const values=JSON.parse(envelope.row.values_json);
  values.subjectRecordId='other-'+i;values.date='2026-10-11';values.__opcoStateUpdateRemote={format:1,recordId:'history-'+i};
  envelope.row={...envelope.row,local_id:'history-local-'+i,server_id:'history-'+i,values_json:JSON.stringify(values)};
  key[5]='history-'+i;
  await harness.db.runAsync('INSERT INTO app_metadata(key,value) VALUES (?,?)','state_update_v10_snapshot:'+JSON.stringify(key),JSON.stringify(envelope));
 }
 const read=vi.spyOn(harness.db,'getAllAsync');
 const selected=await store.getAttendanceDailyRecords({...attendanceScope,subjectRecordId:subject.id});
 expect(selected).toHaveLength(1);
 const results=await Promise.all(read.mock.results.filter(r=>r.type==='return').map(r=>r.value));
 expect(Math.max(0,...results.filter(Array.isArray).map(rows=>rows.length))).toBeLessThanOrEqual(2);
 read.mockRestore();
});

it('does not resurrect a stale person projection when a newer receipt moved the record to another person',async()=>{
 await fileDatabase();await seedSubject();await snapshot(attendanceScope);
 const template=(await harness.db.getAllAsync("SELECT value FROM app_metadata WHERE key LIKE 'state_update_v10_snapshot:%'"))[0];
 const row=JSON.parse(template.value).row,values=JSON.parse(row.values_json);
 values.subjectRecordId='other-person';values.subjectDisplayName='Other synthetic person';
 await harness.db.runAsync(`INSERT INTO entity_records(local_id,server_id,owner_key,contract_id,entity_type_id,display_name,values_json,remote_updated_at,cached_at,sync_status) VALUES (?,?,?,?,?,?,?,?,?,'synced')`,
  'newer-receipt',event.recordId,scope.ownerKey,scope.contractId,scope.targetEntityTypeId,'Other synthetic person',JSON.stringify(values),'2026-12-28T23:00:00Z','2026-12-28T23:00:00Z');
 expect(await store.getAttendanceDailyRecords({...attendanceScope,subjectRecordId:subject.id})).toEqual([]);
});

it('an older full response cannot hide a receipt committed while its GET was in flight',async()=>{
 const {beginStateUpdateRead}=await import('./state-update-read-fence');
 await fileDatabase();await seedSubject();
 const saved=await store.saveStateUpdateLocally({...inputFor(),...attendanceScope,historyMode:'append'});
 const op=(await store.listPendingStateUpdateOperations(scope.ownerKey))[0];
 const fence=beginStateUpdateRead(scope.contractId,attendanceScope.appViewId);
 await store.completeStateUpdateOperation(op,{result:'CREATED',recordId:event.recordId,subjectRecordId:subject.id,updatedAt:event.updatedAt});
 expect(fence.isCurrent()).toBe(false);
 const before=await harness.db.getAllAsync('SELECT * FROM entity_records ORDER BY local_id');
 const stale=await store.upsertStateUpdateSnapshot({...attendanceScope,historyMode:'append',complete:true,expectedRemoteEventCount:0,items:[],latest:[],readFence:fence} as Parameters<typeof store.upsertStateUpdateSnapshot>[0]);
 expect(stale).toMatchObject({contentVerified:false,staleSyncedRemoved:0});
 expect(await harness.db.getAllAsync('SELECT * FROM entity_records ORDER BY local_id')).toEqual(before);
 expect((await store.getAttendanceDailyRecords({...attendanceScope,historyMode:'append',subjectRecordId:subject.id})).some(r=>r.clientRequestId===saved.clientRequestId)).toBe(true);
 const fresh=beginStateUpdateRead(scope.contractId,attendanceScope.appViewId);
 expect((await store.upsertStateUpdateSnapshot({...attendanceScope,historyMode:'append',complete:true,expectedRemoteEventCount:0,items:[],latest:[],readFence:fresh} as Parameters<typeof store.upsertStateUpdateSnapshot>[0])).contentVerified).toBe(true);
 expect(await store.getAttendanceDailyRecords({...attendanceScope,historyMode:'append',subjectRecordId:subject.id})).toEqual([]);
});

it("reads the selected subject as one atomic SQLite job without changing the returned intent",async()=>{
 const own=await store.saveStateUpdateLocally(inputFor());
 const transactions=vi.spyOn(harness.db,"withTransactionAsync");
 const rows=await store.getAttendanceDailyRecords({...attendanceScope,subjectRecordId:subject.id});
 expect(rows).toHaveLength(1);expect(rows[0].localRecordId).toBe(own.localRecordId);
 expect(transactions).toHaveBeenCalledTimes(1);
 expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toHaveLength(1);
});

it("reuses only transaction-local snapshot proofs above200 events without redundant remote-marker writes",async()=>{
 const many=Array.from({length:455},(_,i)=>({...event,recordId:`bulk-${i}`,subject:{id:`bulk-subject-${i}`,displayName:`Synthetic${i}`}}));
 const input={...attendanceScope,historyMode:"append" as const,items:many.map(current=>({subject:current.subject,current})),latest:many,complete:true};
 await store.upsertStateUpdateSnapshot(input);
 harness.db.runAsync.mockClear();
 await store.upsertStateUpdateSnapshot(input);
 const writes=harness.db.runAsync.mock.calls.filter(([sql,key])=>sql.includes("DO NOTHING")&&String(key).startsWith("state_update_v10_remote:"));
 expect(writes).toHaveLength(0);
 expect((await store.listStateUpdateLatest({...attendanceScope,historyMode:"append",pageSize:1000})).items).toHaveLength(455);
 expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toHaveLength(0);
});

it("does not repeatedly decode the entire historical projection set for every snapshot event",async()=>{
 const many=Array.from({length:455},(_,i)=>({...event,recordId:`history-${i}`,subject:{id:`history-subject-${i}`,displayName:`Synthetic${i}`}}));
 const input={...attendanceScope,historyMode:"append" as const,items:many.map(current=>({subject:current.subject,current})),latest:many,complete:true};
 await store.upsertStateUpdateSnapshot(input);
 const original=JSON.parse;let decodes=0;
 const parse=vi.spyOn(JSON,"parse").mockImplementation((text,...rest)=>{if(typeof text==="string"&&text.includes('"subjectRecordId":"history-subject-'))decodes++;return original(text,...rest);});
 try { await store.upsertStateUpdateSnapshot(input); } finally { parse.mockRestore(); }
 expect(decodes).toBeLessThan(455*20);
 expect((await store.listStateUpdateLatest({...attendanceScope,historyMode:"append",pageSize:1000})).items).toHaveLength(455);
});

it("release audit: selected-subject reads preserve the latest synced physical alias selected by the full reader",async()=>{
 const values={appViewId:attendanceScope.appViewId,date:scope.date,subjectRecordId:subject.id,subjectDisplayName:subject.displayName,
  stateValues:[{fieldId:"status",optionId:"present"}],extraValues:{},__opcoStateUpdateRemote:{format:1,recordId:event.recordId}};
 const insert=(id:string,serverId:string|null,v:unknown,updated:string,cached:string)=>harness.db.runAsync(
  "INSERT INTO entity_records(local_id,server_id,owner_key,contract_id,entity_type_id,display_name,values_json,remote_updated_at,cached_at,sync_status) VALUES (?,?,?,?,?,?,?,?,?,'synced')",
  id,serverId,scope.ownerKey,scope.contractId,scope.targetEntityTypeId,subject.displayName,JSON.stringify(v),updated,cached);
 await insert("current-cache",event.recordId,values,"2026-10-12T14:00:00Z","2026-10-12T14:00:00Z");
 await insert("immutable-older-receipt",null,{...values,clientRequestId:"original-request",__opcoStateUpdateIntent:1,stateValues:[{fieldId:"status",optionId:"absent"}]},"2026-10-12T13:00:00Z","2026-10-12T13:00:00Z");
 const {stateUpdateRows}=await import("./state-update-v10-storage");
 const full=await stateUpdateRows(harness.db as never,attendanceScope);
 expect(full).toHaveLength(1);expect(full[0].remote_updated_at).toBe("2026-10-12T14:00:00Z");
 const selected=await stateUpdateRows(harness.db as never,attendanceScope,{subjectRecordId:subject.id});
 expect(selected).toEqual(full);
});

it.each([
  { reverse: false, receiptNewer: false },
  { reverse: true, receiptNewer: false },
  { reverse: false, receiptNewer: true },
  { reverse: true, receiptNewer: true },
])("A1 resolves physical aliases by remote version, independent of insertion: %j", async ({reverse,receiptNewer}) => {
 const {stateUpdateRows}=await import("./state-update-v10-storage");
 const base={appViewId:attendanceScope.appViewId,date:scope.date,subjectRecordId:subject.id,subjectDisplayName:subject.displayName,
  stateValues:[{fieldId:"status",optionId:"present"}],extraValues:{},__opcoStateUpdateRemote:{format:1,recordId:event.recordId}};
 const old="2026-10-12T13:00:00Z",recent="2026-10-12T14:00:00Z";
 const rows=[{id:"canonical",server:event.recordId,version:receiptNewer?old:recent,values:base},
  {id:"receipt",server:null,version:receiptNewer?recent:old,values:{...base,clientRequestId:"retained-key",__opcoStateUpdateIntent:1}}];
 if(reverse)rows.reverse();
 for(const row of rows)await harness.db.runAsync(
  "INSERT INTO entity_records(local_id,server_id,owner_key,contract_id,entity_type_id,display_name,values_json,remote_updated_at,cached_at,sync_status) VALUES (?,?,?,?,?,?,?,?,?,'synced')",
  row.id,row.server,scope.ownerKey,scope.contractId,scope.targetEntityTypeId,subject.displayName,JSON.stringify(row.values),row.version,"2026-10-12T15:00:00Z");
 const selected=await stateUpdateRows(harness.db as never,attendanceScope,{subjectRecordId:subject.id});
 expect(selected).toHaveLength(1);expect(selected[0].remote_updated_at).toBe(recent);
 expect(selected).toEqual(await stateUpdateRows(harness.db as never,attendanceScope));
 expect((await harness.db.getAllAsync("SELECT * FROM entity_records"))).toHaveLength(2);
 expect(JSON.parse((await harness.db.getFirstAsync("SELECT values_json FROM entity_records WHERE local_id='receipt'")).values_json).clientRequestId).toBe("retained-key");
});

it("C1 SQLite projection token is stable for reads and changes for every committed write",async()=>{
 const {getLocalDatabaseProjectionVersion}=await import("./local-db");
 const first=await getLocalDatabaseProjectionVersion();expect(first).toBeDefined();
 await store.listStateUpdateLatest(attendanceScope);expect(await getLocalDatabaseProjectionVersion()).toBe(first);
 await harness.db.runAsync("INSERT INTO app_metadata(key,value) VALUES ('projection-test','one')");
 const metadata=await getLocalDatabaseProjectionVersion();expect(metadata).not.toBe(first);
 await harness.db.runAsync("UPDATE app_metadata SET value='two' WHERE key='projection-test'");
 expect(await getLocalDatabaseProjectionVersion()).not.toBe(metadata);
});
