import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "../test/sqlite-script";
// @ts-expect-error Node types absent from Expo config.
import { spawn } from "node:child_process";
// @ts-expect-error Node types absent from Expo config.
import { mkdtempSync, rmSync } from "node:fs";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { getLocalDatabase, closeLocalDatabase, __resetLocalDatabaseForTests } from "./local-db";
import { localScopeKey, fingerprintDiagnosticValue } from "./local-scope-key";
import type { RecordsOpeningMeasurement } from "./records-opening-history";
import type { OfflinePreparationDiagnostics } from "./app-view-prewarm";
import type { StateUpdateSyncDiagnosticsTelemetry } from "./state-update-offline";
import { invalidateStateUpdateAuthorities, stateUpdateV10Scope } from "./state-update-v10-storage";
const sqlite = vi.hoisted(() => ({ openDatabaseAsync: vi.fn() }));
vi.mock("expo-sqlite", () => sqlite);
function sqliteFile(path: string) {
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
 except Exception as e: print(json.dumps({'error':str(e)}))
c.close()
`, path]);
  const queue: { resolve(value: unknown): void; reject(error: Error): void }[] = [];
  let buffer = "";
  worker.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const end = buffer.indexOf("\n");
      const reply = JSON.parse(buffer.slice(0, end)) as { result: unknown; error?: string };
      buffer = buffer.slice(end + 1);
      const task = queue.shift()!;
      if (reply.error) task.reject(new Error(reply.error));
      else task.resolve(reply.result);
    }
  });
  const exit = new Promise<void>((resolve, reject) => {
    worker.on("exit", (code: number) => code === 0 ? resolve() : reject(new Error(`sqlite test worker exit ${code}`)));
    worker.on("error", reject);
  });
  const query = (kind: string, sql: string, args: unknown[] = []) => new Promise<unknown>((resolve, reject) => {
    queue.push({ resolve, reject });
    worker.stdin.write(JSON.stringify({ kind, sql, args }) + "\n");
  });
  let closing = false;
  return {
    withTransactionAsync: async (task:()=>Promise<void>) => { await query("exec","BEGIN");try{await task();await query("exec","COMMIT");}catch(error){await query("exec","ROLLBACK");throw error;} },
    execAsync: (sql: string) => query("exec", sql),
    getAllAsync: (sql: string, ...args: unknown[]) => query("read", sql, args),
    getFirstAsync: async (sql: string, ...args: unknown[]) => (await query("read", sql, args) as Record<string, unknown>[])[0] ?? null,
    runAsync: (sql: string, ...args: unknown[]) => query("write", sql, args),
    closeAsync: () => {
      if (!closing) { closing = true; worker.stdin.end(); }
      return exit;
    },
  };
}

const A = "c13-org:c13000000000000008e133eca", B = "c13-org:c1300000000000000d99744ac";
const scope = { contractId: "c13-contract", entityTypeId: "c13-entity" };
const stamp = "2026-11-27T10:00:00.000Z";
const record = (marker: string) => ({ id: "same-id", displayName: marker, values: { marker }, createdAt: stamp, updatedAt: stamp });
let dir: string, db: ReturnType<typeof sqliteFile>, store: ReturnType<typeof getLocalDatabase>;
beforeEach(async () => { __resetLocalDatabaseForTests(); dir = mkdtempSync("/tmp/c13-unit-"); db = sqliteFile(dir + "/db.sqlite"); sqlite.openDatabaseAsync.mockResolvedValue(db); store = getLocalDatabase(); await store.getSelectedContractId(); });
afterEach(async () => { await closeLocalDatabase(); __resetLocalDatabaseForTests(); rmSync(dir, { recursive: true, force: true }); });
async function reopen() { await closeLocalDatabase(); __resetLocalDatabaseForTests(); db = sqliteFile(dir + "/db.sqlite"); sqlite.openDatabaseAsync.mockResolvedValue(db); store = getLocalDatabase(); await store.getSelectedContractId(); }
const exact = (ownerKey: string) => store.getCachedRecord({ ...scope, ownerKey, recordId: "same-id" });
const history = (id: string): RecordsOpeningMeasurement => ({ id, appViewId: "view", appViewTitle: id, coverage: "partial", errorCode: null, localReadMs: 1, preparationMs: 1, processedCount: 1, remoteRefreshMs: null, result: "completed", shownCount: 1, source: "local", startedAt: stamp, timeToFirstRowsMs: 1 });
const prep = (runId: string): OfflinePreparationDiagnostics => ({ appViews: { completed: 1, failed: 0, running: 0, total: 1 }, lastAppView: null, prewarmCompletedAt: stamp, prewarmDurationMs: 1, prewarmStartedAt: stamp, slow: false, slowestStages: [], status: "completed", runId });
const telemetry = (status: "online" | "offline"): StateUpdateSyncDiagnosticsTelemetry => ({ currentConnectivity: { status, updatedAt: stamp }, lastReconnect: { detected: false, detectedAt: null, previousConnectivityStatus: "offline", resultingConnectivityStatus: "online" }, lastStateUpdateActivity: null, lastStateUpdateSync: null, lastVisibleErrorEvent: null });

it("separates colliding owners on hydration, lookup and reopen", async () => {
 expect(fingerprintDiagnosticValue(A)).toBe(fingerprintDiagnosticValue(B));
 await store.upsertRemoteRecords({ ...scope, ownerKey: A, records: [record("A")] });
 await store.upsertRemoteRecords({ ...scope, ownerKey: B, records: [record("B")] });
 await reopen();
 expect((await exact(A))?.values.marker).toBe("A"); expect((await exact(B))?.values.marker).toBe("B");
 expect((await exact(A))?.localId).not.toBe((await exact(B))?.localId);
});

it("preserves a legacy physical ID, pending command and local values when the colliding owner hydrates", async () => {
 await store.upsertRemoteRecords({ ...scope, ownerKey: A, records: [record("A")] });
 await db.runAsync("UPDATE entity_records SET local_id=? WHERE owner_key=?", "legacy-hashed-id", A);
 await store.updateLocalRecord({ ...scope, ownerKey: A, recordId: "same-id", values: { marker: "A-UNSENT" } });
 const before = await db.getAllAsync("SELECT * FROM pending_operations");
 await store.upsertRemoteRecords({ ...scope, ownerKey: B, records: [record("B")] }); await reopen();
 expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual(before);
 expect((await exact(A))?.localId).toBe("legacy-hashed-id"); expect((await exact(A))?.values.marker).toBe("A-UNSENT"); expect((await exact(B))?.values.marker).toBe("B");
});

it("rejects a conflicting local ID owned by another scope without changing either rows or outbox", async () => {
 await store.upsertRemoteRecords({ ...scope, ownerKey: A, records: [record("A")] });
 await db.runAsync("UPDATE entity_records SET local_id=? WHERE owner_key=?", localScopeKey("remote-record", [B, scope.contractId, scope.entityTypeId, "same-id"]), A);
 const before = await db.getAllAsync("SELECT * FROM entity_records");
 await expect(store.upsertRemoteRecords({ ...scope, ownerKey: B, records: [record("B")] })).rejects.toThrow("LOCAL_RECORD_SCOPE_CONFLICT");
 expect(await db.getAllAsync("SELECT * FROM entity_records")).toEqual(before); expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual([]);
});

it("keeps selected contexts separate even for colliding owners and delimiter-rich scopes", async () => {
 await store.setAttendanceContextSelection(A, "contract:[]", "view", "field", "A"); await store.setAttendanceContextSelection(B, "contract:[]", "view", "field", "B");
 expect(await store.getAttendanceContextSelection(A, "contract:[]", "view", "field")).toBe("A"); expect(await store.getAttendanceContextSelection(B, "contract:[]", "view", "field")).toBe("B");
 await store.setAttendanceContextSelection(A, "a:b", "c", "d", "one"); await store.setAttendanceContextSelection(A, "a", "b:c", "d", "two");
 expect(await store.getAttendanceContextSelection(A, "a:b", "c", "d")).toBe("one");
});

it("isolates history and clearing from a colliding owner", async () => {
 await store.upsertRecordsOpeningMeasurement(A, scope.contractId, history("A")); await store.upsertRecordsOpeningMeasurement(B, scope.contractId, history("B"));
 expect((await store.getRecordsOpeningHistory(A, scope.contractId)).map(x => x.id)).toEqual(["A"]);
 await store.clearRecordsOpeningHistory(A); expect(await store.getRecordsOpeningHistory(A, scope.contractId)).toEqual([]); expect((await store.getRecordsOpeningHistory(B, scope.contractId)).map(x => x.id)).toEqual(["B"]);
});

it("clearing A while B's history read is retained cannot retire B's write", async () => {
 let entered!: () => void, release!: () => void;
 const seen = new Promise<void>(resolve => { entered = resolve; });
 const hold = new Promise<void>(resolve => { release = resolve; });
 const original = db.getFirstAsync; let once = true;
 db.getFirstAsync = async (sql: string, ...args: unknown[]) => {
  if (once && sql.includes("FROM app_metadata")) { once = false; entered(); await hold; }
  return original(sql, ...args);
 };
 const writingB = store.upsertRecordsOpeningMeasurement(B, scope.contractId, history("B-LATE"));
 await seen; const clearingA = store.clearRecordsOpeningHistory(A); release();
 await Promise.all([writingB, clearingA]);
 expect((await store.getRecordsOpeningHistory(B, scope.contractId)).map(x => x.id)).toEqual(["B-LATE"]);
});

it("isolates persisted preparation and sync diagnostics", async () => {
 await store.setOfflinePreparationDiagnostics(A, prep("prewarm-1795800000000-1")); await store.setOfflinePreparationDiagnostics(B, prep("prewarm-1795800000000-2"));
 await store.setStateUpdateSyncDiagnosticsTelemetry(A, telemetry("offline")); await store.setStateUpdateSyncDiagnosticsTelemetry(B, telemetry("online"));
 expect((await store.getOfflinePreparationDiagnostics(A))?.runId).toBe("prewarm-1795800000000-1");
 expect((await store.getStateUpdateSyncDiagnosticsTelemetry(A))?.currentConnectivity.status).toBe("offline"); expect((await store.getStateUpdateSyncDiagnosticsTelemetry(B))?.currentConnectivity.status).toBe("online");
});

it("does not import or delete ambiguous legacy metadata; exact previous context remains readable", async () => {
 const old = [
  ["attendance_context_selection:" + fingerprintDiagnosticValue(A) + ":c:v:f", "AMBIGUOUS"],
  ["records_opening_history:" + fingerprintDiagnosticValue(A) + ":" + fingerprintDiagnosticValue("c"), JSON.stringify([history("AMBIGUOUS")])],
  ["offline_preparation_diagnostics:" + fingerprintDiagnosticValue(A), JSON.stringify(prep("prewarm-1795800000000-3"))],
  ["selected_contract_id:" + A, "verified-contract"],
 ];
 for (const [key, value] of old) await db.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?)", key, value);
 const before = await db.getAllAsync("SELECT key,value FROM app_metadata ORDER BY key");
 expect(await store.getAttendanceContextSelection(A, "c", "v", "f")).toBeNull(); expect(await store.getRecordsOpeningHistory(A, "c")).toEqual([]); expect(await store.getOfflinePreparationDiagnostics(A)).toBeNull(); expect(await store.getSelectedContractId(A)).toBe("verified-contract");
 expect(await db.getAllAsync("SELECT key,value FROM app_metadata ORDER BY key")).toEqual(before);
});

it("keeps hydration and current coverage independent of colliding owners", async () => {
 const day = { ownerKey: A, contractId: "c", appViewId: "v", targetEntityTypeId: "events", sourceEntityTypeId: "people", date: "2026-11-27", dateFieldId: "date", uniqueness: "subject" as const, historyMode: "append" as const };
 await store.markAttendanceDaySnapshotHydrated(day);
 expect(await store.getAttendanceDaySnapshotHydration({ ...day, ownerKey: B })).toBeNull();
 await store.setStateUpdateCurrentCoverage({ ...day, coverage: { status: "complete", sourceComplete: true, totalSubjects: 0, subjects: {}, requestCount: 0, durationMs: 0, refreshedAt: stamp } });
 expect(await store.getStateUpdateCurrentCoverage({ ...day, ownerKey: B })).toBeNull();
 expect((await store.getStateUpdateCurrentCoverage(day))?.status).toBe("complete");
});

it("invalidates only the exact owner's current coverage while retaining legacy ambiguity", async () => {
 const day = { ownerKey: A, contractId: "c", appViewId: "v", targetEntityTypeId: "events", sourceEntityTypeId: "people", date: "2026-11-27", dateFieldId: "date", uniqueness: "subject" as const, historyMode: "append" as const };
 const coverage = { status: "partial" as const, sourceComplete: false, totalSubjects: 1, subjects: { person: { status: "verified" as const, remoteRecordId: null } }, requestCount: 1, durationMs: 0, refreshedAt: stamp };
 await store.setStateUpdateCurrentCoverage({ ...day, coverage }); await store.setStateUpdateCurrentCoverage({ ...day, ownerKey: B, coverage });
 await invalidateStateUpdateAuthorities(db as unknown as import("expo-sqlite").SQLiteDatabase, await stateUpdateV10Scope(db as unknown as import("expo-sqlite").SQLiteDatabase, day), "person");
 expect((await store.getStateUpdateCurrentCoverage(day))?.subjects.person.status).toBe("failed"); expect((await store.getStateUpdateCurrentCoverage({ ...day, ownerKey: B }))?.subjects.person.status).toBe("verified");
});

const workflow = (ownerKey: string, subjectRecordId: string) => ({ ownerKey, subjectRecordId,
 contractId: "c", targetEntityTypeId: "events", appViewId: "v", date: "2026-11-27", subjectDisplayName: subjectRecordId,
 historyMode: "append" as const, uniqueness: "subject-date" as const, repetitionPolicy: "MULTIPLE" as const,
 stateFields: [{ fieldId: "state", label: "State", required: true, options: [{ optionId: "a", label: "A" }] }],
 stateValues: [{ fieldId: "state", optionId: "a" }], eventOccurredAt: stamp,
});

it("an explicit workflow target from another owner cannot change the row or add an outbox intention", async () => {
 const saved = await store.saveStateUpdateLocally(workflow(A, "person"));
 const before = await db.getAllAsync("SELECT * FROM pending_operations"), rows = await db.getAllAsync("SELECT * FROM entity_records");
 await expect(store.saveStateUpdateLocally({ ...workflow(B, "person"), targetLocalRecordId: saved.localRecordId })).rejects.toThrow("No se modificó otro registro");
 expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual(before); expect(await db.getAllAsync("SELECT * FROM entity_records")).toEqual(rows);
});

it("a manual retry selects one exact operation even when their old retry fingerprints collide", async () => {
 const one = await store.saveStateUpdateLocally(workflow(A, "one")), two = await store.saveStateUpdateLocally(workflow(A, "two"));
 const ids = ["c13-op-d53c2c2c0426", "c13-op-5b7b55c68b99"];
 expect(fingerprintDiagnosticValue("retry:" + ids[0])).toBe(fingerprintDiagnosticValue("retry:" + ids[1]));
 for (const [i, saved] of [one, two].entries()) {
  await db.runAsync("UPDATE pending_operations SET id=? WHERE local_record_id=?", ids[i], saved.localRecordId);
  await db.runAsync("UPDATE entity_records SET sync_status='failed' WHERE local_id=?", saved.localRecordId);
 }
 const before = await db.getAllAsync("SELECT id,client_request_id,payload_json FROM pending_operations ORDER BY id");
 const diagnostics = await store.getStateUpdateOutboxDiagnostics(A), token = diagnostics.operations.find(o => o.manualRetryToken)?.manualRetryToken;
 expect(token).toBeTruthy();
 expect(await store.retryFailedStateUpdateOperations({ ownerKey: A, manualRetryToken: token })).toBe(1);
 expect(await db.getAllAsync("SELECT id,client_request_id,payload_json FROM pending_operations ORDER BY id")).toEqual(before);
 expect((await db.getAllAsync("SELECT local_id FROM entity_records WHERE sync_status='failed'") as {local_id: string}[]).length).toBe(1);
});

it("keeps the full-scope retry handle private in serialized diagnostics without losing the action", async () => {
 const saved = await store.saveStateUpdateLocally(workflow(A, "person"));
 const privateId = localScopeKey("private-operation", [A, "PRIVATE_OWNER", saved.localRecordId]);
 await db.runAsync("UPDATE pending_operations SET id=? WHERE local_record_id=?", privateId, saved.localRecordId);
 await db.runAsync("UPDATE entity_records SET sync_status='failed' WHERE local_id=?", saved.localRecordId);
 const diagnostics = await store.getStateUpdateOutboxDiagnostics(A), operation = diagnostics.operations[0];
 expect(operation.manualRetryToken).toBe(localScopeKey("state-update-retry", [privateId]));
 expect(JSON.stringify(diagnostics)).not.toContain("PRIVATE_OWNER"); expect(JSON.stringify(diagnostics)).not.toContain(A);
 expect(Object.keys(operation)).not.toContain("manualRetryToken");
});
