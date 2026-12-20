// The production store/engine run against a real SQLite file; API/auth are doubles.
// @ts-expect-error Node types are intentionally absent from the Expo tsconfig.
import { spawn } from "node:child_process";
// @ts-expect-error Node types are intentionally absent from the Expo tsconfig.
import { mkdtempSync, rmSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "../test/sqlite-script";
import { __resetLocalDatabaseForTests, closeLocalDatabase, getLocalDatabase } from "../lib/local-db";
import { EntityRecord, OpcoApiError, OpcoNetworkError, type UpdateEntityRecordInput } from "../lib/opco-api";
import { syncPendingRecordsOnce } from "./records-sync";
import { operationForCreateCommand } from "../lib/record-create-command";

const sqlite = vi.hoisted(() => ({ openDatabaseAsync: vi.fn() }));
vi.mock("expo-sqlite", () => sqlite);
function fileDatabase(path: string) {
  const worker = spawn("python3", ["-u", "-c", `
import sqlite3,json,sys
c=sqlite3.connect(sys.argv[1],isolation_level=None)
c.row_factory=sqlite3.Row
${PYTHON_SQLITE_SCRIPT_EXECUTOR}
for line in sys.stdin:
 try:
  q=json.loads(line);sql=q['sql'];args=q.get('args',[])
  if q['kind']=='exec':
   if sql.strip() in ('BEGIN','COMMIT','ROLLBACK'):c.execute(sql)
   else:exec_sqlite_script(sql)
   result=None
  else:
   cur=c.execute(sql,args)
   result=[dict(r) for r in cur.fetchall()] if q['kind']=='read' else {'changes':cur.rowcount}
  print(json.dumps({'result':result}))
 except Exception as e:print(json.dumps({'error':str(e)}))
c.close()
`, path]);
  const queue: { resolve(value: unknown): void; reject(error: Error): void }[] = [];
  let buffer = "", closing = false, failure: Error | undefined;
  worker.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const end = buffer.indexOf("\n"), reply = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
      const task = queue.shift();
      if (!task) { failure ??= new Error("Unexpected SQLite fixture response"); continue; }
      if (reply.error) task.reject(new Error(reply.error)); else task.resolve(reply.result);
    }
  });
  worker.on("error", (error: Error) => { failure ??= error; });
  const stopped = new Promise<void>(resolve => worker.once("close", (code: number | null) => {
    closing = true;
    if (code !== 0 || queue.length) failure ??= new Error("SQLite worker closed with unfinished work");
    for (const task of queue.splice(0)) task.reject(failure!);
    resolve();
  }));
  const query = (kind: string, sql: string, args: unknown[] = []) => new Promise<unknown>((resolve, reject) => {
    if (closing) { reject(failure ?? new Error("SQLite fixture is closing")); return; }
    queue.push({ resolve, reject }); worker.stdin.write(JSON.stringify({ kind, sql, args }) + "\n");
  });
  const control = { afterWrite: async (_sql: string) => {}, afterRead: async (_sql: string) => {}, afterCommit: async () => {} };
  return {
    control,
    execAsync: (sql: string) => query("exec", sql),
    getAllAsync: async <T>(sql: string, ...args: unknown[]) => await query("read", sql, args) as T[],
    getFirstAsync: async <T>(sql: string, ...args: unknown[]) => {
      const result = (await query("read", sql, args) as T[])[0] ?? null;
      await control.afterRead(sql);
      return result;
    },
    runAsync: async (sql: string, ...args: unknown[]) => { const result = await query("write", sql, args); await control.afterWrite(sql); return result; },
    withTransactionAsync: async (task: () => Promise<void>) => {
      await query("exec", "BEGIN");
      try { await task(); await query("exec", "COMMIT"); await control.afterCommit(); }
      catch (error) { await query("exec", "ROLLBACK"); throw error; }
    },
    closeAsync: async () => { if (!closing) { closing = true; worker.stdin.end(); } await stopped; if (failure) throw failure; },
  };
}

