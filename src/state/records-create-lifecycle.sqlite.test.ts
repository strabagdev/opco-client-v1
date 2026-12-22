// Real lifecycle, combined sync, RECORDS engine/store and SQLite file.
// React/AppState lifecycle, authentication and transport are simulated; no OPFS/browser.
// @ts-expect-error Node types are intentionally absent from the Expo tsconfig.
import { spawn } from "node:child_process";
// @ts-expect-error Node types are intentionally absent from the Expo tsconfig.
import { mkdtempSync, rmSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "../test/sqlite-script";
import { __resetLocalDatabaseForTests, closeLocalDatabase, getLocalDatabase } from "../lib/local-db";
import { operationForCreateCommand } from "../lib/record-create-command";
import { usePendingWorkLifecycle } from "./use-pending-work-lifecycle";
import type { EntityRecord, UpdateEntityRecordInput } from "../lib/opco-api";

const h = vi.hoisted(() => {
  const refs: { current: unknown }[] = [], callbacks: { deps: unknown[]; value: unknown }[] = [];
  const effects: { deps: unknown[]; cleanup?: () => void }[] = [], states: unknown[] = [];
  const listeners = new Set<(state: string) => void>();
  let ri = 0, ci = 0, ei = 0, si = 0, pending: (() => void)[] = [];
  const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const appState = { currentState: "active", addEventListener: (_: string, fn: (state: string) => void) => {
    listeners.add(fn); return { remove: () => listeners.delete(fn) };
  } };
  return {
    appState, sync: vi.fn(), sqlite: { openDatabaseAsync: vi.fn() },
    begin() { ri = ci = ei = si = 0; pending = []; }, flush() { pending.forEach(fn => fn()); },
    reset() { effects.forEach(e => e.cleanup?.()); refs.length = callbacks.length = effects.length = states.length = 0; listeners.clear(); appState.currentState = "active"; },
    useRef<T>(value: T) { const i = ri++; refs[i] ??= { current: value }; return refs[i] as { current: T }; },
    useCallback<T>(value: T, deps: unknown[]) { const i = ci++; if (!callbacks[i] || !same(callbacks[i].deps, deps)) callbacks[i] = { deps, value }; return callbacks[i].value as T; },
    useEffect(fn: () => void | (() => void), deps: unknown[]) { const i = ei++; const previous = effects[i]; if (!previous || !same(previous.deps, deps)) pending.push(() => { previous?.cleanup?.(); effects[i] = { deps, cleanup: fn() ?? undefined }; }); },
    useState<T>(initial: T) { const i = si++; if (!(i in states)) states[i] = initial; return [states[i] as T, (next: T | ((value: T) => T)) => { states[i] = typeof next === "function" ? (next as (v: T) => T)(states[i] as T) : next; }] as const; },
    change(state: string) { appState.currentState = state; listeners.forEach(fn => fn(state)); },
  };
});
vi.mock("react", () => ({ useRef: h.useRef, useCallback: h.useCallback, useEffect: h.useEffect, useState: h.useState }));
vi.mock("react-native", () => ({ AppState: h.appState, Platform: { OS: "web" } }));
vi.mock("../sync/pending-work-sync", async importOriginal => ({ ...await importOriginal<typeof import("../sync/pending-work-sync")>(), syncPendingWork: h.sync }));
vi.mock("../lib/token-storage", () => ({ setSessionOwnerKey: vi.fn(), setSession: vi.fn() }));
vi.mock("../lib/app-view-prewarm", () => ({ invalidateHomePreparation: vi.fn(), prewarmAssignedAppViewsOnce: vi.fn() }));
vi.mock("../lib/app-navigation-cache", () => ({ buildOwnerKey: () => "org:A", appViewsAuthorizationScope: () => "auth", createAppViewsReadEvent: vi.fn(), loadAppViewsWithCache: vi.fn(async () => ({ offline: false, views: [] })) }));

vi.mock("expo-sqlite", () => h.sqlite);
// SQLite's cooperative input yield is a physical event-loop turn, not a business
// recovery timer. Keep it real while the fixture controls the recovery clock.
vi.mock("../lib/sqlite-work-queue", async importOriginal => {
  const actual = await importOriginal<typeof import("../lib/sqlite-work-queue")>();
  // @ts-expect-error Node types are intentionally absent from the Expo config.
  const { setTimeout: realYield } = await import("node:timers");
  return { ...actual, createSQLiteWorkQueue: () => actual.createSQLiteWorkQueue(
    () => new Promise<void>(resolve => realYield(resolve, 0)),
  ) };
});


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

type Input = Parameters<typeof usePendingWorkLifecycle>[0];
const scope = { ownerKey: "org:A", contractId: "contract", entityTypeId: "entity" };
let releaseFixtureGate: (() => void) | undefined;
let directory: string, db: ReturnType<typeof fileDatabase>, store: ReturnType<typeof getLocalDatabase>;
beforeEach(async () => {
  directory = mkdtempSync("/tmp/opco-create-lifecycle-"); __resetLocalDatabaseForTests();
  db = fileDatabase(directory + "/db.sqlite"); h.sqlite.openDatabaseAsync.mockResolvedValue(db);
  store = getLocalDatabase(); await store.getSelectedContractId();
  vi.useFakeTimers(); h.sync.mockReset();
  const actual = await vi.importActual<typeof import("../sync/pending-work-sync")>("../sync/pending-work-sync");
  h.sync.mockImplementation(actual.syncPendingWork);
});
afterEach(async () => {
  releaseFixtureGate?.(); releaseFixtureGate = undefined;
  h.reset(); vi.clearAllTimers(); vi.useRealTimers();
  await closeLocalDatabase(); __resetLocalDatabaseForTests(); rmSync(directory, { recursive: true, force: true });
  vi.restoreAllMocks();
});

async function prepare(pauseFollowUp = false) {
  let remote: EntityRecord = { id: "remote-A", displayName: "A", values: { value: "A" }, updatedAt: "2026-12-06T10:00:00.000Z" };
  const ledger = new Map<string, string>(), wire: string[] = [];
  let revision = 0;
  const api = {
    getAuthSessionGeneration: () => 1,
    getReady: vi.fn(async () => undefined), getMe: vi.fn(async () => ({})),
    getContext: vi.fn(async () => ({ contracts: [{ id: scope.contractId }] })),
    commitAuthSession: vi.fn(async (_: unknown, fn: () => Promise<void>) => fn()), refreshSession: vi.fn(),
    createEntityRecord: vi.fn(async (_token: string, _contract: string, _entity: string, body: {clientRequestId: string; values: EntityRecord["values"]}) => {
      wire.push("POST A"); const serialized = JSON.stringify(body), previous = ledger.get(body.clientRequestId);
      if (previous) expect(serialized).toBe(previous); else ledger.set(body.clientRequestId, serialized);
      return { record: remote };
    }),
    getEntityRecord: vi.fn(async () => { wire.push("GET"); return { record: remote }; }),
    updateEntityRecord: vi.fn(async (_token: string, contract: string, entity: string, id: string, body: UpdateEntityRecordInput) => {
      expect([contract, entity, id]).toEqual([scope.contractId, scope.entityTypeId, remote.id]);
      expect(body.expectedUpdatedAt).toBe(remote.updatedAt); wire.push("PATCH " + body.values.value);
      remote = { ...remote, values: body.values as EntityRecord["values"], updatedAt: `2026-12-06T10:0${++revision}:00.000Z` };
      return { record: remote };
    }),
  };
  await store.createLocalRecord({ ...scope, localId: "local-A", clientRequestId: "create-A-key", values: { value: "A" } });
  const selected = (await store.listPendingOperations(scope.ownerKey))[0]; await store.markPendingOperationSyncing(selected.id, selected);
  const frozen = operationForCreateCommand((await store.listPendingOperations(scope.ownerKey))[0]);
  // Accepted response intentionally not consumed by the local ACK handler; no network error.
  await api.createEntityRecord("synthetic-token", scope.contractId, scope.entityTypeId, {
    clientRequestId: frozen.clientRequestId, values: (frozen.payload as {values: EntityRecord["values"]}).values,
  });
  await store.updateLocalRecord({ ...scope, recordId: "local-A", values: { value: "B" } });
  await store.upsertRemoteRecords({ ...scope, records: [remote] });
  const alias = (await store.listCachedRecords(scope)).records.find(record => record.serverId === remote.id)!;
  await store.updateLocalRecord({ ...scope, recordId: alias.localId, values: { value: "C" } });
  expect((await store.listPendingOperations(scope.ownerKey)).map(operation => operation.operation)).toEqual(["UPDATE", "CREATE"]);
  let input: Input = { api: api as unknown as Input["api"], definitionCache: store, ownerKey: scope.ownerKey, selectedContractIdState: scope.contractId,
    token: "synthetic-token", status: "authenticated", connectivityStatus: "online", shouldShowStateUpdateDiagnostics: false,
    recordOfflinePreparationDiagnostics: vi.fn(), persistStateUpdateReconnectDiagnostics: vi.fn(async () => {}),
    refreshPendingRecordsCount: vi.fn(async () => {}), refreshStateUpdateDiagnostics: vi.fn(async () => {}),
    setContext: vi.fn(), setMe: vi.fn(), setRecordsReconnectRefreshKey: vi.fn(), setSelectedContractIdState: vi.fn(), setStatus: vi.fn(), setToken: vi.fn(),
    syncPendingStateUpdatesWithTelemetry: vi.fn(async () => null) };
  const timers = vi.spyOn(globalThis, "setTimeout");
  function TestComponent(next: Partial<Input> = {}) { input = { ...input, ...next }; h.begin(); const output = usePendingWorkLifecycle(input); h.flush(); return output; }
  let releaseFollowUp!: () => void, entered!: () => void;
  const gate = new Promise<void>(resolve => { releaseFollowUp = resolve; releaseFixtureGate = resolve; });
  const paused = new Promise<void>(resolve => { entered = resolve; });
  let held = false;
  db.control.afterCommit = async () => {
    if (pauseFollowUp && !held && h.sync.mock.calls.length === 1 && wire.filter(item => item === "POST A").length === 2) {
      held = true; entered(); await gate;
    }
  };
  TestComponent(); // Startup initiates the actual combined engine; no manual sync.
  await vi.advanceTimersByTimeAsync(300);
  if (pauseFollowUp) {
    await paused;
    expect(h.sync).toHaveBeenCalledTimes(1);
    expect(wire).toEqual(["POST A", "GET", "PATCH C", "POST A"]);
  } else {
    await vi.waitFor(() => expect(h.sync).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(store.getSQLiteCoordinatorDiagnostics().waitingTotal).toBe(0));
  }
  return { api, ledger, wire, render: TestComponent, timers, remote: () => remote, releaseFollowUp };

}

describe("P3 through the existing automatic lifecycle with real SQLite", () => {
  it("startup confirms C/replays A and promptly admits the new B without manual sync or recovery backoff", async () => {
    const f = await prepare();
    await vi.advanceTimersToNextTimerAsync();
    await vi.waitFor(() => expect(h.sync).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(f.render().isPendingWorkSyncing).toBe(false));
    expect(await store.countPendingOperations(scope.ownerKey)).toBe(0);
    expect(await store.listPendingOperations(scope.ownerKey)).toEqual([]);
    expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual([]);
    const rows = await store.listCachedRecords(scope); expect(rows.records).toHaveLength(1);
    expect(rows.records[0]).toMatchObject({ localId: "local-A", serverId: "remote-A", syncStatus: "synced", values: { value: "B" }, remoteUpdatedAt: "2026-12-06T10:02:00.000Z" });
    expect(f.remote().values).toEqual({ value: "B" }); expect(f.ledger.size).toBe(1);
    expect(f.api.createEntityRecord.mock.calls.map(call => call[3])).toEqual([
      {clientRequestId:"create-A-key",values:{value:"A"}}, {clientRequestId:"create-A-key",values:{value:"A"}},
    ]);
    expect(f.api.updateEntityRecord.mock.calls.map(call => [call[4].values.value, call[4].expectedUpdatedAt])).toEqual([
      ["C", "2026-12-06T10:00:00.000Z"], ["B", "2026-12-06T10:01:00.000Z"],
    ]);
    expect(new Set(["create-A-key", ...f.api.updateEntityRecord.mock.calls.map(call => call[4].clientRequestId)]).size).toBe(3);
    expect(f.wire).toEqual(["POST A", "GET", "PATCH C", "POST A", "GET", "PATCH B"]);
    expect(f.api.getReady).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(120000); expect(h.sync).toHaveBeenCalledTimes(2);
    expect(f.wire).toHaveLength(6); expect(vi.getTimerCount()).toBe(0);
    h.reset(); await closeLocalDatabase(); __resetLocalDatabaseForTests();
    db = fileDatabase(directory + "/db.sqlite"); h.sqlite.openDatabaseAsync.mockResolvedValue(db); store = getLocalDatabase();
    expect((await store.listCachedRecords(scope)).records).toEqual(rows.records);
    expect(await store.listPendingOperations(scope.ownerKey)).toEqual([]);
    expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual([]);
  });

  it.each(["offline", "background", "logout", "inactive-contract"] as const)("does not dispatch B from the old recovery while %s", async condition => {
    const f = await prepare(true);
    const before = await db.getAllAsync("SELECT * FROM pending_operations");
    if (condition === "offline") f.render({ connectivityStatus: "offline" });
    if (condition === "background") h.change("background");
    if (condition === "logout") f.render({ ownerKey: null, token: null, status: "anonymous", selectedContractIdState: null });
    if (condition === "inactive-contract") f.render({ selectedContractIdState: null });
    f.releaseFollowUp();
    await vi.advanceTimersByTimeAsync(120000);
    expect(h.sync).toHaveBeenCalledTimes(1); expect(f.wire).toEqual(["POST A", "GET", "PATCH C", "POST A"]);
    expect(await store.countPendingOperations(scope.ownerKey)).toBe(1);
    expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual(before);
    expect(await store.getCachedRecord({ ...scope, recordId: "local-A" })).toMatchObject({ syncStatus: "pending_update", values: { value: "B" } });
  });
});