type WireCommand = { clientRequestId: string; values: Record<string, unknown>; expectedUpdatedAt?: string };
type OperationRow = { id: string; client_request_id: string; operation: string; payload_json: string; attempts: number; last_error_code: string | null; local_record_id: string };
const scope = { ownerKey: "synthetic:create-owner", contractId: "synthetic-contract", entityTypeId: "synthetic-entity" };
let directory: string, db: ReturnType<typeof fileDatabase>, store: ReturnType<typeof getLocalDatabase>;
async function open() {
  __resetLocalDatabaseForTests(); db = fileDatabase(directory + "/db.sqlite"); sqlite.openDatabaseAsync.mockResolvedValue(db);
  store = getLocalDatabase(); await store.getSelectedContractId();
}
async function reopen() { await closeLocalDatabase(); await open(); }
beforeEach(async () => { directory = mkdtempSync("/tmp/opco-create-recovery-"); await open(); });
afterEach(async () => { await closeLocalDatabase(); __resetLocalDatabaseForTests(); rmSync(directory, { recursive: true, force: true }); });
async function seed() { return store.createLocalRecord({ ...scope, localId: "local-create", clientRequestId: "original-create-key", values: { value: "A" } }); }
async function edit(value: string) { return store.updateLocalRecord({ ...scope, recordId: "local-create", values: { value } }); }
async function state() { return { operations: await db.getAllAsync<OperationRow>("SELECT * FROM pending_operations ORDER BY id"), record: await store.getCachedRecord({ ...scope, recordId: "local-create" }) }; }
function backend(loseFirstResponse = true) {
  const ledger = new Map<string, string>();
  let remote: EntityRecord = { id: "remote-create", displayName: "A", updatedAt: "2026-12-06T10:00:00.000Z", values: { value: "A" } };
  const api = {
    createEntityRecord: vi.fn(async (_token: string, _contract: string, _entity: string, body: WireCommand) => {
      const previous = ledger.get(body.clientRequestId), wire = JSON.stringify(body);
      if (previous && previous !== wire) throw new OpcoApiError("Changed create body", "IDEMPOTENCY_CONFLICT", 409);
      if (!previous) { ledger.set(body.clientRequestId, wire); remote = { ...remote, values: body.values as EntityRecord["values"] }; }
      if (loseFirstResponse) { loseFirstResponse = false; throw new OpcoNetworkError(); }
      return { record: remote };
    }),
    getEntityRecord: vi.fn(async () => ({ record: remote })),
    updateEntityRecord: vi.fn(async (_token: string, _contract: string, _entity: string, id: string, body: UpdateEntityRecordInput) => {
      expect(id).toBe(remote.id); expect(body.expectedUpdatedAt).toBe(remote.updatedAt);
      remote = { ...remote, updatedAt: "2026-12-06T10:01:00.000Z", values: body.values as EntityRecord["values"] }; return { record: remote };
    }),
  };
  return { api, ledger, remote: () => remote, setRemote: (record: EntityRecord) => { remote = record; } };
}
const sync = (api: ReturnType<typeof backend>["api"]) => syncPendingRecordsOnce({ api, ownerKey: scope.ownerKey, store, token: "synthetic-token" });
function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { promise, resolve }; }

describe("multiple operations linked to one local row", () => {
  it.each([0, 1])("the real schema admits CREATE plus UPDATE with foreign_keys=%s", async foreignKeys => {
    await db.execAsync(`PRAGMA foreign_keys=${foreignKeys}`);
    await seed();
    await db.runAsync(`INSERT INTO pending_operations
      (id,client_request_id,operation,owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at)
      SELECT 'additional-update','additional-key','UPDATE',owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at
      FROM pending_operations WHERE operation='CREATE'`);
    expect((await state()).operations.map(operation => operation.operation).sort()).toEqual(["CREATE", "UPDATE"]);
    await expect(db.runAsync(`INSERT INTO pending_operations
      (id,client_request_id,operation,owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at)
      SELECT 'duplicate-create','duplicate-key',operation,owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at
      FROM pending_operations WHERE operation='CREATE'`)).rejects.toThrow("UNIQUE constraint failed");
    const before = await state(); await reopen();
    expect(await state()).toEqual(before);
  });

  it.each([["CREATE", 0], ["CREATE", 1], ["UPDATE", 0], ["UPDATE", 1]] as const)(
    "rejects discarding %s with another linked operation, foreign_keys=%s, without any mutation", async (kind, foreignKeys) => {
      await db.execAsync(`PRAGMA foreign_keys=${foreignKeys}`);
      await seed(); const server = backend(false);
      if (kind === "UPDATE") { await sync(server.api); await edit("B"); }
      if (kind === "CREATE") server.api.createEntityRecord.mockRejectedValueOnce(new OpcoApiError("Synthetic rejection", "FORBIDDEN", 403));
      else server.api.updateEntityRecord.mockRejectedValueOnce(new OpcoApiError("Synthetic rejection", "FORBIDDEN", 403));
      await sync(server.api);
      // A legacy/foreign-runtime combination is structurally valid even with FK enforcement.
      await db.runAsync(`INSERT INTO pending_operations
        (id,client_request_id,operation,owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at)
        SELECT 'additional-state','additional-key','STATE_UPDATE',owner_key,contract_id,entity_type_id,local_record_id,'{}',created_at,updated_at
        FROM pending_operations WHERE operation=?`, kind);
      const before = await state(); expect(before.operations).toHaveLength(2);
      await expect(store.discardFailedRecord({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" }))
        .rejects.toThrow("varias operaciones");
      expect(await state()).toEqual(before);
      expect(server.api.getEntityRecord).toHaveBeenCalledTimes(kind === "UPDATE" ? 2 : 0);
      await reopen(); expect(await state()).toEqual(before);
      expect(await db.getAllAsync("PRAGMA foreign_key_check")).toEqual([]);
    });

  it("revalidates all linked operations added after the initial CREATE discard selection", async () => {
    await seed(); const server = backend(false);
    server.api.createEntityRecord.mockRejectedValueOnce(new OpcoApiError("Synthetic rejection", "FORBIDDEN", 403));
    await sync(server.api);
    const initial = await state();
    let before: Awaited<ReturnType<typeof state>> | undefined;
    db.control.afterRead = async sql => {
      if (sql.includes("FROM pending_operations") && sql.includes("WHERE owner_key = ? AND local_record_id = ?")) {
        db.control.afterRead = async () => {};
        await db.runAsync(`INSERT INTO pending_operations
          (id,client_request_id,operation,owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at)
          SELECT 'additional-update','additional-key','UPDATE',owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at
          FROM pending_operations WHERE operation='CREATE'`);
        // This hook runs inside a coordinated read: use the raw fixture handle,
        // never enqueue a store read behind the very read this hook is holding.
        before = { ...initial, operations: await db.getAllAsync<OperationRow>("SELECT * FROM pending_operations ORDER BY id") };
      }
    };
    await expect(store.discardFailedRecord({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" }))
      .rejects.toThrow("varias operaciones");
    expect(before?.operations).toHaveLength(2); expect(await state()).toEqual(before);
    expect(server.api.getEntityRecord).not.toHaveBeenCalled();
  });
});

describe("remote conflict resolution with multiple linked operations", () => {
  async function conflict() {
    await seed(); const server = backend(false); await sync(server.api); await edit("B");
    server.setRemote({ ...server.remote(), updatedAt: "2026-12-06T10:02:00.000Z", values: { value: "remote-C" } });
    expect((await sync(server.api)).conflicts).toBe(1);
    return server;
  }
  async function addOperation() {
    await db.runAsync(`INSERT INTO pending_operations
      (id,client_request_id,operation,owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at)
      SELECT 'additional-state','additional-key','STATE_UPDATE',owner_key,contract_id,entity_type_id,local_record_id,'{}',created_at,updated_at
      FROM pending_operations WHERE operation='UPDATE'`);
  }

  it.each(["different", "missing", "empty", "null"] as const)("remote response identity rejects %s ID without changing or retrying the pending conflict", async mode => {
    const server = await conflict(); await reopen();
    const invalid: Partial<EntityRecord> = { ...server.remote(), values: { value: "must-not-be-copied" } };
    if (mode === "different") invalid.id = "another-remote-record";
    if (mode === "missing") delete invalid.id;
    if (mode === "empty") invalid.id = "";
    if (mode === "null") invalid.id = null as unknown as string;
    server.api.getEntityRecord.mockResolvedValueOnce({ record: invalid as EntityRecord });
    const before = await state(), rows = await db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id");
    const reads = server.api.getEntityRecord.mock.calls.length;
    const error = await store.resolveRecordConflictWithRemote({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" })
      .then(() => null, failure => failure);
    expect(error).toBeInstanceOf(Error); expect(error).not.toBeInstanceOf(OpcoApiError);
    expect(error.message).toContain("no corresponde"); expect(error).not.toHaveProperty("status");
    expect(await state()).toEqual(before); expect(await db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id")).toEqual(rows);
    expect(await store.countPendingOperations(scope.ownerKey)).toBe(0);
    expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toEqual([]);
    // Even an explicit engine evaluation cannot treat this retained conflict as eligible work.
    expect(await sync(server.api)).toEqual({ completed: 0, failed: 0, conflicts: 0, retriable: 0 });
    expect(server.api.getEntityRecord).toHaveBeenCalledTimes(reads + 1);
    expect(server.api.updateEntityRecord).not.toHaveBeenCalled();
    await reopen(); expect(await state()).toEqual(before);
    expect(await db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id")).toEqual(rows);
  });

  it("remote response identity preserves every linked operation when the response belongs to another record", async () => {
    const server = await conflict(); await addOperation(); await reopen();
    const before = await state(), rows = await db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id");
    server.api.getEntityRecord.mockResolvedValueOnce({ record: { ...server.remote(), id: "another-remote-record", values: { value: "must-not-be-copied" } } });
    const error = await store.resolveRecordConflictWithRemote({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" })
      .then(() => null, failure => failure);
    expect(error).toBeInstanceOf(Error); expect(error).not.toBeInstanceOf(OpcoApiError);
    expect(error.message).toContain("no corresponde"); expect(before.operations).toHaveLength(2);
    expect(await state()).toEqual(before); expect(await db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id")).toEqual(rows);
    expect(await store.countPendingOperations(scope.ownerKey)).toBe(0);
    expect(await store.listPendingStateUpdateOperations(scope.ownerKey)).toEqual([]);
    expect(await sync(server.api)).toEqual({ completed: 0, failed: 0, conflicts: 0, retriable: 0 });
    await reopen(); expect(await state()).toEqual(before);
  });

  it("remote response identity revalidates the local server ID inside the transaction after a correct GET", async () => {
    const server = await conflict(), requested = deferred<void>(), response = deferred<{ record: EntityRecord }>();
    server.api.getEntityRecord.mockImplementationOnce(() => { requested.resolve(); return response.promise; });
    const resolving = store.resolveRecordConflictWithRemote({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" })
      .then(() => "resolved", error => error.message as string);
    await requested.promise;
    await db.runAsync("UPDATE entity_records SET server_id=? WHERE local_id=?", "changed-local-server-id", "local-create");
    const before = await state(), rows = await db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id");
    response.resolve({ record: server.remote() });
    expect(await resolving).toContain("cambió"); expect(await state()).toEqual(before);
    expect(await db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id")).toEqual(rows);
  });

  it.each([0, 1])("preserves a reopened conflict and both operations when resolving remotely, foreign_keys=%s", async foreignKeys => {
    const server = await conflict(); await addOperation(); await reopen();
    await db.execAsync(`PRAGMA foreign_keys=${foreignKeys}`);
    const before = await state(); expect(before.operations).toHaveLength(2);
    await expect(store.resolveRecordConflictWithRemote({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" }))
      .rejects.toThrow("varias operaciones");
    expect(await state()).toEqual(before); await reopen(); expect(await state()).toEqual(before);
    expect(server.api.updateEntityRecord).not.toHaveBeenCalled();
    expect(await db.getAllAsync("PRAGMA foreign_key_check")).toEqual([]);
  });

  it("rejects an additional operation inserted while the remote resolution read is pending", async () => {
    const server = await conflict(), requested = deferred<void>(), response = deferred<{ record: EntityRecord }>();
    server.api.getEntityRecord.mockImplementationOnce(() => { requested.resolve(); return response.promise; });
    const resolving = store.resolveRecordConflictWithRemote({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" })
      .then(() => "resolved", error => error.message as string);
    await requested.promise; await addOperation(); const before = await state(); response.resolve({ record: server.remote() });
    expect(await resolving).toContain("varias operaciones"); expect(await state()).toEqual(before);
  });

  it("rejects an obsolete remote resolution after a local edit, preserving that edit and its command", async () => {
    const server = await conflict(), requested = deferred<void>(), response = deferred<{ record: EntityRecord }>();
    server.api.getEntityRecord.mockImplementationOnce(() => { requested.resolve(); return response.promise; });
    const resolving = store.resolveRecordConflictWithRemote({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" })
      .then(() => "resolved", error => error.message as string);
    await requested.promise; await edit("new-local-C"); const before = await state(); response.resolve({ record: server.remote() });
    expect(await resolving).toContain("cambió"); expect(await state()).toEqual(before);
  });

  it("still restores the remote version for one unchanged conflicted UPDATE", async () => {
    const server = await conflict();
    await store.resolveRecordConflictWithRemote({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" });
    expect(await state()).toMatchObject({ operations: [], record: { localId: "local-create", serverId: "remote-create", syncStatus: "synced", values: { value: "remote-C" } } });
    await reopen(); expect((await state()).operations).toEqual([]);
  });
});

describe("successful alias synchronization before CREATE acknowledgement", () => {
  it("automatically completes the alias UPDATE, replays A and sends B without a network failure or manual retry", async () => {
    await seed(); const server = backend(false);
    const selected = (await store.listPendingOperations(scope.ownerKey))[0];
    await store.markPendingOperationSyncing(selected.id, selected);
    const frozen = operationForCreateCommand(await currentOperation());
    // Core accepts A; its successful response has not yet been consumed locally.
    await server.api.createEntityRecord("synthetic-token", scope.contractId, scope.entityTypeId, {
      clientRequestId: frozen.clientRequestId, values: (frozen.payload as { values: Record<string, unknown> }).values,
    });
    await edit("B");
    await store.upsertRemoteRecords({ ...scope, records: [server.remote()] });
    const alias = (await store.listCachedRecords(scope)).records.find(record => record.serverId === server.remote().id)!;
    await store.updateLocalRecord({ ...scope, recordId: alias.localId, values: { value: "C" } });
    expect((await store.listPendingOperations(scope.ownerKey)).map(operation => operation.operation)).toEqual(["UPDATE", "CREATE"]);
    expect(await sync(server.api)).toEqual({ completed: 2, failed: 0, conflicts: 0, retriable: 0 });
    expect(server.remote().values.value).toBe("C");
    expect(await state()).toMatchObject({ operations: [{ operation: "UPDATE" }], record: { serverId: "remote-create", syncStatus: "pending_update", values: { value: "B" } } });
    expect(await sync(server.api)).toEqual({ completed: 1, failed: 0, conflicts: 0, retriable: 0 });
    expect(server.api.createEntityRecord.mock.calls.map(call => call[3])).toEqual([
      { clientRequestId: "original-create-key", values: { value: "A" } },
      { clientRequestId: "original-create-key", values: { value: "A" } },
    ]);
    expect(server.api.updateEntityRecord.mock.calls.map(call => call[4].values)).toEqual([{ value: "C" }, { value: "B" }]);
    expect(server.api.updateEntityRecord.mock.calls[0][4].clientRequestId).not.toBe(server.api.updateEntityRecord.mock.calls[1][4].clientRequestId);
    expect(server.ledger.size).toBe(1); expect(server.remote().values.value).toBe("B");
    expect(await state()).toMatchObject({ operations: [], record: { localId: "local-create", serverId: "remote-create", syncStatus: "synced", values: { value: "B" } } });
    expect((await store.listCachedRecords(scope)).records).toHaveLength(1);
  });
});

describe("durable CREATE command with later local intent", () => {
  it("coalesces an undispatched CREATE locally without adding an UPDATE", async () => {
    await seed(); await edit("B"); const server = backend(false); await sync(server.api);
    expect(server.api.createEntityRecord.mock.calls[0][3]).toEqual({ clientRequestId: "original-create-key", values: { value: "B" } });
    expect(server.api.updateEntityRecord).not.toHaveBeenCalled(); expect((await state()).operations).toEqual([]);
  });

  it("replays A after a lost response and reopen, then sends B as one UPDATE", async () => {
    await seed(); const server = backend(); expect((await sync(server.api)).retriable).toBe(1);
    await edit("B"); await reopen(); await sync(server.api); await sync(server.api);
    expect(server.api.createEntityRecord.mock.calls.map(call => call[3])).toEqual([
      { clientRequestId: "original-create-key", values: { value: "A" } },
      { clientRequestId: "original-create-key", values: { value: "A" } },
    ]);
    expect(server.ledger.size).toBe(1); expect(server.api.updateEntityRecord).toHaveBeenCalledOnce();
    expect(server.api.updateEntityRecord.mock.calls[0][4].clientRequestId).not.toBe("original-create-key");
    expect(await state()).toMatchObject({ operations: [], record: { localId: "local-create", serverId: "remote-create", syncStatus: "synced", values: { value: "B" } } });
  });

  it("keeps C when B and C are edited while the replay of A is active", async () => {
    await seed(); const server = backend(); await sync(server.api); await edit("B");
    const response = deferred<{ record: EntityRecord }>(); server.api.createEntityRecord.mockImplementationOnce(() => response.promise);
    const replay = sync(server.api); await vi.waitFor(() => expect(server.api.createEntityRecord).toHaveBeenCalledTimes(2));
    await edit("C"); response.resolve({ record: server.remote() }); await replay;
    expect(await state()).toMatchObject({ operations: [{ operation: "UPDATE" }], record: { syncStatus: "pending_update", values: { value: "C" } } });
    await sync(server.api); expect(server.remote().values.value).toBe("C"); expect(server.api.createEntityRecord).toHaveBeenCalledTimes(2);
  });

  it("rolls back a partial CREATE promotion, reopens and reconciles the same A before B", async () => {
    await seed(); const server = backend(); await sync(server.api); await edit("B");
    const before = await state(); let failed = false;
    db.control.afterWrite = async sql => { if (!failed && sql.includes("UPDATE pending_operations") && sql.includes("operation = 'UPDATE'")) { failed = true; throw new Error("injected promotion storage failure"); } };
    await sync(server.api); expect(failed).toBe(true);
    expect((await state()).operations[0].operation).toBe("CREATE"); expect((await state()).record?.values.value).toBe("B");
    expect(JSON.parse((await state()).operations[0].payload_json).sentCreateCommand).toEqual(JSON.parse(before.operations[0].payload_json).sentCreateCommand);
    await reopen(); await sync(server.api); await sync(server.api);
    expect(server.ledger.size).toBe(1); expect((await state()).operations).toEqual([]); expect(server.remote().values.value).toBe("B");
  });

  it("keeps the promoted UPDATE recoverable after network failure", async () => {
    await seed(); const server = backend(); await sync(server.api); await edit("B"); await sync(server.api);
    server.api.updateEntityRecord.mockRejectedValueOnce(new OpcoNetworkError()); await sync(server.api);
    expect((await state()).operations[0].operation).toBe("UPDATE"); await reopen(); await sync(server.api);
    expect(server.remote().values.value).toBe("B"); expect((await state()).operations).toEqual([]);
  });

  it("retains B as a version conflict when the remote changes after CREATE acknowledgement", async () => {
    await seed(); const server = backend(); await sync(server.api); await edit("B"); await sync(server.api);
    server.setRemote({ ...server.remote(), updatedAt: "2026-12-06T10:02:00.000Z", values: { value: "other-writer" } });
    expect((await sync(server.api)).conflicts).toBe(1); expect(server.api.updateEntityRecord).not.toHaveBeenCalled();
    expect(await state()).toMatchObject({ operations: [{ operation: "UPDATE" }], record: { syncStatus: "conflict", values: { value: "B" }, conflictRemoteValues: { value: "other-writer" } } });
  });

  it("retires a selection superseded before the claim without sending its stale body", async () => {
    await seed(); const selected = (await store.listPendingOperations(scope.ownerKey))[0]; await edit("B");
    expect(await store.markPendingOperationSyncing(selected.id, selected)).toBe(false);
    expect((await state()).operations[0].attempts).toBe(0);
    const server = backend(false); await sync(server.api);
    expect(server.api.createEntityRecord.mock.calls[0][3].values).toEqual({ value: "B" });
    expect(server.api.updateEntityRecord).not.toHaveBeenCalled();
  });

  it("serializes editing behind the transaction that freezes the dispatched CREATE", async () => {
    await seed(); const server = backend(false), frozen = deferred<void>(), release = deferred<void>(); let intercepted = false;
    db.control.afterWrite = async sql => {
      if (!intercepted && sql.includes("UPDATE pending_operations SET payload_json = ? WHERE id = ?")) {
        intercepted = true; frozen.resolve(); await release.promise;
      }
    };
    const sending = sync(server.api); await frozen.promise;
    let edited = false; const editing = edit("B").then(() => { edited = true; });
    expect(edited).toBe(false); release.resolve(); await Promise.all([sending, editing]); await sync(server.api);
    expect(server.api.createEntityRecord.mock.calls.map(call => call[3].values)).toEqual([{ value: "A" }]);
    expect(server.remote().values.value).toBe("B"); expect((await state()).operations).toEqual([]);
  });

  it.each([[403, "FORBIDDEN"], [400, "RECORD_WRITE_FAILED"], [409, "IDEMPOTENCY_CONFLICT"]] as const)(
    "preserves frozen A and local B after %s/%s and manual retry", async (status, code) => {
      await store.upsertEntityDefinition(scope.contractId, scope.entityTypeId,
        { id: scope.entityTypeId, name: "Synthetic", slug: "synthetic", active: true, icon: null, fields: [] }, "2026-12-06T00:00:00Z");
      await seed(); const server = backend(); await sync(server.api); await edit("B");
      server.api.createEntityRecord.mockRejectedValueOnce(new OpcoApiError("Synthetic terminal response", code, status));
      expect((await sync(server.api)).failed).toBe(1);
      const failed = await state(); expect(failed.record).toMatchObject({ syncStatus: "failed", values: { value: "B" } });
      expect(JSON.parse(failed.operations[0].payload_json).sentCreateCommand.values).toEqual({ value: "A" });
      await reopen(); await store.retryFailedRecord({ ...scope, recordId: "local-create" }); await sync(server.api); await sync(server.api);
      expect(server.api.createEntityRecord.mock.calls.map(call => call[3].values)).toEqual([{ value: "A" }, { value: "A" }, { value: "A" }]);
      expect(server.ledger.size).toBe(1); expect(server.remote().values.value).toBe("B"); expect((await state()).operations).toEqual([]);
    });

  it("allows an explicit correction after Core rejected the original input before acceptance", async () => {
    await seed(); const server = backend(false);
    server.api.createEntityRecord.mockRejectedValueOnce(new OpcoApiError("Invalid value", "INVALID_FIELD_VALUE", 400));
    expect((await sync(server.api)).failed).toBe(1); expect(server.ledger.size).toBe(0);
    await edit("B"); await edit("C");
    expect((await state()).operations[0].attempts).toBe(0);
    await sync(server.api);
    expect(server.remote().values.value).toBe("C"); expect(server.ledger.size).toBe(1);
    expect(server.api.updateEntityRecord).not.toHaveBeenCalled(); expect((await state()).operations).toEqual([]);
  });

  it("allows repeated offline edits after manually retrying a definitively rejected input", async () => {
    await store.upsertEntityDefinition(scope.contractId, scope.entityTypeId,
      { id: scope.entityTypeId, name: "Synthetic", slug: "synthetic", active: true, icon: null, fields: [] }, "2026-12-06T00:00:00Z");
    await seed(); const server = backend(false);
    server.api.createEntityRecord.mockRejectedValueOnce(new OpcoApiError("Invalid value", "INVALID_FIELD_VALUE", 400));
    await sync(server.api); await store.retryFailedRecord({ ...scope, recordId: "local-create" });
    await edit("B"); await reopen(); await edit("C"); await sync(server.api);
    expect(server.remote().values.value).toBe("C"); expect(server.ledger.size).toBe(1);
    expect(server.api.updateEntityRecord).not.toHaveBeenCalled(); expect((await state()).operations).toEqual([]);
  });

  it("does not modify an ambiguous legacy attempted CREATE without its original snapshot", async () => {
    await seed(); const server = backend(); await sync(server.api);
    const row = (await state()).operations[0], payload = JSON.parse(row.payload_json); delete payload.sentCreateCommand;
    await db.runAsync("UPDATE pending_operations SET payload_json=? WHERE id=?", JSON.stringify(payload), row.id);
    const before = await state(); await expect(edit("B")).rejects.toThrow("envío anterior");
    expect(await state()).toEqual(before); await sync(server.api);
    expect(server.api.createEntityRecord.mock.calls.map(call => call[3].values)).toEqual([{ value: "A" }]);
    expect(server.ledger.size).toBe(1);
    expect(await state()).toMatchObject({ operations: [{ last_error_code: "CREATE_COMMAND_UNAVAILABLE" }], record: { syncStatus: "failed", values: { value: "A" } } });
  });

  it("fails closed for a malformed saved CREATE and never dispatches a different request key", async () => {
    await seed(); const row = (await state()).operations[0], payload = JSON.parse(row.payload_json);
    payload.sentCreateCommand = { clientRequestId: "other-key", intentId: payload.intentId, values: { value: "A" } };
    await db.runAsync("UPDATE pending_operations SET payload_json=? WHERE id=?", JSON.stringify(payload), row.id);
    const server = backend(false); expect((await sync(server.api)).failed).toBe(1);
    expect(server.api.createEntityRecord).not.toHaveBeenCalled();
    expect(await state()).toMatchObject({ operations: [{ client_request_id: "original-create-key", last_error_code: "CREATE_COMMAND_INVALID" }], record: { syncStatus: "failed", values: { value: "A" } } });
  });

  it("ignores an ACK whose owner or request identity is not the current CREATE", async () => {
    await seed(); const original = (await store.listPendingOperations(scope.ownerKey))[0], before = await state();
    for (const changed of [{ ...original, ownerKey: "other-owner" }, { ...original, clientRequestId: "retired-request" }]) {
      await store.completePendingOperation(changed, backend(false).remote());
      expect(await state()).toEqual(before);
    }
  });
});

async function currentOperation(recordId = "local-create") {
  if (!store.getIntegerResolutionSnapshot) throw new Error("The real store must expose its current operation");
  const snapshot = await store.getIntegerResolutionSnapshot({ ...scope, recordId });
  if (!snapshot) throw new Error("The fixture must retain its operation");
  return snapshot.operation;
}
async function cacheDefinition() {
  await store.upsertEntityDefinition(scope.contractId, scope.entityTypeId,
    { id: scope.entityTypeId, name: "Synthetic", slug: "synthetic", active: true, icon: null, fields: [] }, "2026-12-06T00:00:00Z");
}

describe("outbox guards after the CREATE recovery baseline", () => {
  it.each([false, true])("preserves another remote representation with pending work (foreign_keys=%s)", async foreignKeys => {
    await db.execAsync(`PRAGMA foreign_keys = ${foreignKeys ? "ON" : "OFF"}`);
    await seed(); const server = backend(); await sync(server.api); await edit("B");
    await store.upsertRemoteRecords({ ...scope, records: [server.remote()] });
    const alias = (await store.listCachedRecords(scope)).records.find(record => record.serverId === server.remote().id)!;
    await store.updateLocalRecord({ ...scope, recordId: alias.localId, values: { value: "other-local-edit" } });
    const aliasBefore = await store.getCachedRecord({ ...scope, recordId: alias.localId });
    const otherOperation = (await state()).operations.find(operation => operation.local_record_id === alias.localId)!;
    const original = operationForCreateCommand(await currentOperation());
    const completion = await store.completePendingOperation(original, server.remote()).then(() => null, error => error);
    expect(await store.getCachedRecord({ ...scope, recordId: alias.localId })).toEqual(aliasBefore);
    expect((await state()).operations.find(operation => operation.id === otherOperation.id)).toEqual(otherOperation);
    expect((await state()).record).toMatchObject({ serverId: null, values: { value: "B" } });
    expect((await store.listPendingOperations(scope.ownerKey)).some(operation => operation.localRecordId === alias.localId)).toBe(true);
    expect((await store.listCachedRecords(scope)).records.map(record => record.localId).sort()).toEqual(["local-create", alias.localId].sort());
    expect(completion).toMatchObject({ code: "LOCAL_RECORD_IDENTITY_CONFLICT" });
    await reopen();
    expect(await store.getCachedRecord({ ...scope, recordId: alias.localId })).toEqual(aliasBefore);
    expect((await state()).operations.find(operation => operation.id === otherOperation.id)).toEqual(otherOperation);
  });

  it("protects an alias with outbox even if its row says synced and keeps its inconsistency diagnosable", async () => {
    await cacheDefinition(); await seed(); const server = backend(); await sync(server.api); await edit("B");
    await store.upsertRemoteRecords({ ...scope, records: [server.remote()] });
    const alias = (await store.listCachedRecords(scope)).records.find(record => record.serverId === server.remote().id)!;
    await store.updateLocalRecord({ ...scope, recordId: alias.localId, values: { value: "other-local-edit" } });
    await db.runAsync("UPDATE entity_records SET sync_status='synced' WHERE local_id=?", alias.localId);
    const otherOperation = (await state()).operations.find(operation => operation.local_record_id === alias.localId)!;
    expect((await sync(server.api)).failed).toBe(1);
    expect((await state()).record).toMatchObject({ syncStatus: "failed", syncErrorCode: "LOCAL_RECORD_IDENTITY_CONFLICT", values: { value: "B" } });
    const blocked = (await state()).operations.find(operation => operation.local_record_id === "local-create")!;
    expect(JSON.parse(blocked.payload_json).lastErrorHttpStatus).toBeNull();
    expect((await state()).operations.find(operation => operation.id === otherOperation.id)).toEqual(otherOperation);
    const posts = server.api.createEntityRecord.mock.calls.length;
    expect(await sync(server.api)).toEqual({ completed: 0, failed: 0, conflicts: 0, retriable: 0 });
    expect(server.api.createEntityRecord).toHaveBeenCalledTimes(posts);
    expect((await store.getRecordOutboxConsistency(scope)).issues.some(issue => issue.code === "INCONSISTENT_COMPLETION")).toBe(true);
  });

  it("resolves the other pending edit first and reconciles A only on an explicit retry", async () => {
    await cacheDefinition(); await seed(); const server = backend(); await sync(server.api); await edit("B");
    await store.upsertRemoteRecords({ ...scope, records: [server.remote()] });
    const alias = (await store.listCachedRecords(scope)).records.find(record => record.serverId === server.remote().id)!;
    await store.updateLocalRecord({ ...scope, recordId: alias.localId, values: { value: "other-local-edit" } });
    // Keep the alias unresolved whichever localId sorts first in the engine snapshot.
    server.api.updateEntityRecord.mockRejectedValueOnce(new OpcoNetworkError());
    expect((await sync(server.api)).retriable).toBe(1);
    expect((await state()).record).toMatchObject({ syncStatus: "failed", syncErrorCode: "LOCAL_RECORD_IDENTITY_CONFLICT" });
    await sync(server.api);
    expect(server.remote().values.value).toBe("other-local-edit");
    await store.retryFailedRecord({ ...scope, recordId: "local-create" });
    await sync(server.api); await sync(server.api);
    expect(server.ledger.size).toBe(1); expect(server.api.updateEntityRecord).toHaveBeenCalledTimes(3);
    expect(server.api.updateEntityRecord.mock.calls[0][4]).toEqual(server.api.updateEntityRecord.mock.calls[1][4]);
    expect(server.api.updateEntityRecord.mock.calls[2][4].clientRequestId).not.toBe(server.api.updateEntityRecord.mock.calls[1][4].clientRequestId);
    expect(server.remote().values.value).toBe("B");
    expect((await state()).operations).toEqual([]);
    expect((await store.listCachedRecords(scope)).records).toHaveLength(1);
  });

  it("protects a failed alias even without an outbox entry", async () => {
    await seed(); const server = backend(); await sync(server.api); await edit("B");
    await store.upsertRemoteRecords({ ...scope, records: [server.remote()] });
    const alias = (await store.listCachedRecords(scope)).records.find(record => record.serverId === server.remote().id)!;
    await db.runAsync("UPDATE entity_records SET sync_status='failed' WHERE local_id=?", alias.localId);
    const before = await store.getCachedRecord({ ...scope, recordId: alias.localId });
    await expect(store.completePendingOperation(operationForCreateCommand(await currentOperation()), server.remote()))
      .rejects.toMatchObject({ code: "LOCAL_RECORD_IDENTITY_CONFLICT" });
    expect(await store.getCachedRecord({ ...scope, recordId: alias.localId })).toEqual(before);
  });

  it("retains the existing merge of a synced alias without an operation", async () => {
    await seed(); const server = backend(); await sync(server.api); await edit("B");
    await store.upsertRemoteRecords({ ...scope, records: [server.remote()] });
    await sync(server.api); await sync(server.api);
    expect((await state()).operations).toEqual([]);
    expect((await store.listCachedRecords(scope)).records).toHaveLength(1);
    expect(server.remote().values.value).toBe("B");
  });

  it.each(["ownerKey", "contractId", "entityTypeId"] as const)("does not touch a remote representation from another %s", async changed => {
    await seed(); const server = backend(); await sync(server.api); await edit("B");
    const otherScope = { ...scope, [changed]: "other-synthetic-scope" };
    await store.upsertRemoteRecords({ ...otherScope, records: [server.remote()] });
    const alias = (await store.listCachedRecords(otherScope)).records[0];
    await store.updateLocalRecord({ ...otherScope, recordId: alias.localId, values: { value: "other-scope-value" } });
    const before = await store.getCachedRecord({ ...otherScope, recordId: alias.localId });
    await store.completePendingOperation(operationForCreateCommand(await currentOperation()), server.remote());
    expect(await store.getCachedRecord({ ...otherScope, recordId: alias.localId })).toEqual(before);
    expect((await state()).operations.some(operation => operation.local_record_id === alias.localId)).toBe(true);
  });

  it("rejects a stale discard when the selected failed CREATE is acknowledged and promoted first", async () => {
    await seed(); const server = backend(); await sync(server.api); await edit("B");
    server.api.createEntityRecord.mockRejectedValueOnce(new OpcoApiError("Synthetic readback failure", "RECORD_WRITE_FAILED", 400));
    await sync(server.api);
    const original = operationForCreateCommand(await currentOperation());
    let acknowledgement: Promise<void> | undefined;
    db.control.afterRead = async sql => {
      if (sql.includes("FROM pending_operations") && sql.includes("WHERE owner_key = ? AND local_record_id = ?")) {
        db.control.afterRead = async () => {};
        // Queued after this selection read, before discard can enqueue its transaction.
        acknowledgement = store.completePendingOperation(original, server.remote());
      }
    };
    const outcome = await store.discardFailedRecord({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" })
      .then(() => "discarded", error => error.message as string);
    expect(acknowledgement).toBeDefined(); await acknowledgement;
    expect(await state()).toMatchObject({ operations: [{ operation: "UPDATE" }], record: { syncStatus: "pending_update", serverId: "remote-create", values: { value: "B" } } });
    expect(outcome).toContain("cambió");
    await reopen(); await sync(server.api);
    expect(server.remote().values.value).toBe("B"); expect((await state()).operations).toEqual([]);
  });

  it("preserves a later edit while an UPDATE discard is waiting for the remote read", async () => {
    await seed(); const server = backend(false); await sync(server.api); await edit("B");
    server.api.updateEntityRecord.mockRejectedValueOnce(new OpcoApiError("Synthetic forbidden", "FORBIDDEN", 403));
    await sync(server.api);
    const response = deferred<{ record: EntityRecord }>(), reading = deferred<void>();
    server.api.getEntityRecord.mockImplementationOnce(() => { reading.resolve(); return response.promise; });
    const discard = store.discardFailedRecord({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" })
      .then(() => "discarded", error => error.message as string);
    await reading.promise; await edit("C"); response.resolve({ record: server.remote() });
    expect(await discard).toContain("cambió");
    expect((await state()).record).toMatchObject({ syncStatus: "pending_update", values: { value: "C" } });
    expect((await state()).operations[0].operation).toBe("UPDATE");
    await sync(server.api); expect(server.remote().values.value).toBe("C");
  });

  it("still discards an unchanged failed CREATE or restores an unchanged failed UPDATE", async () => {
    await seed(); const server = backend(false);
    server.api.createEntityRecord.mockRejectedValueOnce(new OpcoApiError("Synthetic invalid value", "INVALID_FIELD_VALUE", 400));
    await sync(server.api);
    expect(await store.discardFailedRecord({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" })).toBeNull();
    expect(await state()).toMatchObject({ operations: [], record: null });
    expect(server.api.getEntityRecord).not.toHaveBeenCalled();
    await seed(); await sync(server.api); await edit("B");
    server.api.updateEntityRecord.mockRejectedValueOnce(new OpcoApiError("Synthetic forbidden", "FORBIDDEN", 403));
    await sync(server.api);
    await store.discardFailedRecord({ ...scope, recordId: "local-create", api: server.api, token: "synthetic-token" });
    expect(await state()).toMatchObject({ operations: [], record: { syncStatus: "synced", values: { value: "A" } } });
  });

  it("edits behind the acknowledgement COMMIT and sends that edit as UPDATE", async () => {
    await seed(); const server = backend(); await sync(server.api); await edit("B");
    const promotion = deferred<void>(), release = deferred<void>(); let intercepted = false, committed = false;
    const events: string[] = [];
    db.control.afterWrite = async sql => {
      if (!intercepted && sql.includes("UPDATE pending_operations") && sql.includes("operation = 'UPDATE'")) {
        intercepted = true; promotion.resolve(); await release.promise;
      }
    };
    db.control.afterCommit = async () => { if (intercepted && !committed) { committed = true; events.push("ACK committed"); } };
    db.control.afterRead = async sql => { if (intercepted && sql.includes("FROM entity_records")) events.push("edit row read"); };
    const acknowledging = sync(server.api); await promotion.promise;
    let edited = false; const editing = edit("C").then(() => { edited = true; });
    expect(edited).toBe(false); release.resolve(); await Promise.all([acknowledging, editing]);
    expect(events.indexOf("ACK committed")).toBeLessThan(events.indexOf("edit row read"));
    expect((await state()).record).toMatchObject({ syncStatus: "pending_update", values: { value: "C" } });
    expect((await state()).operations[0].operation).toBe("UPDATE");
    await reopen(); await sync(server.api);
    expect(server.api.createEntityRecord.mock.calls.map(call => call[3].values)).toEqual([{ value: "A" }, { value: "A" }]);
    expect(server.api.updateEntityRecord).toHaveBeenCalledOnce(); expect(server.remote().values.value).toBe("C");
    expect((await state()).operations).toEqual([]);
  });
});
