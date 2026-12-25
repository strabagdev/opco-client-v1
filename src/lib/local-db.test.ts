import { localScopeKey, localScopeKeyPrefix, parseLocalScopeKey } from "./local-scope-key";
import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "../test/sqlite-script";
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { spawn } from "node:child_process";
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { mkdtempSync, rmSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  __getLocalDatabaseDebugStateForTests,
  __resetLocalDatabaseForTests,
  closeLocalDatabase,
  reloadApplicationAfterLocalWrites,
  getLocalDatabaseRecoverySummary,
  getLocalDatabaseStorageState,
  getLocalDatabase,
  resetLocalDatabaseAfterConfirmation,
  retryLocalDatabaseInitialization,
  subscribeLocalDatabaseCacheChanges,
} from "./local-db";
import { PendingOperation } from "./offline-records";
import { EntityDefinition, EntityField } from "./opco-api";
import { normalizeStateUpdateRecord, STATE_UPDATE_REQUEST_HISTORY_LIMIT, StateUpdateRequestHistoryEvent } from "./state-update-offline";
import { preserveSQLiteStatementErrors } from "./sqlite-statement-errors";

const sqliteMock = vi.hoisted(() => ({
  deleteDatabaseAsync: vi.fn(),
  openDatabaseAsync: vi.fn(),
}));

vi.mock("expo-sqlite", () => ({
  deleteDatabaseAsync: sqliteMock.deleteDatabaseAsync,
  openDatabaseAsync: sqliteMock.openDatabaseAsync,
}));

type MockDatabase = {
  execAsync: ReturnType<typeof vi.fn>;
  closeAsync: ReturnType<typeof vi.fn>;
  getAllAsync: ReturnType<typeof vi.fn>;
  getFirstAsync: ReturnType<typeof vi.fn>;
  runAsync: ReturnType<typeof vi.fn>;
  withTransactionAsync: ReturnType<typeof vi.fn>;
};

let db: MockDatabase;

beforeEach(() => {
  __resetLocalDatabaseForTests();
  vi.unstubAllGlobals();
  db = createMockDatabase();
  sqliteMock.openDatabaseAsync.mockReset();
  sqliteMock.deleteDatabaseAsync.mockReset();
  sqliteMock.deleteDatabaseAsync.mockResolvedValue(undefined);
  sqliteMock.openDatabaseAsync.mockResolvedValue(db);
});

describe("local database singleton", () => {
  it("associates safe primary/secondary statement errors with the existing coordinator and continues", async () => {
    const store = getLocalDatabase();
    await store.getSelectedContractId();
    const primary = new Error("Error code 19: UNIQUE constraint failed: PRIVATE_TABLE.PRIVATE_VALUE");
    const failing = preserveSQLiteStatementErrors({ prepareAsync: async () => ({
      executeAsync: async () => { throw primary; },
      finalizeAsync: async () => { throw new Error("Error finalizing statement PRIVATE_TOKEN"); },
    }) } as unknown as import("expo-sqlite").SQLiteDatabase);
    await expect(failing.runAsync("PRIVATE_QUERY", "PRIVATE_BIND")).rejects.toBe(primary);
    db.getFirstAsync.mockRejectedValueOnce(primary);
    await expect(store.getSelectedContractId()).rejects.toBe(primary);
    const recent = store.getSQLiteCoordinatorDiagnostics().recent;
    expect(recent.at(-1)).toMatchObject({ status: "error", statementError: {
      primary: { phase: "execute", code: "SQLITE_CONSTRAINT_UNIQUE", sqliteCode: 19 },
      secondary: [{ phase: "finalize", code: "STATEMENT_FINALIZATION_FAILED", sqliteCode: null }],
    } });
    expect(JSON.stringify(recent)).not.toMatch(/PRIVATE/);
    recent.at(-1)!.statementError!.primary.sqliteCode = 0;
    expect(store.getSQLiteCoordinatorDiagnostics().recent.at(-1)?.statementError?.primary.sqliteCode).toBe(19);
    await expect(store.getSelectedContractId()).resolves.toBeNull();
    expect(store.getSQLiteCoordinatorDiagnostics()).toMatchObject({ active: null, waitingTotal: 0 });
  });

  it("shares one SQLite open promise across concurrent operations", async () => {
    let resolveOpen: (database: MockDatabase) => void = () => undefined;
    const opening = new Promise<MockDatabase>((resolve) => {
      resolveOpen = resolve;
    });

    sqliteMock.openDatabaseAsync.mockReturnValue(opening);

    const store = getLocalDatabase();
    const firstRead = store.getSelectedContractId();
    const secondRead = store.getSelectedContractId();

    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    expect(__getLocalDatabaseDebugStateForTests().hasDatabasePromise).toBe(true);

    resolveOpen(db);

    await Promise.all([firstRead, secondRead]);

    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
  });

  it("opens only the new local generation and never deletes or opens the legacy database", async () => {
    const store=getLocalDatabase();await store.getSelectedContractId();await getLocalDatabaseRecoverySummary();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(1);
    expect(sqliteMock.openDatabaseAsync.mock.calls.every(call=>call[0]==="opco-client-v10-epoch2.db")).toBe(true);
    expect(sqliteMock.deleteDatabaseAsync).not.toHaveBeenCalled();
  });

  it("runs migrations once for repeated local database access", async () => {
    const store = getLocalDatabase();

    await store.getSelectedContractId();
    await store.getSelectedContractId();

    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    expect(db.runAsync).toHaveBeenCalledWith(
        `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
      "schema_version",
      "10",
    );
    expect(db.runAsync.mock.calls.filter((call) => call[1] === "schema_version")).toHaveLength(1);
    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    expect(db.execAsync.mock.calls[0][0]).toBe("PRAGMA journal_mode = WAL;");
    expect(db.execAsync.mock.invocationCallOrder[0]).toBeLessThan(db.withTransactionAsync.mock.invocationCallOrder[0]);
    expect(__getLocalDatabaseDebugStateForTests()).toMatchObject({
      hasDatabase: true,
      hasDatabasePromise: true,
      hasMigrationPromise: false,
      migratedSchemaVersion: "10",
    });
  });

  it("keeps concurrent consumers behind the migration commit before publishing ready", async () => {
    let release!: () => void;
    const commit = new Promise<void>(resolve => { release = resolve; });
    db.withTransactionAsync.mockImplementationOnce(async (task: () => Promise<void>) => { await task(); await commit; });
    db.getFirstAsync.mockImplementation(async (sql: string) => sql.includes("FROM entity_records") ? {
      local_id: "local", server_id: null, owner_key: "org:A", contract_id: "contract", entity_type_id: "entity",
      display_name: "synthetic", values_json: '{"name":"synthetic"}', remote_updated_at: null,
      cached_at: "2026-11-25T12:00:00.000Z", sync_status: "pending_create",
    } : null);
    const store = getLocalDatabase();
    const opening = store.getSelectedContractId();
    await vi.waitFor(() => expect(db.runAsync.mock.calls.some(call => call[1] === "schema_version")).toBe(true));
    const writing = store.createLocalRecord({ ownerKey: "org:A", contractId: "contract", entityTypeId: "entity", localId: "local", clientRequestId: "same-request", values: { name: "synthetic" } });
    expect(getLocalDatabaseStorageState().status).toBe("initializing");
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    expect(db.runAsync.mock.calls.some(call => String(call[0]).includes("INSERT INTO entity_records"))).toBe(false);
    release(); await opening; await writing;
    expect(getLocalDatabaseStorageState().status).toBe("ready");
    expect(db.withTransactionAsync).toHaveBeenCalledTimes(2); // Migration, then the admitted save.
  });

  it("persists and reloads RECORDS opening history in an exact private scope", async () => {
    const store = getLocalDatabase();
    let storedValue: string | undefined;
    db.getFirstAsync.mockImplementation(async (sql: string) =>
      sql.includes("FROM app_metadata") && storedValue ? { value: storedValue } : null);
    db.runAsync.mockImplementation(async (sql: string, key?: string, value?: string) => {
      if (sql.includes("INSERT OR REPLACE INTO app_metadata") && parseLocalScopeKey(key ?? "", "records_opening_history") !== null) {
        storedValue = value;
      }
      return { changes: 1 };
    });

    await store.upsertRecordsOpeningMeasurement("org_secret:user_secret", "contract_secret", openingMeasurement());
    await expect(store.getRecordsOpeningHistory("org_secret:user_secret", "contract_secret")).resolves.toMatchObject([
      { appViewTitle: "Personas", id: "opening_1", result: "completed" },
    ]);

    const metadataWrite = db.runAsync.mock.calls.find((call) => parseLocalScopeKey(String(call[1]), "records_opening_history") !== null);
    expect(metadataWrite?.[1]).toBe(localScopeKey("records_opening_history", ["org_secret:user_secret", "contract_secret"]));
  });

  it("clears only the signed-out owner's RECORDS opening history", async () => {
    const store = getLocalDatabase();

    await store.clearRecordsOpeningHistory("org_secret:user_secret");

    expect(db.runAsync).toHaveBeenCalledWith(
      `DELETE FROM app_metadata WHERE substr(key, 1, length(?)) = ?`,
      localScopeKeyPrefix("records_opening_history", ["org_secret:user_secret"]),
      localScopeKeyPrefix("records_opening_history", ["org_secret:user_secret"]),
    );
    const prefix = db.runAsync.mock.calls.find((call) => String(call[0]).includes("substr(key"))?.[1];
    expect(prefix).toBe(localScopeKeyPrefix("records_opening_history", ["org_secret:user_secret"]));
  });

  it("isolates RECORDS opening histories by owner and contract", async () => {
    const store = getLocalDatabase();
    const metadata = new Map<string, string>();
    db.getFirstAsync.mockImplementation(async (sql: string, key?: string) =>
      sql.includes("FROM app_metadata") && key && metadata.has(key) ? { value: metadata.get(key) } : null);
    db.runAsync.mockImplementation(async (sql: string, key?: string, value?: string) => {
      if (sql.includes("INSERT OR REPLACE INTO app_metadata") && key && value) metadata.set(key, value);
      return { changes: 1 };
    });

    await store.upsertRecordsOpeningMeasurement("owner_a", "contract_1", openingMeasurement());
    await store.upsertRecordsOpeningMeasurement("owner_b", "contract_1", { ...openingMeasurement(), id: "opening_b" });
    await store.upsertRecordsOpeningMeasurement("owner_a", "contract_2", { ...openingMeasurement(), id: "opening_c2" });

    await expect(store.getRecordsOpeningHistory("owner_a", "contract_1")).resolves.toMatchObject([{ id: "opening_1" }]);
    await expect(store.getRecordsOpeningHistory("owner_b", "contract_1")).resolves.toMatchObject([{ id: "opening_b" }]);
    await expect(store.getRecordsOpeningHistory("owner_a", "contract_2")).resolves.toMatchObject([{ id: "opening_c2" }]);
  });

  it("does not restore RECORDS history when a queued write finishes after logout", async () => {
    const store = getLocalDatabase();
    const pendingRead = { resolve: null as ((value: null) => void) | null };
    db.getFirstAsync.mockImplementation((sql: string) => sql.includes("FROM app_metadata")
      ? new Promise<null>((resolve) => { pendingRead.resolve = resolve; })
      : Promise.resolve(null));

    const write = store.upsertRecordsOpeningMeasurement("org_1:user_1", "contract_1", openingMeasurement());
    await Promise.resolve();
    await store.clearRecordsOpeningHistory("org_1:user_1");
    pendingRead.resolve?.(null);
    await write;

    const historyWrites = db.runAsync.mock.calls.filter((call) =>
      String(call[0]).includes("INSERT OR REPLACE") && parseLocalScopeKey(String(call[1]), "records_opening_history") !== null);
    expect(historyWrites).toHaveLength(0);
  });

  it("closes the web SQLite handle on pagehide so a later runtime can reopen it", async () => {
    const listeners = new Map<string, (event: { persisted: boolean }) => void>();

    vi.stubGlobal("window", {
      addEventListener: vi.fn((eventName: string, listener: (event: { persisted: boolean }) => void) => {
        listeners.set(eventName, listener);
      }),
    });
    const store = getLocalDatabase();

    await store.getSelectedContractId();
    listeners.get("pagehide")?.({ persisted: false });
    await closeLocalDatabase();

    expect(db.closeAsync).toHaveBeenCalledOnce();
    expect(__getLocalDatabaseDebugStateForTests()).toMatchObject({
      hasDatabase: false,
      hasDatabasePromise: false,
      migratedSchemaVersion: null,
    });
  });

  it("does not close on cancelable beforeunload or BFCache suspension and can keep reading", async () => {
    const listeners = new Map<string, (event: { persisted: boolean }) => void>();
    vi.stubGlobal("window", { addEventListener: vi.fn((name, listener) => listeners.set(name, listener)) });
    const store = getLocalDatabase();
    await store.getSelectedContractId();

    expect(listeners.has("beforeunload")).toBe(false);
    listeners.get("pagehide")!({ persisted: true });
    await expect(store.getSelectedContractId()).resolves.toBeNull();
    expect(db.closeAsync).not.toHaveBeenCalled();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    expect(__getLocalDatabaseDebugStateForTests()).toMatchObject({ hasDatabase: true, hasClosePromise: false });
  });

  it("reloads only after admitted writes commit and close completes under the existing fence", async () => {
    const store=getLocalDatabase();await store.getSelectedContractId();
    const gate=deferred<void>(),close=deferred<void>(),order:string[]=[];
    db.withTransactionAsync.mockImplementationOnce(async(task:()=>Promise<void>)=>{await task();await gate.promise;order.push("committed");});
    db.closeAsync.mockImplementationOnce(async()=>{await close.promise;order.push("closed");});
    const write=store.markPendingOperationSyncing("synthetic-only");
    await vi.waitFor(()=>expect(store.getSQLiteCoordinatorDiagnostics().active).not.toBeNull());
    const reload=vi.fn(()=>{expect(__getLocalDatabaseDebugStateForTests().hasClosePromise).toBe(true);order.push("reload");});
    const updating=reloadApplicationAfterLocalWrites(reload);
    expect(reload).not.toHaveBeenCalled();gate.resolve();
    await vi.waitFor(()=>expect(db.closeAsync).toHaveBeenCalledOnce());expect(reload).not.toHaveBeenCalled();close.resolve();
    await Promise.all([write,updating]);expect(order).toEqual(["committed","closed","reload"]);expect(sqliteMock.deleteDatabaseAsync).not.toHaveBeenCalled();
  });

  it("drains active and waiting work before closing once and fences reads/retries until close resolves", async () => {
    const store = getLocalDatabase();
    await store.getSelectedContractId();
    const nextDb = createMockDatabase();
    sqliteMock.openDatabaseAsync.mockResolvedValue(nextDb);
    const active = deferred<void>(), close = deferred<void>();
    const order: string[] = [];
    db.withTransactionAsync.mockImplementationOnce(async (task: () => Promise<void>) => {
      order.push("transaction-start"); await task(); await active.promise; order.push("commit");
    });
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      // Claim reads belong to the active transaction; the metadata read is queued outside it.
      order.push(sql.includes("FROM pending_operations") ? "transaction-read" : "waiting-read");
      return null;
    });
    db.closeAsync.mockImplementation(async () => { order.push("close-start"); await close.promise; order.push("close-end"); });
    nextDb.getFirstAsync.mockImplementation(async () => { order.push("reopened-read"); return null; });
    const transaction = store.markPendingOperationSyncing("synthetic-operation");
    await vi.waitFor(() => expect(order).toContain("transaction-start"));
    const waiting = store.getSelectedContractId();
    await vi.waitFor(() => expect(store.getSQLiteCoordinatorDiagnostics().waitingTotal).toBe(1));
    const closing = closeLocalDatabase();
    expect(closeLocalDatabase()).toBe(closing);
    const readAfterCloseRequested = store.getSelectedContractId();
    const retryAfterCloseRequested = retryLocalDatabaseInitialization();
    expect(db.closeAsync).not.toHaveBeenCalled();
    active.resolve();
    await vi.waitFor(() => expect(db.closeAsync).toHaveBeenCalledOnce());
    expect(order.indexOf("transaction-read")).toBeLessThan(order.indexOf("commit"));
    expect(order.indexOf("commit")).toBeLessThan(order.indexOf("waiting-read"));
    expect(order.indexOf("waiting-read")).toBeLessThan(order.indexOf("close-start"));
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    expect(__getLocalDatabaseDebugStateForTests()).toMatchObject({ hasDatabase: true, hasClosePromise: true });
    close.resolve();
    await Promise.all([transaction, waiting, closing, readAfterCloseRequested, retryAfterCloseRequested]);
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
    expect(order.indexOf("close-end")).toBeLessThan(order.lastIndexOf("reopened-read"));
    expect(store.getSQLiteCoordinatorDiagnostics()).toMatchObject({ active: null, waitingTotal: 0 });
  });

  it("reacquires a retained facade when close falls between two SQL calls of one store method", async () => {
    const store = getLocalDatabase();
    await store.getSelectedContractId();
    const inserted = deferred<void>();
    db.runAsync.mockImplementationOnce(() => inserted.promise);
    const telemetry = store.markSyncPhase({ ownerKey: "owner_a", contractId: "contract", entityTypeId: "records", phase: "pushing" });
    await vi.waitFor(() => expect(store.getSQLiteCoordinatorDiagnostics().active).not.toBeNull());
    const closing = closeLocalDatabase();
    const nextDb = createMockDatabase();
    sqliteMock.openDatabaseAsync.mockResolvedValue(nextDb);
    inserted.resolve();
    await Promise.all([telemetry, closing]);
    expect(db.closeAsync).toHaveBeenCalledOnce();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
    expect(nextDb.runAsync.mock.calls.some(([sql]) => String(sql).includes("UPDATE sync_telemetry"))).toBe(true);
    expect(store.getSQLiteCoordinatorDiagnostics()).toMatchObject({ active: null, waitingTotal: 0 });
  });

  it("waits for an opening/migration before closing and never opens another handle during close", async () => {
    const opening = deferred<MockDatabase>();
    const close = deferred<void>();
    sqliteMock.openDatabaseAsync.mockReturnValueOnce(opening.promise);
    db.closeAsync.mockImplementation(() => close.promise);
    const first = getLocalDatabase().getSelectedContractId();
    const closing = closeLocalDatabase();
    const second = getLocalDatabase().getSelectedContractId();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    expect(db.closeAsync).not.toHaveBeenCalled();
    opening.resolve(db);
    await vi.waitFor(() => expect(db.closeAsync).toHaveBeenCalledOnce());
    expect(__getLocalDatabaseDebugStateForTests()).toMatchObject({ migratedSchemaVersion: "10", hasClosePromise: true });
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    close.resolve();
    await Promise.all([first, second, closing]);
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it("preserves an in-flight legacy coordinator tail when a refreshed facade adopts the new queue", async () => {
    const store = getLocalDatabase();
    await store.getSelectedContractId();
    const state = (globalThis as unknown as { __opcoClientLocalDatabaseState: { workQueue?: unknown; connectionOperationPromise: Promise<void> | null } }).__opcoClientLocalDatabaseState;
    const legacy = deferred<void>();
    state.workQueue = undefined;
    state.connectionOperationPromise = legacy.promise;
    db.getFirstAsync.mockClear();
    const read = store.getSelectedContractId();
    try {
      await vi.waitFor(() => expect(store.getSQLiteCoordinatorDiagnostics().waitingTotal).toBe(1));
      expect(db.getFirstAsync).not.toHaveBeenCalled();
    } finally { legacy.resolve(); }
    await read;
    expect(db.getFirstAsync).toHaveBeenCalledOnce();
  });

  it("continues the coordinator after a failed transaction and then performs the explicit close", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    const store = getLocalDatabase();
    await store.getSelectedContractId();
    const failure = new Error("synthetic rollback");
    const release = deferred<void>();
    db.withTransactionAsync.mockImplementationOnce(async () => { await release.promise; throw failure; });
    const transaction = store.markPendingOperationSyncing("synthetic-operation");
    const rejected = expect(transaction).rejects.toBe(failure);
    await vi.waitFor(() => expect(db.withTransactionAsync).toHaveBeenCalledOnce());
    const closing = closeLocalDatabase();
    release.resolve();
    await Promise.all([rejected, closing]);
    expect(db.closeAsync).toHaveBeenCalledOnce();
    await expect(store.getSelectedContractId()).resolves.toBeNull();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it.each(["open", "closed"])("quarantines a rejected close when the physical handle is %s", async (physical) => {
    const store = getLocalDatabase();
    await store.getSelectedContractId();
    const failure = new Error("synthetic close failure PRIVATE_SQL PRIVATE_VALUE PRIVATE_TOKEN");
    let physicallyClosed = false;
    db.closeAsync.mockImplementationOnce(async () => { physicallyClosed = physical === "closed"; throw failure; });
    const closes = Array.from({ length: 20 }, () => closeLocalDatabase());
    expect(closes.every(promise => promise === closes[0])).toBe(true);
    await Promise.all(closes.map(promise => expect(promise).rejects.toBe(failure)));
    expect(physicallyClosed).toBe(physical === "closed");
    db.getFirstAsync.mockClear();
    const writesBefore = db.runAsync.mock.calls.length;
    expect(__getLocalDatabaseDebugStateForTests()).toMatchObject({ hasDatabase: true, hasDatabasePromise: true, hasClosePromise: false });
    await expect(store.getSelectedContractId()).rejects.toMatchObject({ causeCode: "CLOSE_FAILED" });
    await expect(store.setSelectedContractId("do-not-replay")).rejects.toMatchObject({ causeCode: "CLOSE_FAILED" });
    await Promise.all(Array.from({ length: 20 }, () => expect(retryLocalDatabaseInitialization()).rejects.toMatchObject({ causeCode: "CLOSE_FAILED" })));
    await expect(closeLocalDatabase()).rejects.toMatchObject({ causeCode: "CLOSE_FAILED" });
    await expect(resetLocalDatabaseAfterConfirmation({ confirmed: true })).rejects.toMatchObject({ causeCode: "CLOSE_FAILED" });
    await expect(getLocalDatabaseRecoverySummary()).resolves.toMatchObject({ canCount: false });
    expect(db.getFirstAsync).not.toHaveBeenCalled();
    expect(db.runAsync).toHaveBeenCalledTimes(writesBefore);
    expect(db.closeAsync).toHaveBeenCalledOnce();
    expect(sqliteMock.deleteDatabaseAsync).not.toHaveBeenCalled();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    expect(getLocalDatabaseStorageState()).toMatchObject({ status: "unavailable", cause: "CLOSE_FAILED", destructiveRecoveryAvailable: false, technicalMessage: "SQLITE_CLOSE_OUTCOME_UNCONFIRMED" });
    expect(JSON.stringify(getLocalDatabaseStorageState())).not.toMatch(/PRIVATE/);
    expect(store.getSQLiteCoordinatorDiagnostics()).toMatchObject({ active: null, waitingTotal: 0 });
  });

  it("rejects readers waiting behind a failed close and does not reopen until a fresh runtime", async () => {
    const store = getLocalDatabase();
    await store.getSelectedContractId();
    const gate = deferred<void>(), failure = new Error("synthetic interrupted close");
    db.closeAsync.mockImplementationOnce(async () => { await gate.promise; throw failure; });
    const close = closeLocalDatabase();
    const rejectedClose = expect(close).rejects.toBe(failure);
    await vi.waitFor(() => expect(db.closeAsync).toHaveBeenCalledOnce());
    const reads = Array.from({ length: 10 }, () => expect(store.getSelectedContractId()).rejects.toMatchObject({ causeCode: "CLOSE_FAILED" }));
    const recovering = expect(retryLocalDatabaseInitialization()).rejects.toMatchObject({ causeCode: "CLOSE_FAILED" });
    gate.resolve();
    await Promise.all([rejectedClose, recovering, ...reads]);
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    // Model a new document only. Actual document/OPFS persistence is tested in Chromium.
    __resetLocalDatabaseForTests();
    sqliteMock.openDatabaseAsync.mockRejectedValueOnce(new Error("synthetic reopen failure"));
    await expect(store.getSelectedContractId()).rejects.toMatchObject({ causeCode: "OPEN_FAILED" });
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
    await retryLocalDatabaseInitialization();
    await expect(store.getSelectedContractId()).resolves.toBeNull();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(3);
    expect(sqliteMock.deleteDatabaseAsync).not.toHaveBeenCalled();
  });

  it("does not reopen for recovery diagnostics or reads while confirmed deletion is still in progress", async () => {
    await getLocalDatabase().getSelectedContractId();
    const deleting = deferred<void>();
    sqliteMock.deleteDatabaseAsync.mockReturnValueOnce(deleting.promise);
    const resetting = resetLocalDatabaseAfterConfirmation({ confirmed: true });
    await vi.waitFor(() => expect(sqliteMock.deleteDatabaseAsync).toHaveBeenCalledOnce());
    const summary = getLocalDatabaseRecoverySummary();
    const read = getLocalDatabase().getSelectedContractId();
    await Promise.resolve();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
    deleting.resolve();
    await Promise.all([resetting, summary, read]);
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it("restores sync telemetry by owner and contract", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM sync_telemetry")) {
        return {
          contract_id: "contract_1",
          entity_type_id: "entity_1",
          last_full_refresh_completed_at: "2026-08-24T10:03:00.000Z",
          last_push_completed_at: "2026-08-24T10:02:00.000Z",
          last_reconcile_completed_at: "2026-08-24T10:04:00.000Z",
          last_successful_sync_at: "2026-08-24T10:04:00.000Z",
          last_sync_attempt_at: "2026-08-24T10:01:00.000Z",
          last_sync_error_at: null,
          last_sync_error_code: null,
          last_sync_error_phase: null,
          owner_key: "org_1:user_1",
          sync_phase: "idle",
        };
      }

      return null;
    });
    const store = getLocalDatabase();

    await expect(store.getSyncTelemetry({ contractId: "contract_1", entityTypeId: "entity_1", ownerKey: "org_1:user_1" })).resolves.toMatchObject({
      entityTypeId: "entity_1",
      lastSuccessfulSyncAt: "2026-08-24T10:04:00.000Z",
      ownerKey: "org_1:user_1",
      syncPhase: "idle",
    });
  });

  it("persists the last STATE_UPDATE diagnostics telemetry with an exact private metadata key", async () => {
    const store = getLocalDatabase();

    await store.setStateUpdateSyncDiagnosticsTelemetry("org_1:user_1", {
      currentConnectivity: {
        status: "online",
        updatedAt: "2026-08-27T10:00:00.000Z",
      },
      lastReconnect: {
        detected: true,
        detectedAt: "2026-08-27T10:00:00.000Z",
        previousConnectivityStatus: "offline",
        resultingConnectivityStatus: "online",
      },
      lastStateUpdateActivity: null,
      lastStateUpdateSync: {
        completedAt: "2026-08-27T10:00:02.000Z",
        lastRequestDiagnostics: {
          abortControllerTriggered: true,
          fetchResolvedAt: null,
          httpStatus: null,
          pathTemplate: "/api/v1/contracts/:contractId/views/:appViewId/workflow/state-update",
          requestCompletedAt: "2026-08-27T10:00:12.000Z",
          requestDurationMs: 12000,
          requestStartedAt: "2026-08-27T10:00:00.000Z",
          responseBodyStartedAt: null,
          responseParsedAt: null,
          responseStarted: false,
          timeoutMs: 12000,
        },
        operationsAttempted: 1,
        operationsCompleted: 1,
        operationsFailed: 0,
        operationsSelected: 1,
        reconciledAfterTimeout: true,
        result: "reconciled_success",
        startedAt: "2026-08-27T10:00:00.000Z",
        syncRunId: "sync_reconnect_1",
        timeoutOccurred: true,
        trigger: "reconnect",
      },
      lastVisibleErrorEvent: null,
    });

    expect(db.runAsync).toHaveBeenCalledWith(
      `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
      localScopeKey("state_update_sync_diagnostics", ["org_1:user_1"]),
      expect.stringContaining('"result":"reconciled_success"'),
    );
    expect(db.runAsync.mock.calls.some((call) => call[1] === "state_update_sync_diagnostics:org_1:user_1")).toBe(false);
  });

  it("persists offline preparation diagnostics with an exact private metadata key", async () => {
    const store = getLocalDatabase();

    await store.setOfflinePreparationDiagnostics("org_1:user_1", {
      appViews: {
        completed: 1,
        failed: 0,
        running: 0,
        total: 1,
      },
      lastAppView: null,
      prewarmCompletedAt: "2026-08-30T10:00:02.000Z",
      prewarmDurationMs: 2000,
      prewarmStartedAt: "2026-08-30T10:00:00.000Z",
      slow: false,
      slowestStages: [],
      status: "completed",
    });

    expect(db.runAsync).toHaveBeenCalledWith(
      `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
      localScopeKey("offline_preparation_diagnostics", ["org_1:user_1"]),
      expect.stringContaining('"status":"completed"'),
    );
    expect(db.runAsync.mock.calls.some((call) => call[1] === "offline_preparation_diagnostics:org_1:user_1")).toBe(false);
  });

  it("persists Attendance day snapshot hydration by scoped metadata", async () => {
    const store = getLocalDatabase();

    await store.markAttendanceDaySnapshotHydrated({
      appViewId: "view_attendance",
      contractId: "contract_1",
      date: "2026-08-31",
      ownerKey: "org_1:user_1",
      refreshedAt: "2026-08-31T12:00:00.000Z",
      targetEntityTypeId: "entity_attendance",
    });

    const metadataCall = db.runAsync.mock.calls.find(
      (call) => call[0] === `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)` &&
        typeof call[1] === "string" &&
        parseLocalScopeKey(call[1], "attendance_day_snapshot_hydration") !== null,
    );

    expect(metadataCall?.[1]).toBe(localScopeKey("attendance_day_snapshot_hydration", ["org_1:user_1", "contract_1", "view_attendance", "entity_attendance", "2026-08-31"]));
    expect(JSON.parse(String(metadataCall?.[2]))).toEqual({
      lastSuccessfulRefreshAt: "2026-08-31T12:00:00.000Z",
    });
  });

  it("hydrates Attendance day snapshot metadata from app_metadata", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM app_metadata")) {
        return {
          value: JSON.stringify({
            lastSuccessfulRefreshAt: "2026-08-31T12:00:00.000Z",
          }),
        };
      }

      return null;
    });

    await expect(getLocalDatabase().getAttendanceDaySnapshotHydration({
      appViewId: "view_attendance",
      contractId: "contract_1",
      date: "2026-08-31",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "entity_attendance",
    })).resolves.toEqual({
      lastSuccessfulRefreshAt: "2026-08-31T12:00:00.000Z",
    });
  });

  it("persists STATE_UPDATE snapshot coverage by owner, contract, AppView, target, and logical date", async () => {
    const store = getLocalDatabase();

    await store.markStateUpdateSnapshotCoverage({
      appViewId: "view_versioning",
      contractId: "contract_1",
      date: "2026-10-02T00:00:00.000Z",
      ownerKey: "org_1:user_1",
      pagination: { hasMore: false, page: 1, pageSize: 20, total: 0 },
      refreshedAt: "2026-10-02T12:00:00.000Z",
      targetEntityTypeId: "versions",
    });

    const metadataCall = db.runAsync.mock.calls.find(
      (call) => call[0].startsWith(`INSERT INTO app_metadata (key, value) VALUES (?, ?)` ) &&
        typeof call[1] === "string" &&
        parseLocalScopeKey(call[1], "state_update_snapshot_coverage") !== null,
    );
    expect(metadataCall?.[1]).toBe(localScopeKey("state_update_snapshot_coverage", ["org_1:user_1", "contract_1", "view_versioning", "versions", "2026-10-02", null]));
    expect(JSON.parse(String(metadataCall?.[2]))).toEqual({
      downloadedThroughPage: 1,
      lastSuccessfulRefreshAt: "2026-10-02T12:00:00.000Z",
      pageSize: 20,
      status: "complete",
      total: 0,
    });
  });

  it("keeps non-contiguous STATE_UPDATE coverage partial", async () => {
    const store = getLocalDatabase();

    await store.markStateUpdateSnapshotCoverage({
      appViewId: "view_versioning",
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      pagination: { hasMore: false, page: 3, pageSize: 20, total: 41 },
      targetEntityTypeId: "versions",
    });

    const metadataCall = db.runAsync.mock.calls.find(
      (call) => typeof call[1] === "string" && parseLocalScopeKey(call[1], "state_update_snapshot_coverage") !== null,
    );
    expect(JSON.parse(String(metadataCall?.[2]))).toMatchObject({
      downloadedThroughPage: 0,
      status: "partial",
      total: 41,
    });
  });

  it("isolates STATE_UPDATE coverage metadata between AppViews", async () => {
    const store = getLocalDatabase();
    const shared = {
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      pagination: { hasMore: false, page: 1, pageSize: 20, total: 0 },
      targetEntityTypeId: "versions",
    };

    await store.markStateUpdateSnapshotCoverage({ ...shared, appViewId: "view_a" });
    await store.markStateUpdateSnapshotCoverage({ ...shared, appViewId: "view_b" });

    const keys = db.runAsync.mock.calls
      .map((call) => call[1])
      .filter((key): key is string => typeof key === "string" && parseLocalScopeKey(key, "state_update_snapshot_coverage") !== null);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("hydrates offline preparation diagnostics from app_metadata", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM app_metadata")) {
        return {
          value: JSON.stringify({
            appViews: {
              completed: 1,
              failed: 0,
              running: 0,
              total: 1,
            },
            lastAppView: {
              appViewCompletedAt: "2026-08-30T10:00:02.000Z",
              appViewStartedAt: "2026-08-30T10:00:00.000Z",
              appViewType: "RECORDS",
              durationMs: 2000,
              errorCode: null,
              fingerprint: "fp_12345678",
              result: "success",
              slow: false,
              stage: "sqlite_write",
              workflowKey: null,
            },
            prewarmCompletedAt: "2026-08-30T10:00:02.000Z",
            prewarmDurationMs: 2000,
            prewarmStartedAt: "2026-08-30T10:00:00.000Z",
            slow: false,
            slowestStages: [{
              completedAt: "2026-08-30T10:00:01.000Z",
              durationMs: 1000,
              result: "success",
              stage: "definition_load",
              startedAt: "2026-08-30T10:00:00.000Z",
            }],
            status: "completed",
          }),
        };
      }

      return null;
    });
    const store = getLocalDatabase();

    await expect(store.getOfflinePreparationDiagnostics("org_1:user_1")).resolves.toMatchObject({
      appViews: {
        completed: 1,
        failed: 0,
        running: 0,
        total: 1,
      },
      lastAppView: {
        fingerprint: "fp_12345678",
      },
      slowestStages: [{
        stage: "definition_load",
      }],
      status: "completed",
    });
  });

  it("hydrates persisted STATE_UPDATE diagnostics telemetry from app_metadata", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM app_metadata")) {
        return {
          value: JSON.stringify({
            currentConnectivity: { status: "online", updatedAt: "2026-08-27T10:00:03.000Z" },
            lastReconnect: {
              detected: false,
              detectedAt: "2026-08-27T10:00:00.000Z",
              previousConnectivityStatus: "unknown",
              resultingConnectivityStatus: "online",
            },
            lastReconnectPreflight: {
              authDecision: "token_valid",
              authRefreshCompletedAt: null,
              authRefreshStartedAt: null,
              completedAt: "2026-08-27T10:00:02.500Z",
              countPendingOperationsCount: 0,
              countPendingOperationsDurationMs: 12,
              debounceCompletedAt: "2026-08-27T10:00:00.300Z",
              debounceDurationMs: 300,
              debounceStartedAt: "2026-08-27T10:00:00.000Z",
              listPendingStateUpdateOperationsCount: 1,
              listPendingStateUpdateOperationsDurationMs: 18,
              readinessAttempts: 2,
              readinessCompletedAt: "2026-08-27T10:00:02.500Z",
              readinessConfirmedAt: "2026-08-27T10:00:02.500Z",
              readinessDurationMs: 2200,
              readinessStartedAt: "2026-08-27T10:00:00.300Z",
              reconnectDetectedAt: "2026-08-27T10:00:00.000Z",
              runSyncStartedAt: "2026-08-27T10:00:00.300Z",
              scopeCheckAfterReadiness: "current",
              shouldSyncCompletedAt: "2026-08-27T10:00:00.320Z",
              shouldSyncDurationMs: 20,
              shouldSyncResult: true,
              shouldSyncStartedAt: "2026-08-27T10:00:00.300Z",
              syncPendingWorkCompletedAt: "2026-08-27T10:00:02.900Z",
              syncPendingWorkStartedAt: "2026-08-27T10:00:02.600Z",
              syncRunId: "sync_unknown_1",
              trigger: "unknown-to-online",
            },
            lastStateUpdateSync: {
              completedAt: "2026-08-27T10:00:02.000Z",
              lastRequestDiagnostics: {
                abortControllerTriggered: false,
                attemptNumber: 2,
                fetchResolvedAt: "2026-08-27T10:00:01.000Z",
                httpStatus: 200,
                pathTemplate: "/api/v1/contracts/:contractId/views/:appViewId/workflow/state-update",
                requestCompletedAt: "2026-08-27T10:00:02.000Z",
                requestDurationMs: 2000,
                requestStartedAt: "2026-08-27T10:00:00.000Z",
                responseBodyStartedAt: "2026-08-27T10:00:01.000Z",
                responseParsedAt: "2026-08-27T10:00:02.000Z",
                responseStarted: true,
                timeoutMs: 12000,
              },
              operationsAttempted: 1,
              operationsCompleted: 1,
              operationsFailed: 0,
              operationsSelected: 1,
              reconciledAfterTimeout: false,
              result: "success",
              startedAt: "2026-08-27T10:00:00.000Z",
              syncRunId: "sync_unknown_1",
              timeoutOccurred: false,
              trigger: "unknown-to-online",
            },
            reconnectRunHistory: [
              {
                authDecision: "token_valid",
                authRefreshCompletedAt: null,
                authRefreshStartedAt: null,
                completedAt: "2026-08-27T10:00:02.500Z",
                countPendingOperationsCount: 0,
                countPendingOperationsDurationMs: 12,
                debounceCompletedAt: "2026-08-27T10:00:00.300Z",
                debounceDurationMs: 300,
                debounceStartedAt: "2026-08-27T10:00:00.000Z",
                listPendingStateUpdateOperationsCount: 1,
                listPendingStateUpdateOperationsDurationMs: 18,
                readinessAttempts: 2,
                readinessCompletedAt: "2026-08-27T10:00:02.500Z",
                readinessConfirmedAt: "2026-08-27T10:00:02.500Z",
                readinessDurationMs: 2200,
                readinessStartedAt: "2026-08-27T10:00:00.300Z",
                reconnectDetectedAt: "2026-08-27T10:00:00.000Z",
                runSyncStartedAt: "2026-08-27T10:00:00.300Z",
                scopeCheckAfterReadiness: "current",
                shouldSyncCompletedAt: "2026-08-27T10:00:00.320Z",
                shouldSyncDurationMs: 20,
                shouldSyncResult: true,
                shouldSyncStartedAt: "2026-08-27T10:00:00.300Z",
                syncPendingWorkCompletedAt: "2026-08-27T10:00:02.900Z",
                syncPendingWorkStartedAt: "2026-08-27T10:00:02.600Z",
                syncRunId: "sync_unknown_1",
                trigger: "unknown-to-online",
              },
            ],
          }),
        };
      }

      return null;
    });
    const store = getLocalDatabase();

    await expect(store.getStateUpdateSyncDiagnosticsTelemetry("org_1:user_1")).resolves.toMatchObject({
      currentConnectivity: { status: "online" },
      lastReconnect: { detected: true, previousConnectivityStatus: "unknown", resultingConnectivityStatus: "online" },
      lastReconnectPreflight: {
        authDecision: "token_valid",
        countPendingOperationsCount: 0,
        debounceDurationMs: 300,
        listPendingStateUpdateOperationsCount: 1,
        readinessAttempts: 2,
        readinessConfirmedAt: "2026-08-27T10:00:02.500Z",
        scopeCheckAfterReadiness: "current",
        shouldSyncDurationMs: 20,
        syncPendingWorkCompletedAt: "2026-08-27T10:00:02.900Z",
        syncPendingWorkStartedAt: "2026-08-27T10:00:02.600Z",
        syncRunId: "sync_unknown_1",
      },
      lastStateUpdateActivity: null,
      lastStateUpdateSync: {
        lastRequestDiagnostics: { attemptNumber: 2, httpStatus: 200, requestDurationMs: 2000 },
        operationsCompleted: 1,
        result: "success",
        syncRunId: "sync_unknown_1",
        timeoutOccurred: false,
        trigger: "unknown-to-online",
      },
      lastVisibleErrorEvent: null,
      reconnectRunHistory: [
        expect.objectContaining({
          readinessConfirmedAt: "2026-08-27T10:00:02.500Z",
          syncPendingWorkStartedAt: "2026-08-27T10:00:02.600Z",
          syncRunId: "sync_unknown_1",
        }),
      ],
    });
  });

  it("hydrates terminal readiness activity results from app_metadata", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM app_metadata")) {
        return {
          value: JSON.stringify({
            currentConnectivity: { status: "online", updatedAt: "2026-08-29T10:00:03.000Z" },
            lastReconnect: {
              detected: true,
              detectedAt: "2026-08-29T10:00:00.000Z",
              previousConnectivityStatus: "unknown",
              resultingConnectivityStatus: "online",
            },
            lastStateUpdateActivity: {
              completedAt: "2026-08-29T10:00:01.000Z",
              lastRequestDiagnostics: null,
              operationsCompleted: 0,
              operationsFailed: 0,
              result: "interrupted",
              startedAt: "2026-08-29T10:00:00.000Z",
              syncRunId: "sync_interrupted_ready",
              timeoutOccurred: false,
              trigger: "ready_check",
              type: "ready_check",
            },
          }),
        };
      }

      return null;
    });

    await expect(getLocalDatabase().getStateUpdateSyncDiagnosticsTelemetry("org_1:user_1")).resolves.toMatchObject({
      lastStateUpdateActivity: {
        result: "interrupted",
        syncRunId: "sync_interrupted_ready",
        type: "ready_check",
      },
    });
  });

  it("hydrates bounded STATE_UPDATE request history without raw owner ids in diagnostic values", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM app_metadata")) {
        return {
          value: JSON.stringify({
            currentConnectivity: { status: "online", updatedAt: "2026-08-29T10:00:03.000Z" },
            lastReconnect: {
              detectedAt: "2026-08-29T10:00:00.000Z",
              previousConnectivityStatus: "offline",
              resultingConnectivityStatus: "online",
            },
            lastStateUpdateActivity: null,
            lastStateUpdateSync: null,
            lastVisibleErrorEvent: null,
            requestHistory: [{
              abortControllerTriggered: false,
              diagnosticOperation: "SAVE",
              diagnosticRequestId: "opco_diag_123",
              fetchResolvedAt: "2026-08-29T10:00:01.000Z",
              httpStatus: 200,
              interpretation: "success",
              method: "POST",
              pathTemplate: "/api/v1/contracts/:contractId/views/:appViewId/workflow/state-update",
              requestCompletedAt: "2026-08-29T10:00:02.000Z",
              requestDurationMs: 2000,
              requestStartedAt: "2026-08-29T10:00:00.000Z",
              responseBodyStartedAt: "2026-08-29T10:00:01.000Z",
              responseParsedAt: "2026-08-29T10:00:02.000Z",
              responseRequestId: "opco_diag_123",
              responseStarted: true,
              serverTiming: [{ durationMs: 1500, name: "total" }],
              timeoutMs: 12000,
            }],
          }),
        };
      }

      return null;
    });
    const store = getLocalDatabase();

    const telemetry = await store.getStateUpdateSyncDiagnosticsTelemetry("org_1:user_1");

    expect(telemetry?.requestHistory).toEqual([
      expect.objectContaining({
        diagnosticOperation: "SAVE",
        diagnosticRequestId: "opco_diag_123",
        interpretation: "success",
        serverTiming: [expect.objectContaining({ durationMs: 1500, name: "total" })],
      }),
    ]);
    expect(db.getFirstAsync).toHaveBeenCalledWith(
      expect.stringContaining("FROM app_metadata"),
      localScopeKey("state_update_sync_diagnostics", ["org_1:user_1"]),
    );
  });

  it("hydrates the same 50 most recent STATE_UPDATE request history events persisted by writes", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM app_metadata")) {
        return {
          value: JSON.stringify({
            currentConnectivity: { status: "online", updatedAt: "2026-08-29T10:00:03.000Z" },
            lastReconnect: {
              detectedAt: "2026-08-29T10:00:00.000Z",
              previousConnectivityStatus: "offline",
              resultingConnectivityStatus: "online",
            },
            lastStateUpdateActivity: null,
            lastStateUpdateSync: null,
            lastVisibleErrorEvent: null,
            requestHistory: Array.from({ length: STATE_UPDATE_REQUEST_HISTORY_LIMIT + 1 }, (_, index) => stateUpdateRequestHistoryEvent({
              diagnosticRequestId: `opco_diag_${index + 1}`,
              requestCompletedAt: `2026-08-29T10:${String(index + 1).padStart(2, "0")}:00.000Z`,
              requestStartedAt: `2026-08-29T10:${String(index + 1).padStart(2, "0")}:00.000Z`,
            })),
          }),
        };
      }

      return null;
    });

    const telemetry = await getLocalDatabase().getStateUpdateSyncDiagnosticsTelemetry("org_1:user_1");

    expect(telemetry?.requestHistory).toHaveLength(STATE_UPDATE_REQUEST_HISTORY_LIMIT);
    expect(telemetry?.requestHistory?.[0]?.diagnosticRequestId).toBe("opco_diag_2");
    expect(telemetry?.requestHistory?.at(-1)?.diagnosticRequestId).toBe("opco_diag_51");
  });

  it("persists the last visible STATE_UPDATE UI error with the same exact private owner scope", async () => {
    db.getFirstAsync.mockResolvedValueOnce(null);
    const store = getLocalDatabase();

    await store.recordStateUpdateVisibleErrorEvent("org_1:user_1", {
      clearedAt: null,
      durationMs: 12000,
      errorCode: "OpcoNetworkError",
      httpStatus: null,
      method: "GET",
      occurredAt: "2026-08-28T11:00:00.000Z",
      operation: "refresh",
      pathTemplate: "/api/v1/contracts/:contractId/views/:appViewId/workflow/attendance",
      resolution: "unresolved",
      syncRunId: "sync_reconnect_1",
      timeoutOccurred: true,
    });

    const write = db.runAsync.mock.calls.find((call) =>
      call[0] === `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)` &&
      parseLocalScopeKey(String(call[1]), "state_update_sync_diagnostics") !== null,
    );

    expect(write?.[1]).toEqual(localScopeKey("state_update_sync_diagnostics", ["org_1:user_1"]));
    expect(write?.[1]).not.toBe("state_update_sync_diagnostics:org_1:user_1");
    expect(write?.[2]).toEqual(expect.stringContaining('"lastVisibleErrorEvent"'));
    expect(write?.[2]).toEqual(expect.stringContaining('"operation":"refresh"'));
    expect(write?.[2]).not.toEqual(expect.stringContaining("org_1:user_1"));
  });

  it("persists the last session termination diagnostics without raw owner ids in diagnostic values", async () => {
    db.getFirstAsync.mockResolvedValueOnce(null);
    const store = getLocalDatabase();

    await store.recordStateUpdateSessionTermination("org_1:user_1", {
      errorCode: "REFRESH_TOKEN_EXPIRED",
      reason: "refresh_invalid",
      requestId: "opco_diag_refresh",
      source: "AUTH_REFRESH",
      timestamp: "2026-08-29T10:00:00.000Z",
    });

    const write = db.runAsync.mock.calls.find((call) =>
      call[0] === `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)` &&
      parseLocalScopeKey(String(call[1]), "state_update_sync_diagnostics") !== null,
    );

    expect(write?.[1]).toEqual(localScopeKey("state_update_sync_diagnostics", ["org_1:user_1"]));
    expect(write?.[2]).toEqual(expect.stringContaining('"lastSessionTermination"'));
    expect(write?.[2]).toEqual(expect.stringContaining('"source":"AUTH_REFRESH"'));
    expect(write?.[2]).toEqual(expect.stringContaining('"errorCode":"REFRESH_TOKEN_EXPIRED"'));
    expect(write?.[2]).not.toEqual(expect.stringContaining("org_1:user_1"));
  });

  it("persists attendance context selections by owner, contract, app view, and field id", async () => {
    const store = getLocalDatabase();

    await store.setAttendanceContextSelection("org_1:user_1", "contract_1", "view_attendance", "shift_field", "shift_day");

    const write = db.runAsync.mock.calls.find((call) =>
      call[0] === `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)` &&
      parseLocalScopeKey(String(call[1]), "attendance_context_selection") !== null,
    );

    expect(write?.[1]).toEqual(localScopeKey("attendance_context_selection", ["org_1:user_1", "contract_1", "view_attendance", "shift_field"]));
    expect(parseLocalScopeKey(String(write?.[1]), "attendance_context_selection")?.[0]).toBe("org_1:user_1");
    expect(write?.[2]).toBe("shift_day");

    db.getFirstAsync.mockResolvedValueOnce({ value: "shift_day" });
    await expect(store.getAttendanceContextSelection("org_1:user_1", "contract_1", "view_attendance", "shift_field"))
      .resolves.toBe("shift_day");

    await store.setAttendanceContextSelection("org_1:user_1", "contract_1", "view_attendance", "shift_field", null);
    expect(db.runAsync).toHaveBeenCalledWith(
      `DELETE FROM app_metadata WHERE key = ?`,
      localScopeKey("attendance_context_selection", ["org_1:user_1", "contract_1", "view_attendance", "shift_field"]),
    );
  });

  it("resolves the last visible STATE_UPDATE UI error without deleting the historical event", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM app_metadata")) {
        return {
          value: JSON.stringify({
            currentConnectivity: { status: "online", updatedAt: "2026-08-28T11:00:00.000Z" },
            lastReconnect: {
              detected: true,
              detectedAt: "2026-08-28T11:00:00.000Z",
              previousConnectivityStatus: "offline",
              resultingConnectivityStatus: "online",
            },
            lastStateUpdateActivity: null,
            lastStateUpdateSync: null,
            lastVisibleErrorEvent: {
              clearedAt: null,
              durationMs: 12000,
              errorCode: "OpcoNetworkError",
              httpStatus: null,
              method: "GET",
              occurredAt: "2026-08-28T11:00:01.000Z",
              operation: "refresh",
              pathTemplate: "/api/v1/contracts/:contractId/views/:appViewId/workflow/attendance",
              resolution: "unresolved",
              syncRunId: "sync_reconnect_1",
              timeoutOccurred: true,
            },
          }),
        };
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.resolveStateUpdateVisibleErrorEvent("org_1:user_1", "cleared_after_success");

    const diagnosticsWrites = db.runAsync.mock.calls.filter((call) =>
      call[0] === `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)` &&
      parseLocalScopeKey(String(call[1]), "state_update_sync_diagnostics") !== null,
    );
    const telemetry = JSON.parse(String(diagnosticsWrites[diagnosticsWrites.length - 1]?.[2]));

    expect(telemetry.lastVisibleErrorEvent).toMatchObject({
      operation: "refresh",
      resolution: "cleared_after_success",
      timeoutOccurred: true,
    });
    expect(telemetry.lastVisibleErrorEvent.clearedAt).toEqual(expect.any(String));
  });

  it("shares the same SQLite singleton when UI reads and reconnect sync reads run together", async () => {
    const store = getLocalDatabase();

    await Promise.all([
      store.listCachedRecords({
        contractId: "contract_1",
        entityTypeId: "entity_1",
        ownerKey: "org_1:user_1",
      }),
      store.listPendingOperations("org_1:user_1"),
    ]);

    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledOnce();
  });

  it("filters cached records by populated fieldId before paginating and sorts by date fieldId", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return [
          recordsEntityRecordRow({
            display_name: "Equipo antiguo",
            local_id: "record_old",
            server_id: "record_old",
            values_json: JSON.stringify({
              estado: "vigente",
              fecha_estado: "2026-08-01",
            }),
          }),
          recordsEntityRecordRow({
            display_name: "Equipo sin estado",
            local_id: "record_empty",
            server_id: "record_empty",
            values_json: JSON.stringify({
              estado: "",
              fecha_estado: "2026-09-03",
            }),
          }),
          recordsEntityRecordRow({
            display_name: "Equipo nuevo",
            local_id: "record_new",
            server_id: "record_new",
            values_json: JSON.stringify({
              estado: "revision",
              fecha_estado: "2026-09-02",
            }),
          }),
        ];
      }

      return [];
    });
    const store = getLocalDatabase();

    const result = await store.listCachedRecords({
      contractId: "contract_1",
      direction: "desc",
      entityTypeId: "entity_1",
      fieldIdHasValue: "field_status",
      fields: [
        { id: "field_status", key: "estado", name: "Estado", required: false, type: "SELECT" },
        { id: "field_date", key: "fecha_estado", name: "Fecha estado", required: false, type: "DATE" },
      ],
      ownerKey: "org_1:user_1",
      page: 1,
      pageSize: 1,
      sort: "fieldId:field_date",
    });

    expect(result.pagination).toMatchObject({
      page: 1,
      pageSize: 1,
      total: 2,
      totalPages: 2,
    });
    expect(result.records.map((record) => record.id)).toEqual(["record_new"]);
  });

  it("lists durable failed RECORDS operations for global diagnostics", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations") && sql.includes("entity_records.sync_status = 'failed'")) {
        return [
          {
            attempts: 2,
            entity_type_id: "entity_people_abcdef",
            last_error_code: "VALIDATION_ERROR",
            last_error_message: "Nombre requerido.",
            local_record_id: "local_record_123456",
            operation: "UPDATE",
            payload_json: JSON.stringify({
              lastErrorDetails: {
                relationDiagnostics: {
                  fields: [
                    {
                      fieldId: "field_cargo_full",
                      fieldName: "Cargo",
                      issues: [
                        {
                          cause: "REFERENCE_NOT_FOUND",
                          fieldId: "field_cargo_full",
                          fieldName: "Cargo",
                          relatedEntityTypeId: "entity_cargo_full",
                          relatedEntityTypeName: "Cargos",
                          targetRecordId: "cargo_missing_full",
                        },
                      ],
                      relatedEntityTypeId: "entity_cargo_full",
                      relatedEntityTypeName: "Cargos",
                      submittedRecordIds: ["cargo_missing_full"],
                    },
                  ],
                },
              },
              lastErrorHttpStatus: 400,
              values: { cargo: "cargo_missing_full" },
            }),
            record_sync_error_code: "VALIDATION_ERROR",
            record_sync_error_message: "Nombre requerido.",
            record_sync_status: "failed",
            server_record_id: "server_record_654321",
            updated_at: "2026-09-02T12:00:00.000Z",
          },
        ];
      }

      return [];
    });
    const store = getLocalDatabase();

    const operations = await store.listFailedRecordOperations({
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
    });

    expect(operations).toEqual([
      {
        entityTypeId: "entity_people_abcdef",
        hasStructuredDetails: true,
        lastErrorCode: "VALIDATION_ERROR",
        lastErrorDetails: {
          entityTypeId: null,
          fields: [
            {
              expectedType: "RELATION_TARGET_RECORD",
              fieldId: "field_cargo_full",
              fieldLabel: "Cargo",
              fieldType: "RELATION",
              messages: ["cargo_missing_full: REFERENCE_NOT_FOUND"],
              rejectedValue: ["cargo_missing_full"],
              relatedEntityTypeId: "entity_cargo_full",
              relatedEntityTypeName: "Cargos",
              relationIssues: [
                {
                  actualEntityTypeId: null,
                  actualEntityTypeName: null,
                  cause: "REFERENCE_NOT_FOUND",
                  fieldId: "field_cargo_full",
                  fieldName: "Cargo",
                  relatedEntityTypeId: "entity_cargo_full",
                  relatedEntityTypeName: "Cargos",
                  targetRecordId: "cargo_missing_full",
                },
              ],
              source: "relation",
              submittedRecordIds: ["cargo_missing_full"],
            },
          ],
        },
        lastHttpStatus: 400,
        lastErrorMessage: "Nombre requerido.",
        localRecordId: "local_record_123456",
        manualRetryToken: "records:local_record_123456",
        manualRetryable: true,
        operation: "UPDATE",
        retryCount: 2,
        serverRecordId: "server_record_654321",
        syncErrorCode: "VALIDATION_ERROR",
        syncErrorMessage: "Nombre requerido.",
        syncStatus: "failed",
        updatedAt: "2026-09-02T12:00:00.000Z",
      },
    ]);
    expect(db.getAllAsync).toHaveBeenCalledWith(expect.stringContaining("pending_operations.operation IN ('CREATE', 'UPDATE')"), "org_1:user_1", "contract_1", 5);
  });

  it("notifies Home availability listeners when RECORDS full refresh telemetry becomes ready", async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeLocalDatabaseCacheChanges(listener);
    const store = getLocalDatabase();

    await store.markSyncPhaseCompleted({
      contractId: "contract_1",
      entityTypeId: "entity_1",
      ownerKey: "org_1:user_1",
      phase: "reconciling",
    });

    expect(listener).toHaveBeenCalledOnce();

    unsubscribe();
  });

  it("notifies Home availability listeners when Attendance moves from none to partial or complete", async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeLocalDatabaseCacheChanges(listener);
    const store = getLocalDatabase();

    await store.markAttendanceDaySnapshotHydrated({
      appViewId: "attendance_view_1",
      contractId: "contract_1",
      date: "2026-08-26",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    await store.markAttendanceDaySnapshotHydrated({
      appViewId: "attendance_view_1",
      contractId: "contract_1",
      date: "2026-08-27",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
  });

  it("stops notifying Home availability listeners after unsubscribe", async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeLocalDatabaseCacheChanges(listener);
    const store = getLocalDatabase();

    unsubscribe();
    await store.markAttendanceDaySnapshotHydrated({
      appViewId: "attendance_view_1",
      contractId: "contract_1",
      date: "2026-08-26",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    expect(listener).not.toHaveBeenCalled();
  });

  it("returns interrupted syncing STATE_UPDATE operations for retry on reconnect", async () => {
    const store = getLocalDatabase();

    await store.listPendingStateUpdateOperations("org_1:user_1");

    expect(db.getAllAsync).toHaveBeenCalledWith(
      expect.stringContaining("entity_records.sync_status IN ('pending_create', 'pending_update', 'syncing')"),
      "org_1:user_1",
      "STATE_UPDATE",
      "STATE_UPDATE_INDEPENDENT",
    );
    expect(db.getAllAsync).not.toHaveBeenCalledWith(
      expect.stringContaining("entity_records.sync_status IN ('pending_create', 'pending_update', 'syncing', 'failed')"),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
  });

  it("summarizes STATE_UPDATE outbox diagnostics without exposing raw ids or payloads", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations") && sql.includes("app_view_definitions")) {
        return [
          stateUpdateDiagnosticsRow({
            client_request_id: "client-request-id-current-1",
            contract_id: "contract_real_1",
            payload_json: JSON.stringify({
              appViewId: "attendance_view_real_1",
              clientRequestId: "client-request-id-current-1",
              date: "2026-08-26",
              extraValues: { motivo: "safe-count-only" },
              stateValues: [{ fieldId: "status_field", optionId: "present_option" }],
              subjectRecordId: "person_real_1",
            }),
            record_sync_status: "syncing",
          }),
          stateUpdateDiagnosticsRow({
            client_request_id: "client-request-id-legacy-1",
            payload_json: JSON.stringify({
              appViewId: "attendance_view_real_1",
              date: "2026-08-26",
              entries: [{ personRecordId: "person_real_2", statusOptionId: "absent_option" }],
              lastErrorDetails: {
                entityTypeId: "attendance_entity",
                fields: [{
                  expectedType: "FIELD_OPTION_VALUE",
                  expectedValues: ["turno_a"],
                  fieldId: "shift_field",
                  fieldLabel: "Turno",
                  fieldType: "SELECT",
                  rejectedValue: "shift_option_id",
                  source: "extra",
                }],
              },
              lastErrorHttpStatus: 400,
            }),
            record_sync_status: "failed",
          }),
        ];
      }

      if (sql.includes("PRAGMA table_info(entity_records)")) {
        return [
          { name: "remote_updated_at" },
          { name: "conflict_remote_values_json" },
          { name: "conflict_remote_display_name" },
          { name: "conflict_remote_updated_at" },
        ];
      }

      if (sql.includes("PRAGMA table_info(context_snapshot)")) {
        return [{ name: "owner_key" }];
      }

      if (sql.includes("PRAGMA table_info(app_views)")) {
        return [{ name: "owner_key" }];
      }

      if (sql.includes("PRAGMA table_info(app_view_definitions)")) {
        return [{ name: "owner_key" }];
      }

      if (sql.includes("PRAGMA table_info(sync_telemetry)")) {
        return [{ name: "entity_type_id" }];
      }

      return [];
    });
    const store = getLocalDatabase();

    const diagnostics = await store.getStateUpdateOutboxDiagnostics("org_1:user_1");

    expect(diagnostics.summary).toMatchObject({
      eligibleForAutoSync: 1,
      failed: 1,
      stateUpdateTotalLocal: 2,
      syncing: 1,
    });
    expect(diagnostics.operations[0]).toMatchObject({
      appViewFingerprint: expect.stringMatching(/^fp_/),
      clientRequestId: "client...nt-1",
      config: {
        matchingStateValuesCount: 1,
        statusOptionResolved: true,
        workflowKey: "attendance",
      },
      contractFingerprint: expect.stringMatching(/^fp_/),
      extraValuesCount: 1,
      payloadSchema: "current",
      manualRetryable: false,
      retryable: true,
      stateValuesCount: 1,
      subjectFingerprint: expect.stringMatching(/^fp_/),
      syncStatus: "syncing",
    });
    expect(diagnostics.operations[1]).toMatchObject({
      manualRetryToken: localScopeKey("state-update-retry", ["state_update_local_1"]),
      manualRetryable: true,
      lastErrorDetails: {
        entityTypeId: "attendance_entity",
        fields: [expect.objectContaining({
          expectedValues: ["turno_a"],
          fieldId: "shift_field",
          rejectedValue: "shift_option_id",
        })],
      },
      lastHttpStatus: 400,
      payloadSchema: "legacy-batch",
      retryable: false,
      syncStatus: "failed",
    });
    expect(JSON.stringify(diagnostics)).not.toContain("person_real_1");
    expect(JSON.stringify(diagnostics)).not.toContain("safe-count-only");
  });

  it("moves failed STATE_UPDATE operations back to pending_update only after explicit manual retry", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations") && sql.includes("entity_records.sync_status = 'failed'")) {
        return [
          stateUpdateDiagnosticsRow({
            client_request_id: "client-request-id-current-1",
            id: "state_update_pending_1",
            local_record_id: "state_update_local_record_1",
            payload_json: JSON.stringify({
              appViewId: "attendance_view_real_1",
              clientRequestId: "client-request-id-current-1",
              date: "2026-08-26",
              extraValues: { motivo: "safe-count-only" },
              stateValues: [{ fieldId: "status_field", optionId: "present_option" }],
              subjectRecordId: "person_real_1",
            }),
            record_sync_status: "failed",
          }),
        ];
      }

      return [];
    });
    const store = getLocalDatabase();

    const retried = await store.retryFailedStateUpdateOperations({ ownerKey: "org_1:user_1" });

    expect(retried).toBe(1);
    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE pending_operations"),
      expect.any(String),
      "state_update_pending_1",
      "org_1:user_1",
      "STATE_UPDATE",
    );
    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining("sync_status = 'pending_update'"),
      "state_update_local_record_1",
    );
    expect(db.runAsync.mock.calls.some(([sql]) =>
      typeof sql === "string" &&
      sql.includes("json_remove(payload_json, '$.lastErrorDetails', '$.lastErrorHttpStatus')")
    )).toBe(true);
    expect(db.runAsync.mock.calls.some(([sql]) => typeof sql === "string" && sql.includes("client_request_id"))).toBe(false);
  });

  it("uses the sanitized diagnostics token to retry one failed STATE_UPDATE operation", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations") && sql.includes("app_view_definitions")) {
        return [
          stateUpdateDiagnosticsRow({
            id: "state_update_pending_1",
            local_record_id: "state_update_local_record_1",
            record_sync_status: "failed",
          }),
          stateUpdateDiagnosticsRow({
            client_request_id: "client-request-id-current-2",
            id: "state_update_pending_2",
            local_record_id: "state_update_local_record_2",
            record_sync_status: "failed",
          }),
        ];
      }

      if (sql.includes("FROM pending_operations") && sql.includes("entity_records.sync_status = 'failed'")) {
        return [
          stateUpdateDiagnosticsRow({
            id: "state_update_pending_1",
            local_record_id: "state_update_local_record_1",
            record_sync_status: "failed",
          }),
          stateUpdateDiagnosticsRow({
            client_request_id: "client-request-id-current-2",
            id: "state_update_pending_2",
            local_record_id: "state_update_local_record_2",
            record_sync_status: "failed",
          }),
        ];
      }

      return [];
    });
    const store = getLocalDatabase();
    const diagnostics = await store.getStateUpdateOutboxDiagnostics("org_1:user_1");
    const manualRetryToken = diagnostics.operations[1].manualRetryToken;

    db.runAsync.mockClear();
    const retried = await store.retryFailedStateUpdateOperations({
      manualRetryToken,
      ownerKey: "org_1:user_1",
    });

    expect(retried).toBe(1);
    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE pending_operations"),
      expect.any(String),
      "state_update_pending_2",
      "org_1:user_1",
      "STATE_UPDATE",
    );
    expect(db.runAsync.mock.calls.some((call) => call.includes("state_update_pending_1"))).toBe(false);
  });

  it("reports a mismatch when Attendance has local pending state records but the STATE_UPDATE outbox is empty", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations") && sql.includes("app_view_definitions")) {
        return [];
      }

      if (sql.includes("FROM entity_records") && sql.includes("pending_operations.id AS pending_operation_id")) {
        return [
          stateUpdateLocalDiagnosticsRow({
            local_id: "state_update_local_record_1",
            pending_operation_id: null,
            remote_updated_at: "2026-08-26T11:00:00.000Z",
            server_id: "attendance_remote_1",
            sync_status: "pending_update",
          }),
          stateUpdateLocalDiagnosticsRow({
            local_id: "state_update_local_record_2",
            pending_operation_id: null,
            sync_status: "pending_create",
          }),
          stateUpdateLocalDiagnosticsRow({
            local_id: "state_update_local_record_3",
            pending_operation_id: null,
            sync_status: "synced",
          }),
        ];
      }

      return [];
    });
    const store = getLocalDatabase();

    const diagnostics = await store.getStateUpdateOutboxDiagnostics("org_1:user_1");

    expect(diagnostics.consistency).toBe("MISMATCH");
    expect(diagnostics.summary).toMatchObject({
      attendanceDerivedPendingCount: 2,
      localPendingCreate: 1,
      localPendingUpdate: 1,
      localSynced: 1,
      localTotal: 3,
      orphanedLocalChange: 1,
      remoteSnapshotRepairable: 1,
      stateUpdateTotalLocal: 0,
    });
    expect(diagnostics.localRecords[0]).toMatchObject({
      hasPendingOperation: false,
      recoveryState: "REMOTE_SNAPSHOT_REPAIRABLE",
      remoteRecordExists: true,
      syncStatus: "pending_update",
      workflowKey: "attendance",
    });
    expect(diagnostics.localRecords[1]).toMatchObject({
      hasPendingOperation: false,
      recoveryState: "ORPHANED_LOCAL_CHANGE",
      remoteRecordExists: false,
      syncStatus: "pending_create",
    });
    expect(JSON.stringify(diagnostics)).not.toContain("person_real_1");
  });

  it("repairs an orphaned local STATE_UPDATE record when the remote snapshot contains the completed state", async () => {
    const store=await realStore();const row=await seedRealRow();
    await store.upsertStateUpdateSnapshot(realSnapshot());
    const repaired=await store.getCachedRecord({ownerKey:realScope.ownerKey,contractId:realScope.contractId,entityTypeId:realScope.targetEntityTypeId,recordId:row.local_id});
    expect(repaired).toMatchObject({localId:row.local_id,serverId:"attendance_remote_1",syncStatus:"synced",remoteUpdatedAt:"2026-08-26T11:00:00.000Z"});
    expect(await store.listPendingStateUpdateOperations(realScope.ownerKey)).toEqual([]);
    const reopened=await realStore(true);expect((await reopened.getCachedRecord({ownerKey:realScope.ownerKey,contractId:realScope.contractId,entityTypeId:realScope.targetEntityTypeId,recordId:row.local_id}))?.syncStatus).toBe("synced");await verifyRealIntegrity();
  });

  it("serializes concurrent attendance snapshot transactions on the shared web connection", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    let activeTransactions = 0;
    let maximumActiveTransactions = 0;

    db.withTransactionAsync.mockImplementation(async (task: () => Promise<void>) => {
      if (activeTransactions > 0) {
        throw new Error("Error code 1: cannot start a transaction within a transaction");
      }

      activeTransactions += 1;
      maximumActiveTransactions = Math.max(maximumActiveTransactions, activeTransactions);

      try {
        await Promise.resolve();
        await task();
      } finally {
        activeTransactions -= 1;
      }
    });
    const store = getLocalDatabase();
    const snapshot = (date: string) => store.upsertStateUpdateSnapshot({
      appViewId: "attendance_view_real_1",
      contractId: "contract_real_1",
      date,
      items: [],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    await expect(Promise.all([
      snapshot("2026-08-26"),
      snapshot("2026-08-27"),
      snapshot("2026-08-28"),
    ])).resolves.toEqual([
      { staleSyncedRemoved: 0, contentVerified: true, persistedRemoteEventCount: 0 },
      { staleSyncedRemoved: 0, contentVerified: true, persistedRemoteEventCount: 0 },
      { staleSyncedRemoved: 0, contentVerified: true, persistedRemoteEventCount: 0 },
    ]);
    expect(db.withTransactionAsync).toHaveBeenCalledTimes(3);
    expect(maximumActiveTransactions).toBe(1);
  });

  it("serializes a RECORDS sync transaction with an attendance snapshot transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    let releaseFirstTransaction: () => void = () => undefined;
    const firstTransactionBlocked = new Promise<void>((resolve) => {
      releaseFirstTransaction = resolve;
    });
    let transactionNumber = 0;

    db.withTransactionAsync.mockImplementation(async (task: () => Promise<void>) => {
      transactionNumber += 1;
      await task();
      if (transactionNumber === 1) await firstTransactionBlocked;
    });
    const store = getLocalDatabase();
    const recordsSync = store.markPendingOperationSyncing("records_operation_1");

    await vi.waitFor(() => expect(db.withTransactionAsync).toHaveBeenCalledOnce());
    const attendanceSnapshot = store.upsertStateUpdateSnapshot({
      appViewId: "attendance_view_real_1",
      contractId: "contract_real_1",
      date: "2026-08-29",
      items: [],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    await Promise.resolve();
    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    releaseFirstTransaction();
    await Promise.all([recordsSync, attendanceSnapshot]);
    expect(db.withTransactionAsync).toHaveBeenCalledTimes(2);
  });

  it("serializes local STATE_UPDATE outbox save with sync completion", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    let activeTransactions = 0;
    let maximumActiveTransactions = 0;

    db.getFirstAsync.mockImplementation(async (sql: string) =>
      sql.includes("FROM entity_records")
        ? stateUpdateEntityRecordRow({ local_id: "state_update_attendance_2026_08_26_person_a" })
        : null);
    db.withTransactionAsync.mockImplementation(async (task: () => Promise<void>) => {
      if (activeTransactions > 0) throw new Error("cannot start a transaction within a transaction");
      activeTransactions += 1;
      maximumActiveTransactions = Math.max(maximumActiveTransactions, activeTransactions);
      try {
        await Promise.resolve();
        await task();
      } finally {
        activeTransactions -= 1;
      }
    });
    const store = getLocalDatabase();

    await Promise.all([
      store.saveStateUpdateLocally(stateUpdateSaveInput("person_a")),
      store.completeStateUpdateOperation(stateUpdatePendingOperation(), {
        recordId: "attendance_remote_1",
        result: "UPDATED",
        subjectRecordId: "person_real_1",
        updatedAt: "2026-08-26T12:00:00.000Z",
      }),
    ]);

    expect(db.withTransactionAsync).toHaveBeenCalledTimes(2);
    expect(maximumActiveTransactions).toBe(1);
  });

  it("continues the connection queue after rollback while another operation waits", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    let transactionNumber = 0;

    db.withTransactionAsync.mockImplementation(async (task: () => Promise<void>) => {
      transactionNumber += 1;
      await task();
      if (transactionNumber === 1) throw new Error("forced rollback");
    });
    const store = getLocalDatabase();
    const failedRecordsSync = store.markPendingOperationSyncing("records_operation_rollback");
    const waitingSnapshot = store.upsertStateUpdateSnapshot({
      appViewId: "attendance_view_real_1",
      contractId: "contract_real_1",
      date: "2026-08-30",
      items: [],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });
    const [failedResult, waitingResult] = await Promise.allSettled([failedRecordsSync, waitingSnapshot]);

    expect(failedResult).toMatchObject({ reason: expect.objectContaining({ message: "forced rollback" }), status: "rejected" });
    expect(waitingResult).toEqual({ status: "fulfilled", value: { staleSyncedRemoved: 0, contentVerified: true, persistedRemoteEventCount: 0 } });
    expect(db.withTransactionAsync).toHaveBeenCalledTimes(2);
  });

  it("uses the explicit transaction context for nested outbox helpers", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    db.getFirstAsync.mockImplementation(async (sql: string) =>
      sql.includes("FROM entity_records")
        ? stateUpdateEntityRecordRow({ local_id: "state_update_attendance_2026_08_26_person_nested" })
        : null);
    const store = getLocalDatabase();

    await store.saveStateUpdateLocally(stateUpdateSaveInput("person_nested"));

    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    expect(db.runAsync.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO entity_records"))).toBe(true);
    expect(db.runAsync.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO pending_operations"))).toBe(true);
  });

  it("keeps an unrelated direct write outside an active transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    let releaseTransaction: () => void = () => undefined;
    const transactionBlocked = new Promise<void>((resolve) => {
      releaseTransaction = resolve;
    });
    const events: string[] = [];

    db.withTransactionAsync.mockImplementation(async (task: () => Promise<void>) => {
      events.push("begin");
      await task();
      await transactionBlocked;
      events.push("commit");
    });
    db.runAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("entity_definitions")) events.push("definition-write");
      return { changes: 1, lastInsertRowId: 0 };
    });
    const store = getLocalDatabase();
    const snapshot = store.upsertStateUpdateSnapshot({
      appViewId: "attendance_view_real_1",
      contractId: "contract_real_1",
      date: "2026-08-31",
      items: [],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    await vi.waitFor(() => expect(events).toContain("begin"));
    const definitionWrite = store.upsertEntityDefinition("contract_real_1", "people", {
      active: true,
      fields: [],
      icon: null,
      id: "people",
      name: "Personas",
      slug: "personas",
    }, "2026-08-31T12:00:00.000Z");

    await vi.waitFor(() => expect(store.getSQLiteCoordinatorDiagnostics().waiting).toEqual([
      expect.objectContaining({ name: "write:entity_definitions", status: "waiting" }),
    ]));
    expect(events).toEqual(["begin"]);
    expect(store.getSQLiteCoordinatorDiagnostics()).toMatchObject({
      active: {
        name: "transaction:attendance-snapshot",
        status: "running",
      },
      waiting: [{
        name: "write:entity_definitions",
        status: "waiting",
      }],
      waitingByName: { "write:entity_definitions": 1 },
      waitingOmitted: 0,
      waitingTotal: 1,
    });
    releaseTransaction();
    await Promise.all([snapshot, definitionWrite]);
    expect(events).toEqual(["begin", "commit", "definition-write"]);
    expect(store.getSQLiteCoordinatorDiagnostics()).toMatchObject({
      active: null,
      waiting: [],
      waitingByName: {},
      waitingOmitted: 0,
      waitingTotal: 0,
      recent: expect.arrayContaining([
        expect.objectContaining({ name: "transaction:attendance-snapshot", status: "completed" }),
        expect.objectContaining({ name: "write:entity_definitions", status: "completed" }),
      ]),
    });
  });

  it("removes stale synced STATE_UPDATE cache rows only after a complete remote snapshot", async () => {
    const store=await realStore();
    const rows=[];
    for(const status of ["synced","pending_create","pending_update","failed","conflict"]){
      rows.push(await seedRealRow({local_id:status,server_id:status==="synced"?"stale-remote":null,sync_status:status,values_json:JSON.stringify({...realScope,subjectRecordId:status,subjectDisplayName:status,stateValues:[{fieldId:"status_field",optionId:"absent_option"}]})}));
    }
    const foreign=await seedRealRow({local_id:"foreign",server_id:"foreign-remote",sync_status:"synced",values_json:JSON.stringify({...realScope,appViewId:"other-view",subjectRecordId:"foreign",subjectDisplayName:"foreign",stateValues:[]})});
    const otherDate=await seedRealRow({local_id:"other-date",server_id:"other-date-remote",sync_status:"synced",values_json:JSON.stringify({...realScope,date:"2026-08-27",subjectRecordId:"other-date",subjectDisplayName:"other-date",stateValues:[]})});
    const snapshot=realSnapshot();
    await store.upsertStateUpdateSnapshot({...snapshot,complete:false});
    expect((await store.listStateUpdateLatest(realScope)).items.some(item=>item.subject.id==="synced")).toBe(true);
    await store.upsertStateUpdateSnapshot({...snapshot,complete:true});
    const visible=await store.listStateUpdateLatest(realScope);
    expect(visible.items.map(item=>item.subject.id).sort()).toEqual(["conflict","failed","pending_create","pending_update",realSubject.id].sort());
    for(const row of [...rows,foreign,otherDate])expect(await realHarness!.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",row.local_id)).toEqual(row);
    expect((await store.listStateUpdateLatest({...realScope,appViewId:"other-view"})).items[0].subject.id).toBe("foreign");
    expect((await store.listStateUpdateLatest({...realScope,date:"2026-08-27"})).items[0].subject.id).toBe("other-date");
    await realStore(true);expect((await getLocalDatabase().listStateUpdateLatest(realScope)).items.map(item=>item.subject.id).sort()).toEqual(visible.items.map(item=>item.subject.id).sort());await verifyRealIntegrity();
  });

  it("does not remove stale STATE_UPDATE cache rows when the remote snapshot is partial", async () => {
    db.getFirstAsync.mockResolvedValue(null);
    const store = getLocalDatabase();

    const result = await store.upsertStateUpdateSnapshot({
      appViewId: "attendance_view_real_1",
      complete: false,
      contractId: "contract_real_1",
      date: "2026-08-27",
      items: [{
        current: {
          recordId: "attendance_remote_1",
          stateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
          updatedAt: "2026-08-27T11:00:00.000Z",
        },
        subject: { displayName: "Persona 1", id: "person_1" },
      }],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    expect(result.staleSyncedRemoved).toBe(0);
    expect(db.runAsync.mock.calls.some(([sql]) =>
      typeof sql === "string" && sql.includes("DELETE FROM entity_records"),
    )).toBe(false);
  });

  it("can clear synced STATE_UPDATE cache for an empty complete day while preserving unresolved statuses", async () => {
    const store=await realStore();
    const rows=[];
    for(const status of ["synced","pending_create","pending_update","failed","conflict"]){
      rows.push(await seedRealRow({local_id:status,server_id:status==="synced"?"stale-remote":null,sync_status:status,values_json:JSON.stringify({...realScope,subjectRecordId:status,subjectDisplayName:status,stateValues:[{fieldId:"status_field",optionId:"absent_option"}]})}));
    }
    const foreign=await seedRealRow({local_id:"foreign",server_id:"foreign-remote",sync_status:"synced",values_json:JSON.stringify({...realScope,appViewId:"other-view",subjectRecordId:"foreign",subjectDisplayName:"foreign",stateValues:[]})});
    const otherDate=await seedRealRow({local_id:"other-date",server_id:"other-date-remote",sync_status:"synced",values_json:JSON.stringify({...realScope,date:"2026-08-27",subjectRecordId:"other-date",subjectDisplayName:"other-date",stateValues:[]})});
    const snapshot={...realSnapshot(),items:[]};
    await store.upsertStateUpdateSnapshot({...snapshot,complete:false});
    expect((await store.listStateUpdateLatest(realScope)).items.some(item=>item.subject.id==="synced")).toBe(true);
    await store.upsertStateUpdateSnapshot({...snapshot,complete:true});
    const visible=await store.listStateUpdateLatest(realScope);
    expect(visible.items.map(item=>item.subject.id).sort()).toEqual(["conflict","failed","pending_create","pending_update"]);
    for(const row of [...rows,foreign,otherDate])expect(await realHarness!.db.getFirstAsync("SELECT * FROM entity_records WHERE local_id=?",row.local_id)).toEqual(row);
    expect((await store.listStateUpdateLatest({...realScope,appViewId:"other-view"})).items[0].subject.id).toBe("foreign");
    expect((await store.listStateUpdateLatest({...realScope,date:"2026-08-27"})).items[0].subject.id).toBe("other-date");
    await realStore(true);expect((await getLocalDatabase().listStateUpdateLatest(realScope)).items.map(item=>item.subject.id).sort()).toEqual(visible.items.map(item=>item.subject.id).sort());await verifyRealIntegrity();
  });

  it("does not overwrite a local STATE_UPDATE record when a pending operation does not match the remote snapshot", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return stateUpdateEntityRecordRow({
          local_id: "state_update_attendance_2026_08_26_person_real_1",
          sync_status: "pending_update",
        });
      }

      if (sql.includes("FROM pending_operations")) {
        return stateUpdatePendingOperationRow({
          payload_json: JSON.stringify({
            appViewId: "attendance_view_real_1",
            clientRequestId: "client_request_timeout_1",
            date: "2026-08-26",
            historyMode: "update-current",
            stateValues: [{ fieldId: "status_field", label: "Ausente", optionId: "absent_option" }],
            subjectDisplayName: "Persona segura",
            subjectRecordId: "person_real_1",
            uniqueness: "subject-date",
          }),
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.upsertStateUpdateSnapshot({
      appViewId: "attendance_view_real_1",
      contractId: "contract_real_1",
      date: "2026-08-26",
      items: [{
        current: {
          recordId: "attendance_remote_1",
          stateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
          updatedAt: "2026-08-26T11:00:00.000Z",
        },
        subject: { displayName: "Persona segura", id: "person_real_1" },
      }],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    expect(db.runAsync.mock.calls.some(([sql]) => typeof sql === "string" && sql.includes("INSERT INTO entity_records"))).toBe(false);
    expect(db.runAsync.mock.calls.some(([sql]) => typeof sql === "string" && sql.includes("DELETE FROM pending_operations"))).toBe(false);
  });

  it("completes a pending STATE_UPDATE and marks telemetry reconciled when a later remote snapshot confirms the write", async () => {
    const store=await realStore();const {saved,operation}=await realUnresolved(store);
    await store.failStateUpdateOperation(operation,"OpcoNetworkError","Synthetic timeout");
    const previousRun={completedAt:"2026-08-27T10:00:12.000Z",operationsAttempted:1,operationsCompleted:0,operationsFailed:1,operationsSelected:1,reconciledAfterTimeout:false,result:"failed" as const,startedAt:"2026-08-27T10:00:00.000Z",trigger:"reconnect" as const};
    await store.setStateUpdateSyncDiagnosticsTelemetry(realScope.ownerKey,{currentConnectivity:{status:"online",updatedAt:previousRun.completedAt},lastReconnect:{detected:true,detectedAt:previousRun.startedAt,previousConnectivityStatus:"offline",resultingConnectivityStatus:"online"},lastStateUpdateSync:previousRun} as Parameters<typeof store.setStateUpdateSyncDiagnosticsTelemetry>[1]);
    await store.upsertStateUpdateSnapshot(realSnapshot());
    expect(await store.listPendingStateUpdateOperations(realScope.ownerKey)).toEqual([]);
    expect(await store.getStateUpdateResolutionOutcome({...realScope,localRecordId:saved.localRecordId,clientRequestId:saved.clientRequestId!})).toBe("confirmed");
    const telemetry=await store.getStateUpdateSyncDiagnosticsTelemetry(realScope.ownerKey);
    expect(telemetry?.lastStateUpdateActivity).toMatchObject({result:"reconciled_success",trigger:"snapshot_reconciliation",type:"snapshot_reconciliation"});
    expect(telemetry?.lastStateUpdateSync).toMatchObject(previousRun);
    const reopened=await realStore(true);expect(await reopened.listPendingStateUpdateOperations(realScope.ownerKey)).toEqual([]);await verifyRealIntegrity();
  });

  it("classifies a real local STATE_UPDATE pending row with outbox as protected instead of orphaned", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations") && sql.includes("app_view_definitions")) {
        return [];
      }

      if (sql.includes("FROM entity_records") && sql.includes("pending_operations.id AS pending_operation_id")) {
        return [
          stateUpdateLocalDiagnosticsRow({
            local_id: "state_update_local_record_1",
            pending_operation_id: "state_update_pending_1",
            sync_status: "pending_update",
          }),
        ];
      }

      return [];
    });
    const store = getLocalDatabase();

    const diagnostics = await store.getStateUpdateOutboxDiagnostics("org_1:user_1");

    expect(diagnostics.localRecords[0]).toMatchObject({
      hasPendingOperation: true,
      recoveryState: "PENDING_WITH_OUTBOX",
      syncStatus: "pending_update",
    });
    expect(diagnostics.summary).toMatchObject({
      orphanedLocalChange: 0,
      remoteSnapshotRepairable: 0,
    });
  });

  it("marks the associated local STATE_UPDATE record as synced when a pending operation completes", async () => {
    const store = await realStore();

    const operation: PendingOperation = {
      attempts: 1,
      clientRequestId: "client-request-id-current-1",
      contractId: "contract_real_1",
      createdAt: "2026-08-26T10:00:00.000Z",
      entityTypeId: "attendance",
      id: "state_update_pending_1",
      lastErrorCode: null,
      lastErrorMessage: null,
      localRecordId: "state_update_local_record_1",
      operation: "STATE_UPDATE",
      ownerKey: "org_1:user_1",
      payload: {
        appViewId: "attendance_view_real_1",
        clientRequestId: "client-request-id-current-1",
        date: "2026-08-26",
        historyMode: "update-current",
        stateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
        subjectDisplayName: "Persona segura",
        subjectRecordId: "person_real_1",
        uniqueness: "subject-date",
      },
      serverRecordId: null,
      updatedAt: "2026-08-26T10:01:00.000Z",
    };
    await seedRealOperation(operation);

    await store.completeStateUpdateOperation(operation, {
      recordId: "attendance_remote_1",
      result: "CREATED",
      subjectRecordId: "person_real_1",
      updatedAt: "2026-08-26T11:30:00.000Z",
    });

    const cached=await store.getCachedRecord({ownerKey:operation.ownerKey,contractId:operation.contractId,entityTypeId:operation.entityTypeId,recordId:operation.localRecordId});
    expect(cached).toMatchObject({localId:operation.localRecordId,serverId:"attendance_remote_1",syncStatus:"synced",remoteUpdatedAt:"2026-08-26T11:30:00.000Z"});
    expect(await store.getStateUpdateResolutionOutcome({ownerKey:operation.ownerKey,contractId:operation.contractId,targetEntityTypeId:operation.entityTypeId,appViewId:(operation.payload as {appViewId:string}).appViewId,date:(operation.payload as {date?:string}).date,localRecordId:operation.localRecordId,clientRequestId:operation.clientRequestId})).toBe("confirmed");
    expect(await store.listPendingStateUpdateOperations(operation.ownerKey)).toEqual([]);
    const syncedValues=cached!.values;
    expect(syncedValues.stateValues).toEqual([
      { fieldId: "status_field", label: "Presente", optionId: "present_option" },
    ]);
    const reopened=await realStore(true);expect((await reopened.getCachedRecord({ownerKey:operation.ownerKey,contractId:operation.contractId,entityTypeId:operation.entityTypeId,recordId:operation.localRecordId}))?.values).toEqual(syncedValues);await verifyRealIntegrity();
  });

  it("keeps every effective state value when completing a generic multi-field STATE_UPDATE", async () => {
    const store = await realStore();

    const operation: PendingOperation = {
      attempts: 1,
      clientRequestId: "client-request-id-versioning-1",
      contractId: "contract_real_1",
      createdAt: "2026-08-26T10:00:00.000Z",
      entityTypeId: "versioning",
      id: "state_update_pending_2",
      lastErrorCode: null,
      lastErrorMessage: null,
      localRecordId: "state_update_local_record_2",
      operation: "STATE_UPDATE",
      ownerKey: "org_1:user_1",
      payload: {
        appViewId: "view_versioning",
        clientRequestId: "client-request-id-versioning-1",
        historyMode: "append",
        stateValues: [
          { fieldId: "status_field", label: "En revision", optionId: "status_review" },
          { fieldId: "version_field", label: "2", optionId: "version_2" },
        ],
        subjectDisplayName: "Procedimiento seguro",
        subjectRecordId: "procedure_1",
        uniqueness: "subject",
      },
      serverRecordId: null,
      updatedAt: "2026-08-26T10:01:00.000Z",
    };
    await seedRealOperation(operation);

    await store.completeStateUpdateOperation(operation, {
      recordId: "versioning_remote_1",
      result: "CREATED",
      subjectRecordId: "procedure_1",
      updatedAt: "2026-08-26T11:30:00.000Z",
    });

    const cached=await store.getCachedRecord({ownerKey:operation.ownerKey,contractId:operation.contractId,entityTypeId:operation.entityTypeId,recordId:operation.localRecordId});
    expect(cached).toMatchObject({localId:operation.localRecordId,serverId:"versioning_remote_1",syncStatus:"synced",remoteUpdatedAt:"2026-08-26T11:30:00.000Z"});
    expect(await store.getStateUpdateResolutionOutcome({ownerKey:operation.ownerKey,contractId:operation.contractId,targetEntityTypeId:operation.entityTypeId,appViewId:(operation.payload as {appViewId:string}).appViewId,date:(operation.payload as {date?:string}).date,localRecordId:operation.localRecordId,clientRequestId:operation.clientRequestId})).toBe("confirmed");
    expect(await store.listPendingStateUpdateOperations(operation.ownerKey)).toEqual([]);
    const syncedValues=cached!.values;
    expect(syncedValues.stateValues).toEqual([
      { fieldId: "status_field", label: "En revision", optionId: "status_review" },
      { fieldId: "version_field", label: "2", optionId: "version_2" },
    ]);
    const reopened=await realStore(true);expect((await reopened.getCachedRecord({ownerKey:operation.ownerKey,contractId:operation.contractId,entityTypeId:operation.entityTypeId,recordId:operation.localRecordId}))?.values).toEqual(syncedValues);await verifyRealIntegrity();
  });

  it("keeps scalar state values when completing a generic STATE_UPDATE", async () => {
    const store = await realStore();

    const operation: PendingOperation = {
      attempts: 1,
      clientRequestId: "client-request-id-condition-1",
      contractId: "contract_real_1",
      createdAt: "2026-08-26T10:00:00.000Z",
      entityTypeId: "equipment_events",
      id: "state_update_pending_scalar",
      lastErrorCode: null,
      lastErrorMessage: null,
      localRecordId: "state_update_local_record_scalar",
      operation: "STATE_UPDATE",
      ownerKey: "org_1:user_1",
      payload: {
        appViewId: "view_equipment_state",
        clientRequestId: "client-request-id-condition-1",
        historyMode: "update-current",
        stateValues: [
          { fieldId: "active_field", label: "No", optionId: null, value: false },
          { fieldId: "count_field", label: "0", optionId: null, value: 0 },
        ],
        subjectDisplayName: "Equipo seguro",
        subjectRecordId: "equipment_1",
        uniqueness: "subject",
      },
      serverRecordId: null,
      updatedAt: "2026-08-26T10:01:00.000Z",
    };
    await seedRealOperation(operation);

    await store.completeStateUpdateOperation(operation, {
      recordId: "equipment_event_remote_1",
      result: "UPDATED",
      subjectRecordId: "equipment_1",
      updatedAt: "2026-08-26T11:30:00.000Z",
    });

    const cached=await store.getCachedRecord({ownerKey:operation.ownerKey,contractId:operation.contractId,entityTypeId:operation.entityTypeId,recordId:operation.localRecordId});
    expect(cached).toMatchObject({localId:operation.localRecordId,serverId:"equipment_event_remote_1",syncStatus:"synced",remoteUpdatedAt:"2026-08-26T11:30:00.000Z"});
    expect(await store.getStateUpdateResolutionOutcome({ownerKey:operation.ownerKey,contractId:operation.contractId,targetEntityTypeId:operation.entityTypeId,appViewId:(operation.payload as {appViewId:string}).appViewId,date:(operation.payload as {date?:string}).date,localRecordId:operation.localRecordId,clientRequestId:operation.clientRequestId})).toBe("confirmed");
    expect(await store.listPendingStateUpdateOperations(operation.ownerKey)).toEqual([]);
    const syncedValues=cached!.values;
    expect(syncedValues.stateValues).toEqual([
      { fieldId: "active_field", label: "No", optionId: null, value: false },
      { fieldId: "count_field", label: "0", optionId: null, value: 0 },
    ]);
    const reopened=await realStore(true);expect((await reopened.getCachedRecord({ownerKey:operation.ownerKey,contractId:operation.contractId,entityTypeId:operation.entityTypeId,recordId:operation.localRecordId}))?.values).toEqual(syncedValues);await verifyRealIntegrity();
  });

  it("commits STATE_UPDATE conflict metadata and local record status as one transaction", async () => {
    const store=await realStore();const {saved,operation}=await realUnresolved(store);
    await store.markStateUpdateOperationConflict(operation,stateUpdateConflictResult());
    const selected=(await store.listStateUpdateConflicts(realScope))[0];
    expect(selected).toMatchObject({localRecordId:saved.localRecordId,syncStatus:"conflict"});
    expect(selected.conflictRemoteExtraValues).toEqual({shift_field:"turno_b"});
    expect(selected.conflictRemoteStateValues).toEqual(stateUpdateConflictResult().existing.stateValues);
    expect(selected.conflictRemoteUpdatedAt).toBe("2026-08-26T12:00:00.000Z");
    expect(await realHarness!.db.getFirstAsync("SELECT client_request_id,last_error_code FROM pending_operations WHERE id=?",operation.id)).toEqual({client_request_id:operation.clientRequestId,last_error_code:"CONFLICT"});
    const reopened=await realStore(true);expect((await reopened.listStateUpdateConflicts(realScope))[0].localRecordId).toBe(saved.localRecordId);await verifyRealIntegrity();
  });

  it("reads STATE_UPDATE conflicts only from the complete visible scope", async () => {
    db.getAllAsync.mockResolvedValue([]);
    const store = getLocalDatabase();

    await store.listStateUpdateConflicts({
      appViewId: "view_state_1",
      contractId: "contract_1",
      date: "2026-10-02T23:30:00.000Z",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "target_1",
    });

    const conflictRead = db.getAllAsync.mock.calls.find(([sql]) => String(sql).includes("sync_status = 'conflict'"));

    expect(conflictRead).toEqual([
      expect.stringContaining("json_extract(values_json, '$.appViewId') = ?"),
      "org_1:user_1",
      "contract_1",
      "target_1",
      "view_state_1",
      "2026-10-02",
      "2026-10-02",
    ]);
  });

  it("resolves an append STATE_UPDATE conflict through its existing record and outbox identity", async () => {
    const localRecordId = "state_update_view_versioning_existing_conflict";
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations")) {
        return stateUpdatePendingOperationRow({
          client_request_id: "conflict-request-1",
          entity_type_id: "versioning",
          local_record_id: localRecordId,
          payload_json: JSON.stringify({
            ...stateUpdatePendingOperation().payload,
            appViewId: "view_versioning",
            clientRequestId: "conflict-request-1",
            historyMode: "append",
            subjectDisplayName: "Procedimiento procedure_1",
            subjectRecordId: "procedure_1",
            uniqueness: "subject",
          }),
        });
      }

      if (sql.includes("FROM entity_records")) {
        return stateUpdateEntityRecordRow({
          entity_type_id: "versioning",
          local_id: localRecordId,
          sync_status: "conflict",
          values_json: JSON.stringify({
            appViewId: "view_versioning",
            stateValues: [{ fieldId: "status_field", label: "En revision", optionId: "status_review" }],
            subjectDisplayName: "Procedimiento procedure_1",
            subjectRecordId: "procedure_1",
          }),
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    const selected = await store.getCachedRecord({ contractId: "contract_1", entityTypeId: "versioning",
      ownerKey: "org_1:user_1", recordId: localRecordId });
    await store.resolveStateUpdateConflictWithLocal({
      ...stateUpdateMultiStateSaveInput("procedure_1"),
      conflictIdentity: normalizeStateUpdateRecord(selected!, "conflict-request-1").conflictIdentity!,
      expectedUpdatedAt: "2026-10-02T12:00:00.000Z",
      localRecordId,
      overwrite: true,
    });

    const recordWrite = db.runAsync.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO entity_records"));
    const operationWrite = db.runAsync.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO pending_operations"));

    expect(recordWrite?.[1]).toBe(localRecordId);
    expect(operationWrite?.[7]).toBe(localRecordId);
    expect(operationWrite?.[1]).toBe(`state_update_${localRecordId}`);
    expect(String(operationWrite?.[9])).toContain('"overwrite":true');
  });

  it("does not leave STATE_UPDATE conflict half-applied when the local record conflict write fails inside the transaction", async () => {
    const store=await realStore();const {operation}=await realUnresolved(store);
    const beforeRows=await realHarness!.db.getAllAsync("SELECT * FROM entity_records"),beforeOutbox=await realHarness!.db.getAllAsync("SELECT * FROM pending_operations"),beforeMetadata=await realHarness!.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key");
    const run=realHarness!.db.runAsync.getMockImplementation()!;
    realHarness!.db.runAsync.mockImplementation((sql,...args)=>{if(sql.includes("sync_status = 'conflict'"))throw Error('state update conflict record failed');return run(sql,...args);});
    await expect(store.markStateUpdateOperationConflict(operation,stateUpdateConflictResult())).rejects.toThrow('state update conflict record failed');
    realHarness!.db.runAsync.mockImplementation(run);
    expect(await realHarness!.db.getAllAsync("SELECT * FROM entity_records")).toEqual(beforeRows);expect(await realHarness!.db.getAllAsync("SELECT * FROM pending_operations")).toEqual(beforeOutbox);expect(await realHarness!.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(beforeMetadata);
    const reopened=await realStore(true);expect(await reopened.listStateUpdateConflicts(realScope)).toEqual([]);expect((await reopened.listPendingStateUpdateOperations(realScope.ownerKey))[0].clientRequestId).toBe(operation.clientRequestId);
    await reopened.markStateUpdateOperationConflict(operation,stateUpdateConflictResult());expect((await reopened.listStateUpdateConflicts(realScope)).length).toBe(1);await verifyRealIntegrity();
  });

  it("does not apply STATE_UPDATE conflict record changes when the pending operation write fails first", async () => {
    const store=await realStore();const {operation}=await realUnresolved(store);
    const beforeRows=await realHarness!.db.getAllAsync("SELECT * FROM entity_records"),beforeOutbox=await realHarness!.db.getAllAsync("SELECT * FROM pending_operations"),beforeMetadata=await realHarness!.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key");
    const run=realHarness!.db.runAsync.getMockImplementation()!;
    realHarness!.db.runAsync.mockImplementation((sql,...args)=>{if(sql.includes('UPDATE pending_operations'))throw Error('state update conflict pending failed');return run(sql,...args);});
    await expect(store.markStateUpdateOperationConflict(operation,stateUpdateConflictResult())).rejects.toThrow('state update conflict pending failed');
    realHarness!.db.runAsync.mockImplementation(run);
    expect(await realHarness!.db.getAllAsync("SELECT * FROM entity_records")).toEqual(beforeRows);expect(await realHarness!.db.getAllAsync("SELECT * FROM pending_operations")).toEqual(beforeOutbox);expect(await realHarness!.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(beforeMetadata);
    const reopened=await realStore(true);expect(await reopened.listStateUpdateConflicts(realScope)).toEqual([]);expect((await reopened.listPendingStateUpdateOperations(realScope.ownerKey))[0].clientRequestId).toBe(operation.clientRequestId);
    await reopened.markStateUpdateOperationConflict(operation,stateUpdateConflictResult());expect((await reopened.listStateUpdateConflicts(realScope)).length).toBe(1);await verifyRealIntegrity();
  });

  it("persists the local STATE_UPDATE record and outbox operation in one SQLite transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return stateUpdateEntityRecordRow({
          local_id: "state_update_attendance_2026_08_26_person_a",
          sync_status: "pending_create",
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.saveStateUpdateLocally(stateUpdateSaveInput("person_a"));

    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    const transactionTask = db.withTransactionAsync.mock.calls[0][0] as () => Promise<void>;

    db.runAsync.mockClear();
    await transactionTask();

    expect(db.runAsync.mock.calls[0][0]).toContain("INSERT INTO entity_records");
    expect(db.runAsync.mock.calls[1][0]).toContain("INSERT INTO pending_operations");
  });

  it("persists the complete generic STATE_UPDATE state snapshot in the offline outbox", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return stateUpdateEntityRecordRow({
          local_id: "state_update_view_versioning_procedure_a",
          sync_status: "pending_create",
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.saveStateUpdateLocally(stateUpdateMultiStateSaveInput("procedure_a"));

    const outboxWrite = db.runAsync.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO pending_operations"));
    const payload = JSON.parse(String(outboxWrite?.[9]));

    expect(payload).toMatchObject({
      appViewId: "view_versioning",
      historyMode: "append",
      stateValues: [
        { fieldId: "status_field", optionId: "status_review" },
        { fieldId: "version_field", optionId: "version_2" },
      ],
      subjectRecordId: "procedure_a",
      uniqueness: "subject",
    });
  });

  it("writes STATE_UPDATE logical dates as YYYY-MM-DD", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return stateUpdateEntityRecordRow({
          local_id: "state_update_view_attendance_2026-08-26_person_a",
          sync_status: "pending_create",
        });
      }

      return null;
    });

    await getLocalDatabase().saveStateUpdateLocally({
      ...stateUpdateSaveInput("person_a"),
      date: "2026-08-26T00:00:00.000Z",
    });

    const recordWrite = db.runAsync.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO entity_records"));
    const outboxWrite = db.runAsync.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO pending_operations"));
    expect(JSON.parse(String(recordWrite?.[7]))).toMatchObject({ date: "2026-08-26" });
    expect(JSON.parse(String(outboxWrite?.[9]))).toMatchObject({ date: "2026-08-26" });
  });

  it("lists cached STATE_UPDATE latest updates with search, default page size, and pagination metadata", async () => {
    const store=await realStore();
    for(let n=0;n<25;n++)await seedRealRow({local_id:"latest-"+String(n).padStart(2,"0"),server_id:n===1?null:"remote-"+n,sync_status:n===1?"pending_create":"synced",cached_at:"2026-08-27T10:00:00.000Z",values_json:JSON.stringify({...realScope,appViewId:"view_versioning",subjectRecordId:"procedure-"+n,subjectDisplayName:"Procedimiento "+n,stateValues:[{fieldId:"status_field",label:n===1?"Borrador":"Publicado",optionId:n===1?"draft":"published"}]})});
    await seedRealRow({local_id:"foreign",server_id:"foreign",sync_status:"synced",values_json:JSON.stringify({...realScope,appViewId:"another-view",subjectRecordId:"foreign",subjectDisplayName:"Procedimiento foreign",stateValues:[]})});
    const result=await store.listStateUpdateLatest({...realScope,appViewId:"view_versioning",search:" Procedimiento ",page:1});
    expect(result.pagination).toEqual({page:1,pageSize:20,total:25,hasMore:true});
    expect(result.items.map(item=>item.recordId)).toEqual(Array.from({length:20},(_,n)=>"latest-"+String(n+0).padStart(2,"0")));
    expect(result.items[1].stateValues?.[0].label).toBe("Borrador (por sincronizar)");
    const reopened=await realStore(true);expect(await reopened.listStateUpdateLatest({...realScope,appViewId:"view_versioning",search:" Procedimiento ",page:1})).toEqual(result);await verifyRealIntegrity();
  });

  it("loads more cached STATE_UPDATE latest updates with a real offset", async () => {
    const store=await realStore();
    for(let n=0;n<45;n++)await seedRealRow({local_id:"latest-"+String(n).padStart(2,"0"),server_id:n===1?null:"remote-"+n,sync_status:n===1?"pending_create":"synced",cached_at:"2026-08-27T10:00:00.000Z",values_json:JSON.stringify({...realScope,appViewId:"view_versioning",subjectRecordId:"procedure-"+n,subjectDisplayName:"Procedimiento "+n,stateValues:[{fieldId:"status_field",label:n===1?"Borrador":"Publicado",optionId:n===1?"draft":"published"}]})});
    await seedRealRow({local_id:"foreign",server_id:"foreign",sync_status:"synced",values_json:JSON.stringify({...realScope,appViewId:"another-view",subjectRecordId:"foreign",subjectDisplayName:"Procedimiento foreign",stateValues:[]})});
    const result=await store.listStateUpdateLatest({...realScope,appViewId:"view_versioning",search:" Procedimiento ",page:2});
    expect(result.pagination).toEqual({page:2,pageSize:20,total:45,hasMore:true});
    expect(result.items.map(item=>item.recordId)).toEqual(Array.from({length:20},(_,n)=>"latest-"+String(n+20).padStart(2,"0")));
    const first=await store.listStateUpdateLatest({...realScope,appViewId:"view_versioning",page:1});expect(result.items.every(item=>!first.items.some(previous=>previous.recordId===item.recordId))).toBe(true);
    const reopened=await realStore(true);expect(await reopened.listStateUpdateLatest({...realScope,appViewId:"view_versioning",search:" Procedimiento ",page:2})).toEqual(result);await verifyRealIntegrity();
  });

  it("scopes cached Attendance latest records by attendance date rather than cache date", async () => {
    const store=await realStore();await seedRealRow({local_id:"historical-date",server_id:"historical-date",sync_status:"synced",cached_at:"2026-09-02T08:00:00.000Z",values_json:JSON.stringify({...realScope,date:"2026-09-01",subjectRecordId:"person_a",subjectDisplayName:"Persona A",stateValues:[]})});
    const first=await store.listStateUpdateLatest({...realScope,date:"2026-09-01"});const next=await store.listStateUpdateLatest({...realScope,date:"2026-09-02"});
    expect(first.pagination.total).toBe(1);expect(first.items[0]).toMatchObject({date:"2026-09-01",subject:{id:"person_a"}});expect(next.pagination.total).toBe(0);expect(next.items).toEqual([]);
    const reopened=await realStore(true);expect(await reopened.listStateUpdateLatest({...realScope,date:"2026-09-01"})).toEqual(first);expect((await reopened.listStateUpdateLatest({...realScope,date:"2026-09-02"})).items).toEqual([]);await verifyRealIntegrity();
  });

  it("returns an empty cached STATE_UPDATE latest page", async () => {
    // No prepared definition or metadata exists. A COUNT row is not a metadata row.
    db.getFirstAsync.mockResolvedValue(null);
    db.getAllAsync.mockResolvedValue([]);
    const store = getLocalDatabase();

    const result = await store.listStateUpdateLatest({
      appViewId: "view_versioning",
      contractId: "contract_real_1",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "attendance",
    });

    expect(result).toEqual({
      items: [],
      pagination: {
        hasMore: false,
        page: 1,
        pageSize: 20,
        total: 0,
      },
    });
  });

  it("does not report local save success when the STATE_UPDATE outbox insert fails inside the transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    db.withTransactionAsync.mockImplementationOnce(async (task: () => Promise<void>) => {
      await expect(task()).rejects.toThrow("pending insert failed");
      throw new Error("pending insert failed");
    });
    db.runAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO pending_operations")) {
        throw new Error("pending insert failed");
      }
      return { changes: 1, lastInsertRowId: 0 };
    });
    const store = getLocalDatabase();

    await expect(store.saveStateUpdateLocally(stateUpdateSaveInput("person_a"))).rejects.toThrow("pending insert failed");

    const saveCalls = db.runAsync.mock.calls.filter(([sql]) =>
      String(sql).includes("INSERT INTO entity_records") || String(sql).includes("INSERT INTO pending_operations"),
    );

    expect(saveCalls[0][0]).toContain("INSERT INTO entity_records");
    expect(saveCalls[1][0]).toContain("INSERT INTO pending_operations");
  });

  it("persists the local RECORDS create snapshot and outbox operation in one SQLite transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    db.getFirstAsync.mockImplementation(async (sql: string, ...params: unknown[]) => {
      if (sql.includes("FROM entity_records")) {
        return recordsEntityRecordRow({
          local_id: String(params.at(-1)),
          sync_status: "pending_create",
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.createLocalRecord({
      clientRequestId: "request_1",
      contractId: "contract_1",
      entityTypeId: "entity_1",
      localId: "local_1",
      ownerKey: "org_1:user_1",
      values: { name: "Local" },
    });

    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    const transactionTask = db.withTransactionAsync.mock.calls[0][0] as () => Promise<void>;

    db.runAsync.mockClear();
    await transactionTask();

    expect(db.runAsync.mock.calls[0][0]).toContain("INSERT INTO entity_records");
    expect(db.runAsync.mock.calls[1][0]).toContain("INSERT INTO pending_operations");
  });

  it("keeps normalized relation strings when persisting RECORDS CREATE outbox payloads", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string, ...params: unknown[]) => {
      if (sql.includes("FROM entity_records")) {
        return recordsEntityRecordRow({
          local_id: String(params.at(-1)),
          sync_status: "pending_create",
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.createLocalRecord({
      clientRequestId: "request_1",
      contractId: "contract_1",
      entityTypeId: "entity_1",
      fields: [
        localDbField("relation_one", "RELATION", "ONE"),
        localDbField("relation_many", "RELATION", "MANY", true),
        localDbField("nombre", "TEXT"),
      ],
      localId: "local_1",
      ownerKey: "org_1:user_1",
      values: {
        nombre: "Local",
        relation_many: ["a", "b"],
        relation_one: "cargo_1",
      },
    });

    const outboxWrite = db.runAsync.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO pending_operations"));
    const payload = JSON.parse(String(outboxWrite?.[9]));

    expect(payload.values).toEqual({
      nombre: "Local",
      relation_many: ["a", "b"],
      relation_one: "cargo_1",
    });
  });

  it("does not report RECORDS create success when the outbox insert fails inside the transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    db.withTransactionAsync.mockImplementationOnce(async (task: () => Promise<void>) => {
      await expect(task()).rejects.toThrow("pending insert failed");
      throw new Error("pending insert failed");
    });
    db.runAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO pending_operations")) {
        throw new Error("pending insert failed");
      }
      return { changes: 1, lastInsertRowId: 0 };
    });
    const store = getLocalDatabase();

    await expect(store.createLocalRecord({
      clientRequestId: "request_1",
      contractId: "contract_1",
      entityTypeId: "entity_1",
      localId: "local_1",
      ownerKey: "org_1:user_1",
      values: { name: "Local" },
    })).rejects.toThrow("pending insert failed");

    const saveCalls = db.runAsync.mock.calls.filter(([sql]) =>
      String(sql).includes("INSERT INTO entity_records") || String(sql).includes("INSERT INTO pending_operations"),
    );

    expect(saveCalls[0][0]).toContain("INSERT INTO entity_records");
    expect(saveCalls[1][0]).toContain("INSERT INTO pending_operations");
  });

  it("persists the local RECORDS update snapshot and outbox operation in one SQLite transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return recordsEntityRecordRow({
          local_id: "local_1",
          remote_updated_at: "2026-08-24T10:00:00.000Z",
          server_id: "record_1",
          sync_status: "synced",
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.updateLocalRecord({
      contractId: "contract_1",
      entityTypeId: "entity_1",
      ownerKey: "org_1:user_1",
      recordId: "record_1",
      values: { status: "local" },
    });

    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    const transactionTask = db.withTransactionAsync.mock.calls[0][0] as () => Promise<void>;

    db.runAsync.mockClear();
    await transactionTask();

    expect(db.runAsync.mock.calls[0][0]).toContain("UPDATE entity_records");
    expect(db.runAsync.mock.calls[1][0]).toContain("INSERT INTO pending_operations");
  });

  it("normalizes relation objects before persisting RECORDS UPDATE outbox payloads", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return recordsEntityRecordRow({
          local_id: "local_1",
          remote_updated_at: "2026-08-24T10:00:00.000Z",
          server_id: "record_1",
          sync_status: "synced",
          values_json: JSON.stringify({
            cargo: {
              displayName: "Maestro Primera",
              entityTypeId: "cargos",
              id: "cargo_1",
            },
            nombre: "Juan",
            responsables: [
              { displayName: "A", entityTypeId: "personas", id: "a" },
              { displayName: "B", entityTypeId: "personas", id: "b" },
            ],
          }),
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.updateLocalRecord({
      contractId: "contract_1",
      entityTypeId: "entity_1",
      fields: [
        localDbField("cargo", "RELATION", "ONE"),
        localDbField("nombre", "TEXT"),
        localDbField("responsables", "RELATION", "MANY", true),
      ],
      ownerKey: "org_1:user_1",
      recordId: "record_1",
      values: { nombre: "Pedro" },
    });

    const outboxWrite = db.runAsync.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO pending_operations"));
    const payload = JSON.parse(String(outboxWrite?.[9]));

    expect(payload.values).toEqual({
      cargo: "cargo_1",
      nombre: "Pedro",
      responsables: ["a", "b"],
    });
  });

  it("normalizes legacy relation objects when retrying failed RECORDS UPDATE operations", async () => {
    const enrichedValues = {
      cargo: {
        displayName: "Maestro Primera",
        entityTypeId: "cargos",
        id: "cargo_1",
      },
      nombre: "Pedro",
      responsables: [
        { displayName: "A", entityTypeId: "personas", id: "a" },
        { displayName: "B", entityTypeId: "personas", id: "b" },
      ],
    };
    let entityRecordReads = 0;

    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        entityRecordReads += 1;

        return recordsEntityRecordRow({
          local_id: "local_1",
          server_id: "record_1",
          sync_status: entityRecordReads === 1 ? "failed" : "pending_update",
          values_json: JSON.stringify(enrichedValues),
        });
      }

      if (sql.includes("FROM pending_operations")) {
        return pendingOperationRow({
          id: "update_local_1",
          local_record_id: "local_1",
          operation: "UPDATE",
          payload_json: JSON.stringify({ values: enrichedValues }),
          server_record_id: "record_1",
        });
      }

      if (sql.includes("FROM entity_definitions")) {
        return recordsEntityDefinitionRow([
          localDbField("cargo", "RELATION", "ONE"),
          localDbField("nombre", "TEXT"),
          localDbField("responsables", "RELATION", "MANY", true),
        ]);
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.retryFailedRecord({
      contractId: "contract_1",
      entityTypeId: "entity_1",
      ownerKey: "org_1:user_1",
      recordId: "record_1",
    });

    const pendingUpdate = db.runAsync.mock.calls.find(([sql]) =>
      typeof sql === "string" && sql.includes("UPDATE pending_operations"),
    );
    const payload = JSON.parse(String(pendingUpdate?.[1]));

    expect(payload.values).toEqual({
      cargo: "cargo_1",
      nombre: "Pedro",
      responsables: ["a", "b"],
    });
    expect(db.runAsync.mock.calls.some(([sql]) =>
      typeof sql === "string" &&
      sql.includes("UPDATE entity_records") &&
      sql.includes("values_json"),
    )).toBe(false);
  });

  it.each([true, false])("preserves CREATE identity; normalizes relations only after proven input rejection: %s", async (rejected) => {
    const enrichedValues = {
      cargo: {
        displayName: "Maestro Primera",
        entityTypeId: "cargos",
        id: "cargo_1",
      },
      nombre: "Local",
    };
    let entityRecordReads = 0;

    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        entityRecordReads += 1;

        return recordsEntityRecordRow({
          local_id: "local_1",
          server_id: null,
          sync_status: entityRecordReads === 1 ? "failed" : "pending_create",
          values_json: JSON.stringify(enrichedValues),
        });
      }

      if (sql.includes("FROM pending_operations")) {
        return pendingOperationRow({
          client_request_id: "request_legacy_1",
          id: "create_local_1",
          local_record_id: "local_1",
          operation: "CREATE",
          last_error_code: rejected ? "INVALID_FIELD_VALUE" : null,
          payload_json: JSON.stringify({ clientRequestId: "request_legacy_1", values: enrichedValues, ...(rejected ? { lastErrorHttpStatus: 400 } : {}) }),
          server_record_id: null,
        });
      }

      if (sql.includes("FROM entity_definitions")) {
        return recordsEntityDefinitionRow([
          localDbField("cargo", "RELATION", "ONE"),
          localDbField("nombre", "TEXT"),
        ]);
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.retryFailedRecord({
      contractId: "contract_1",
      entityTypeId: "entity_1",
      ownerKey: "org_1:user_1",
      recordId: "local_1",
    });

    const pendingUpdate = db.runAsync.mock.calls.find(([sql]) =>
      typeof sql === "string" && sql.includes("UPDATE pending_operations"),
    );
    const payload = JSON.parse(String(pendingUpdate?.[1]));

    expect(payload).toEqual({
      clientRequestId: "request_legacy_1",
      values: rejected ? {
        cargo: "cargo_1",
        nombre: "Local",
      } : enrichedValues,
    });
  });

  it("does not rewrite a failed RECORDS operation when the entity definition is missing on retry", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return recordsEntityRecordRow({
          local_id: "local_1",
          server_id: "record_1",
          sync_status: "failed",
          values_json: JSON.stringify({
            cargo: {
              displayName: "Maestro Primera",
              entityTypeId: "cargos",
              id: "cargo_1",
            },
          }),
        });
      }

      if (sql.includes("FROM pending_operations")) {
        return pendingOperationRow({
          id: "update_local_1",
          local_record_id: "local_1",
          operation: "UPDATE",
          payload_json: JSON.stringify({ values: { cargo: { id: "cargo_1" } } }),
          server_record_id: "record_1",
        });
      }

      if (sql.includes("FROM entity_definitions")) {
        return null;
      }

      return null;
    });
    const store = getLocalDatabase();

    await expect(store.retryFailedRecord({
      contractId: "contract_1",
      entityTypeId: "entity_1",
      ownerKey: "org_1:user_1",
      recordId: "record_1",
    })).rejects.toThrow("No se encontro una definicion local para reintentar el registro.");

    expect(db.withTransactionAsync).not.toHaveBeenCalled();
    expect(db.runAsync.mock.calls.some(([sql]) => typeof sql === "string" && sql.includes("UPDATE pending_operations"))).toBe(false);
    expect(db.runAsync.mock.calls.some(([sql]) => typeof sql === "string" && sql.includes("UPDATE entity_records"))).toBe(false);
  });

  it("does not report RECORDS update success when the outbox write fails inside the transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return recordsEntityRecordRow({
          local_id: "local_1",
          server_id: "record_1",
          sync_status: "synced",
        });
      }

      return null;
    });
    db.withTransactionAsync.mockImplementationOnce(async (task: () => Promise<void>) => {
      await expect(task()).rejects.toThrow("pending insert failed");
      throw new Error("pending insert failed");
    });
    db.runAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO pending_operations")) {
        throw new Error("pending insert failed");
      }
      return { changes: 1, lastInsertRowId: 0 };
    });
    const store = getLocalDatabase();

    await expect(store.updateLocalRecord({
      contractId: "contract_1",
      entityTypeId: "entity_1",
      ownerKey: "org_1:user_1",
      recordId: "record_1",
      values: { status: "local" },
    })).rejects.toThrow("pending insert failed");
  });

  it("commits RECORDS remote completion as one transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    mockCurrentRecordsOperation();
    const store = getLocalDatabase();

    await store.completePendingOperation(recordsPendingOperation(), remoteRecord("record_1"));

    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    const transactionTask = db.withTransactionAsync.mock.calls[0][0] as () => Promise<void>;

    db.runAsync.mockClear();
    await transactionTask();

    expect(db.runAsync.mock.calls[0][0]).toContain("DELETE FROM entity_records");
    expect(db.runAsync.mock.calls[1][0]).toContain("DELETE FROM pending_operations");
    expect(db.runAsync.mock.calls[2][0]).toContain("UPDATE entity_records");
    expect(db.runAsync.mock.calls[2][0]).toContain("sync_status = ?");
  });

  it("does not leave RECORDS completion half-applied when the outbox delete fails inside the transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    mockCurrentRecordsOperation();
    db.withTransactionAsync.mockImplementationOnce(async (task: () => Promise<void>) => {
      await expect(task()).rejects.toThrow("delete failed");
      throw new Error("delete failed");
    });
    db.runAsync.mockImplementation(async (sql: string) => {
      if (sql === "DELETE FROM pending_operations WHERE id = ?") {
        throw new Error("delete failed");
      }
      return { changes: 1, lastInsertRowId: 0 };
    });
    const store = getLocalDatabase();

    await expect(store.completePendingOperation(recordsPendingOperation(), remoteRecord("record_1"))).rejects.toThrow("delete failed");
  });

  it("commits RECORDS conflict metadata and outbox error as one transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    mockCurrentRecordsOperation();
    const store = getLocalDatabase();

    await store.markPendingOperationConflict(
      recordsPendingOperation(),
      remoteRecord("record_1"),
      "REMOTE_VERSION_CHANGED",
      "changed",
    );

    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    const transactionTask = db.withTransactionAsync.mock.calls[0][0] as () => Promise<void>;

    db.runAsync.mockClear();
    await transactionTask();

    expect(db.runAsync.mock.calls[0][0]).toContain("UPDATE pending_operations");
    expect(db.runAsync.mock.calls[1][0]).toContain("sync_status = 'conflict'");
  });

  it("resolves RECORDS conflict with local relation cache keys as server record ids", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string, ...params: unknown[]) => {
      if (sql.includes("FROM entity_records") && sql.includes("(local_id = ? OR server_id = ?)")) {
        return recordsEntityRecordRow({
          local_id: "local_person_1",
          remote_updated_at: "2026-09-10T10:00:00.000Z",
          server_id: "person_server_1",
          sync_status: "conflict",
          values_json: JSON.stringify({
            cargo: "local_cargo_cache_1",
            nombre: "Jose",
          }),
        });
      }

      if (sql.includes("SELECT server_id") && params.includes("local_cargo_cache_1")) {
        return { server_id: "cargo_server_1" };
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.resolveRecordConflictWithLocal({
      api: {
        getEntityRecord: async () => ({
          record: {
            displayName: "Jose",
            id: "person_server_1",
            updatedAt: "2026-09-10T12:00:00.000Z",
            values: { cargo: { displayName: "Opco Cargo", entityTypeId: "entity_cargo", id: "other_cargo" } },
          },
        }),
      },
      contractId: "contract_1",
      entityTypeId: "entity_1",
      fields: [
        {
          active: true,
          config: {
            relation: {
              relationKind: "ONE",
              targetEntityTypeId: "entity_cargo",
            },
          },
          id: "field_cargo",
          key: "cargo",
          name: "Cargo",
          order: 1,
          required: false,
          type: "RELATION",
        },
      ],
      ownerKey: "org_1:user_1",
      recordId: "local_person_1",
      token: "token_1",
    });

    const pendingUpdateCall = db.runAsync.mock.calls.find(([sql]) => String(sql).includes("UPDATE pending_operations"));

    expect(pendingUpdateCall?.[1]).toBe(JSON.stringify({
      values: {
        cargo: "cargo_server_1",
        nombre: "Jose",
      },
    }));
  });

  it("does not leave RECORDS conflict half-applied when the record conflict write fails inside the transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    mockCurrentRecordsOperation();
    db.withTransactionAsync.mockImplementationOnce(async (task: () => Promise<void>) => {
      await expect(task()).rejects.toThrow("conflict failed");
      throw new Error("conflict failed");
    });
    db.runAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("sync_status = 'conflict'")) {
        throw new Error("conflict failed");
      }
      return { changes: 1, lastInsertRowId: 0 };
    });
    const store = getLocalDatabase();

    await expect(store.markPendingOperationConflict(
      recordsPendingOperation(),
      remoteRecord("record_1"),
      "REMOTE_VERSION_CHANGED",
      "changed",
    )).rejects.toThrow("conflict failed");
  });

  it("commits RECORDS definitive failure as one transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    mockCurrentRecordsOperation();
    const store = getLocalDatabase();

    await store.failPendingOperation(recordsPendingOperation(), "INVALID_RELATION", "invalid", {
      relationDiagnostics: {
        fields: [
          {
            fieldId: "field_cargo_full",
            fieldName: "Cargo",
            relatedEntityTypeId: "entity_cargo_full",
            submittedRecordIds: ["cargo_missing_full"],
          },
        ],
      },
    }, 400);

    expect(db.withTransactionAsync).toHaveBeenCalledOnce();
    const transactionTask = db.withTransactionAsync.mock.calls[0][0] as () => Promise<void>;

    db.runAsync.mockClear();
    await transactionTask();

    expect(db.runAsync.mock.calls[0][0]).toContain("UPDATE pending_operations");
    expect(db.runAsync.mock.calls[0][4]).toEqual(expect.stringContaining("\"lastErrorHttpStatus\":400"));
    expect(db.runAsync.mock.calls[0][4]).toEqual(expect.stringContaining("\"field_cargo_full\""));
    expect(db.runAsync.mock.calls[1][0]).toContain("UPDATE entity_records");
  });

  it("does not leave RECORDS failure half-applied when the record status write fails inside the transaction", async () => {
    // This test targets business work after the now-transactional initialization.
    await getLocalDatabase().getSelectedContractId();
    db.withTransactionAsync.mockClear();
    mockCurrentRecordsOperation();
    db.withTransactionAsync.mockImplementationOnce(async (task: () => Promise<void>) => {
      await expect(task()).rejects.toThrow("failure write failed");
      throw new Error("failure write failed");
    });
    db.runAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("UPDATE entity_records")) {
        throw new Error("failure write failed");
      }
      return { changes: 1, lastInsertRowId: 0 };
    });
    const store = getLocalDatabase();

    await expect(store.failPendingOperation(recordsPendingOperation(), "VALIDATION", "invalid")).rejects.toThrow("failure write failed");
  });

  it("detects RECORDS outbox consistency issues without exposing raw identifiers", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("ORPHANED_LOCAL_INTENT")) {
        return [
          {
            code: "ORPHANED_LOCAL_INTENT",
            local_record_id: "local_secret_1",
            operation: null,
            operation_id: null,
            sync_status: "pending_update",
          },
          {
            code: "ORPHANED_OUTBOX",
            local_record_id: "local_secret_2",
            operation: "CREATE",
            operation_id: "create_local_secret_2",
            sync_status: null,
          },
          {
            code: "INCONSISTENT_COMPLETION",
            local_record_id: "local_secret_3",
            operation: "UPDATE",
            operation_id: "update_local_secret_3",
            sync_status: "synced",
          },
        ];
      }

      return [];
    });
    const store = getLocalDatabase();

    const consistency = await store.getRecordOutboxConsistency({
      contractId: "contract_sensitive",
      entityTypeId: "entity_sensitive",
      ownerKey: "org_sensitive:user_sensitive",
    });

    expect(consistency.ok).toBe(false);
    expect(consistency.issueCounts).toEqual({
      INCONSISTENT_COMPLETION: 1,
      ORPHANED_LOCAL_INTENT: 1,
      ORPHANED_OUTBOX: 1,
    });
    expect(JSON.stringify(consistency)).not.toContain("secret");
    expect(consistency.issues.map((issue) => issue.code)).toEqual([
      "ORPHANED_LOCAL_INTENT",
      "ORPHANED_OUTBOX",
      "INCONSISTENT_COMPLETION",
    ]);
  });

  it("creates three persisted STATE_UPDATE intents for three different Attendance people", async () => {
    const savedRows = new Map<string, ReturnType<typeof stateUpdateEntityRecordRow>>();

    db.getFirstAsync.mockImplementation(async (sql: string, ...params: unknown[]) => {
      if (sql.includes("FROM entity_records")) {
        return savedRows.get(String(params.at(-1))) ?? null;
      }

      return null;
    });
    db.runAsync.mockImplementation(async (sql: string, ...params: unknown[]) => {
      if (sql.includes("INSERT INTO entity_records")) {
        const localId = String(params[0]);

        savedRows.set(localId, stateUpdateEntityRecordRow({
          display_name: String(params[5]),
          local_id: localId,
          sync_status: params[9],
          values_json: String(params[6]),
        }));
      }
      return { changes: 1, lastInsertRowId: 0 };
    });
    const store = getLocalDatabase();

    await store.saveStateUpdateLocally(stateUpdateSaveInput("person_a"));
    await store.saveStateUpdateLocally(stateUpdateSaveInput("person_b"));
    await store.saveStateUpdateLocally(stateUpdateSaveInput("person_c"));

    const recordInserts = db.runAsync.mock.calls.filter(([sql]) => String(sql).includes("INSERT INTO entity_records"));
    const operationInserts = db.runAsync.mock.calls.filter(([sql]) => String(sql).includes("INSERT INTO pending_operations"));

    expect(recordInserts).toHaveLength(3);
    expect(operationInserts).toHaveLength(3);
    expect(new Set(recordInserts.map((call) => call[0])).size).toBe(1);
    expect(new Set(recordInserts.map((call) => call[1])).size).toBe(3);
    expect(recordInserts.map((call) => call[1])).toEqual([
      expect.stringContaining("person_a"),
      expect.stringContaining("person_b"),
      expect.stringContaining("person_c"),
    ]);
  });

  it("keeps the clientRequestId when repeated Attendance update-current save has the same intention", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations")) {
        return stateUpdateDiagnosticsRow({
          client_request_id: "stable-client-request",
          local_record_id: "state_update_view_attendance_2026_08_26_person_a",
          payload_json: JSON.stringify({
            appViewId: "view_attendance",
            clientRequestId: "stable-client-request",
            date: "2026-08-26",
            expectedUpdatedAt: null,
            historyMode: "update-current",
            stateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
            subjectDisplayName: "Persona person_a",
            subjectRecordId: "person_a",
            uniqueness: "subject-date",
          }),
        });
      }

      if (sql.includes("FROM entity_records")) {
        return stateUpdateEntityRecordRow({
          local_id: "state_update_view_attendance_2026_08_26_person_a",
          sync_status: "pending_update",
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.saveStateUpdateLocally(stateUpdateSaveInput("person_a", "present_option"));
    await store.saveStateUpdateLocally(stateUpdateSaveInput("person_a", "present_option"));

    const operationInserts = db.runAsync.mock.calls.filter(([sql]) => String(sql).includes("INSERT INTO pending_operations"));

    expect(operationInserts).toHaveLength(2);
    expect(new Set(operationInserts.map((call) => call[1])).size).toBe(1);
    expect(operationInserts[0][2]).toBe("stable-client-request");
    expect(operationInserts[1][2]).toBe("stable-client-request");
    expect(String(operationInserts[1][9])).toContain("present_option");
  });

  it("rotates the clientRequestId when consolidated Attendance update-current payload changes", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM pending_operations")) {
        return stateUpdateDiagnosticsRow({
          client_request_id: "stable-client-request",
          local_record_id: "state_update_view_attendance_2026_08_26_person_a",
          payload_json: JSON.stringify({
            appViewId: "view_attendance",
            clientRequestId: "stable-client-request",
            date: "2026-08-26",
            historyMode: "update-current",
            stateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
            subjectDisplayName: "Persona person_a",
            subjectRecordId: "person_a",
            uniqueness: "subject-date",
          }),
        });
      }

      if (sql.includes("FROM entity_records")) {
        return stateUpdateEntityRecordRow({
          local_id: "state_update_view_attendance_2026_08_26_person_a",
          sync_status: "pending_update",
        });
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.saveStateUpdateLocally(stateUpdateSaveInput("person_a", "absent_option"));

    const operationInserts = db.runAsync.mock.calls.filter(([sql]) => String(sql).includes("INSERT INTO pending_operations"));

    expect(operationInserts).toHaveLength(1);
    expect(operationInserts[0][2]).not.toBe("stable-client-request");
    expect(String(operationInserts[0][9])).toContain("absent_option");
  });

  it("uses scoped local ids for new remote records so legacy rows from another scope cannot steal the current scope", async () => {
    const store = getLocalDatabase();
    const records = Array.from({ length: 388 }, (_, index) => remoteRecord(`persona_${index + 1}`));

    await store.upsertRemoteRecords({
      contractId: "contract_1",
      entityTypeId: "personas",
      ownerKey: "org_1:user_brenda",
      records,
    });

    const recordInserts = db.runAsync.mock.calls.filter(([sql]) =>
      typeof sql === "string" && sql.includes("INSERT INTO entity_records"),
    );
    const localIds = recordInserts.map(([, localId]) => localId);

    expect(recordInserts).toHaveLength(388);
    expect(localIds).toHaveLength(new Set(localIds).size);
    expect(parseLocalScopeKey(String(localIds[0]), "remote-record")).not.toBeNull();
    expect(localIds).not.toContain("persona_1");
  });

  it("keeps the same server_id isolated across owner, contract, and entity scopes", async () => {
    const store = getLocalDatabase();

    await store.upsertRemoteRecords({
      contractId: "contract_1",
      entityTypeId: "personas",
      ownerKey: "org_1:user_1",
      records: [remoteRecord("shared_server_record")],
    });
    await store.upsertRemoteRecords({
      contractId: "contract_1",
      entityTypeId: "personas",
      ownerKey: "org_1:user_2",
      records: [remoteRecord("shared_server_record")],
    });
    await store.upsertRemoteRecords({
      contractId: "contract_2",
      entityTypeId: "personas",
      ownerKey: "org_1:user_1",
      records: [remoteRecord("shared_server_record")],
    });
    await store.upsertRemoteRecords({
      contractId: "contract_1",
      entityTypeId: "equipos",
      ownerKey: "org_1:user_1",
      records: [remoteRecord("shared_server_record")],
    });

    const recordInserts = db.runAsync.mock.calls.filter(([sql]) =>
      typeof sql === "string" && sql.includes("INSERT INTO entity_records"),
    );
    const localIds = recordInserts.map(([, localId]) => String(localId));

    expect(recordInserts).toHaveLength(4);
    expect(new Set(localIds).size).toBe(4);
    expect(recordInserts.map((call) => call.slice(1, 6))).toEqual([
      [localScopeKey("remote-record", ["org_1:user_1", "contract_1", "personas", "shared_server_record"]), "shared_server_record", "org_1:user_1", "contract_1", "personas"],
      [localScopeKey("remote-record", ["org_1:user_2", "contract_1", "personas", "shared_server_record"]), "shared_server_record", "org_1:user_2", "contract_1", "personas"],
      [localScopeKey("remote-record", ["org_1:user_1", "contract_2", "personas", "shared_server_record"]), "shared_server_record", "org_1:user_1", "contract_2", "personas"],
      [localScopeKey("remote-record", ["org_1:user_1", "contract_1", "equipos", "shared_server_record"]), "shared_server_record", "org_1:user_1", "contract_1", "equipos"],
    ]);
  });

  it("preserves an existing current-scope local id when refreshing a known remote record", async () => {
    db.getFirstAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return {
          cached_at: "2026-08-24T10:00:00.000Z",
          conflict_remote_display_name: null,
          conflict_remote_updated_at: null,
          conflict_remote_values_json: null,
          contract_id: "contract_1",
          display_name: "Persona 1",
          entity_type_id: "personas",
          local_id: "legacy_current_local_id",
          owner_key: "org_1:user_brenda",
          remote_updated_at: "2026-08-24T10:00:00.000Z",
          server_id: "persona_1",
          sync_error_code: null,
          sync_error_message: null,
          sync_status: "synced",
          values_json: "{}",
        };
      }

      return null;
    });
    const store = getLocalDatabase();

    await store.upsertRemoteRecords({
      contractId: "contract_1",
      entityTypeId: "personas",
      ownerKey: "org_1:user_brenda",
      records: [remoteRecord("persona_1")],
    });

    const recordInsert = db.runAsync.mock.calls.find(([sql]) =>
      typeof sql === "string" && sql.includes("INSERT INTO entity_records"),
    );

    expect(recordInsert?.[1]).toBe("legacy_current_local_id");
  });

  it("marks storage unavailable when SQLite open fails", async () => {
    sqliteMock.openDatabaseAsync.mockRejectedValueOnce(new Error("OPFS access handle unavailable"));
    const store = getLocalDatabase();

    await expect(store.getSelectedContractId()).rejects.toMatchObject({ code: "SQLITE_UNAVAILABLE" });
    expect(getLocalDatabaseStorageState()).toMatchObject({
      cause: "STORAGE_UNAVAILABLE",
      destructiveRecoveryAvailable: true,
      errorCode: "SQLITE_UNAVAILABLE",
      retryable: true,
      status: "unavailable",
    });
  });

  it("classifies OPFS Access Handle contention separately from unavailable storage", async () => {
    const accessHandleError = new Error(
      "Failed to execute 'createSyncAccessHandle' on 'FileSystemFileHandle': Access Handles cannot be created if there is another open Access Handle or Writable stream associated with the same file.",
    );
    accessHandleError.name = "NoModificationAllowedError";
    sqliteMock.openDatabaseAsync.mockRejectedValueOnce(accessHandleError);
    const store = getLocalDatabase();

    await expect(store.getSelectedContractId()).rejects.toMatchObject({ code: "SQLITE_UNAVAILABLE" });
    expect(getLocalDatabaseStorageState()).toMatchObject({
      cause: "ACCESS_HANDLE_BUSY",
      destructiveRecoveryAvailable: false,
      errorCode: "SQLITE_UNAVAILABLE",
      retryable: true,
      status: "unavailable",
      technicalMessage: expect.stringContaining("createSyncAccessHandle"),
    });
  });

  it("retries after an OPFS Access Handle is released without deleting SQLite", async () => {
    const accessHandleError = new Error("createSyncAccessHandle failed because another open Access Handle exists");

    sqliteMock.openDatabaseAsync
      .mockRejectedValueOnce(accessHandleError)
      .mockResolvedValueOnce(db);
    const store = getLocalDatabase();

    await expect(store.getSelectedContractId()).rejects.toMatchObject({ code: "SQLITE_UNAVAILABLE" });
    await expect(retryLocalDatabaseInitialization()).resolves.toBe(db);

    expect(getLocalDatabaseStorageState()).toMatchObject({ status: "ready" });
    expect(sqliteMock.deleteDatabaseAsync).not.toHaveBeenCalled();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it("recovers the singleton after a failed open promise when retry succeeds", async () => {
    sqliteMock.openDatabaseAsync
      .mockRejectedValueOnce(new Error("open failed"))
      .mockResolvedValueOnce(db);
    const store = getLocalDatabase();

    await expect(store.getSelectedContractId()).rejects.toMatchObject({ code: "SQLITE_UNAVAILABLE" });
    await expect(retryLocalDatabaseInitialization()).resolves.toBe(db);

    expect(getLocalDatabaseStorageState()).toMatchObject({ status: "ready" });
    expect(sqliteMock.deleteDatabaseAsync).not.toHaveBeenCalled();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it("coalesces concurrent explicit recovery and keeps ready operations on the singleton", async () => {
    sqliteMock.openDatabaseAsync.mockRejectedValueOnce(new Error("open failed")).mockResolvedValue(db);
    const store = getLocalDatabase();
    await expect(store.getSelectedContractId()).rejects.toMatchObject({ code: "SQLITE_UNAVAILABLE" });
    await Promise.all([retryLocalDatabaseInitialization(), retryLocalDatabaseInitialization()]);
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
    await retryLocalDatabaseInitialization();
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
    expect(sqliteMock.deleteDatabaseAsync).not.toHaveBeenCalled();
  });

  it("keeps storage unavailable when retry fails again", async () => {
    sqliteMock.openDatabaseAsync.mockRejectedValue(new Error("open failed"));
    const store = getLocalDatabase();

    await expect(store.getSelectedContractId()).rejects.toMatchObject({ code: "SQLITE_UNAVAILABLE" });
    await expect(retryLocalDatabaseInitialization()).rejects.toMatchObject({ code: "SQLITE_UNAVAILABLE" });

    expect(getLocalDatabaseStorageState()).toMatchObject({
      errorCode: "SQLITE_UNAVAILABLE",
      status: "unavailable",
    });
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it("does not advance schema version when migrations fail", async () => {
    db.execAsync.mockRejectedValueOnce(new Error("migration failed"));
    const store = getLocalDatabase();

    await expect(store.getSelectedContractId()).rejects.toMatchObject({ code: "SQLITE_UNAVAILABLE" });

    expect(db.runAsync.mock.calls.filter((call) => call[1] === "schema_version")).toHaveLength(0);
    expect(__getLocalDatabaseDebugStateForTests()).toMatchObject({
      hasDatabase: false,
      migratedSchemaVersion: null,
      storageState: {
        cause: "MIGRATION_FAILED",
        status: "unavailable",
      },
    });
  });

  it("does not reset the database without explicit confirmation", async () => {
    await expect(resetLocalDatabaseAfterConfirmation({ confirmed: false })).rejects.toThrow(/confirmation/i);

    expect(sqliteMock.deleteDatabaseAsync).not.toHaveBeenCalled();
  });

  it("counts local changes at risk before destructive recovery", async () => {
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM entity_records")) {
        return [
          { sync_status: "pending_create", total: 2 },
          { sync_status: "pending_update", total: 3 },
          { sync_status: "failed", total: 1 },
          { sync_status: "conflict", total: 4 },
        ];
      }

      return [];
    });

    await expect(getLocalDatabaseRecoverySummary()).resolves.toEqual({
      canCount: true,
      conflictCount: 4,
      failedCount: 1,
      pendingCreateCount: 2,
      pendingUpdateCount: 3,
      totalAtRiskCount: 10,
    });
  });

  it("deletes local SQLite only after confirmation and recreates schema", async () => {
    await resetLocalDatabaseAfterConfirmation({ confirmed: true });

    expect(sqliteMock.deleteDatabaseAsync).toHaveBeenCalledWith("opco-client-v10-epoch2.db");
    expect(sqliteMock.openDatabaseAsync).toHaveBeenCalledTimes(1);
    expect(getLocalDatabaseStorageState()).toMatchObject({ status: "ready" });
  });
});

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function createMockDatabase(): MockDatabase {
  return {
    closeAsync: vi.fn(async () => undefined),
    execAsync: vi.fn(async () => undefined),
    getAllAsync: vi.fn(async (sql: string) => {
      if (sql.includes("PRAGMA table_info(entity_records)")) {
        return [
          { name: "remote_updated_at" },
          { name: "conflict_remote_values_json" },
          { name: "conflict_remote_display_name" },
          { name: "conflict_remote_updated_at" },
        ];
      }

      if (sql.includes("PRAGMA table_info(context_snapshot)")) {
        return [{ name: "owner_key" }];
      }

      if (sql.includes("PRAGMA table_info(app_views)")) {
        return [{ name: "owner_key" }];
      }

      if (sql.includes("PRAGMA table_info(app_view_definitions)")) {
        return [{ name: "owner_key" }];
      }

      if (sql.includes("PRAGMA table_info(sync_telemetry)")) {
        return [{ name: "entity_type_id" }];
      }

      return [];
    }),
    getFirstAsync: vi.fn(async () => null),
    runAsync: vi.fn(async () => ({ changes: 1, lastInsertRowId: 0 })),
    withTransactionAsync: vi.fn(async (task: () => Promise<void>) => task()),
  };
}

function remoteRecord(id: string) {
  return {
    displayName: id,
    id,
    updatedAt: "2026-08-24T10:00:00.000Z",
    values: { nombre: id },
  };
}

function recordsEntityRecordRow(overrides: Record<string, unknown> = {}) {
  return {
    cached_at: "2026-08-24T10:00:00.000Z",
    conflict_remote_display_name: null,
    conflict_remote_updated_at: null,
    conflict_remote_values_json: null,
    contract_id: "contract_1",
    display_name: "Local",
    entity_type_id: "entity_1",
    local_id: "local_1",
    owner_key: "org_1:user_1",
    remote_updated_at: null,
    server_id: null,
    sync_error_code: null,
    sync_error_message: null,
    sync_status: "pending_create",
    values_json: JSON.stringify({ name: "Local" }),
    ...overrides,
  };
}

function recordsEntityDefinitionRow(fields: EntityField[]) {
  const definition: EntityDefinition = {
    active: true,
    fields,
    icon: null,
    id: "entity_1",
    name: "Entity",
    slug: "entity",
  };

  return {
    definition_json: JSON.stringify(definition),
    synced_at: "2026-08-24T10:00:00.000Z",
  };
}

function localDbField(
  key: string,
  type: EntityField["type"],
  relationKind?: "ONE" | "MANY",
  multiple = false,
): EntityField {
  return {
    active: true,
    config: relationKind ? { relation: { relationKind } } : {},
    id: `field_${key}`,
    key,
    multiple,
    name: key,
    order: 1,
    required: false,
    type,
  };
}

function pendingOperationRow(overrides: Record<string, unknown> = {}) {
  return {
    attempts: 1,
    client_request_id: "request_1",
    contract_id: "contract_1",
    created_at: "2026-08-24T10:00:00.000Z",
    entity_type_id: "entity_1",
    id: "create_local_1",
    last_error_code: null,
    last_error_message: null,
    local_record_id: "local_1",
    operation: "CREATE",
    owner_key: "org_1:user_1",
    payload_json: JSON.stringify({ clientRequestId: "request_1", values: { name: "Local" } }),
    server_record_id: null,
    updated_at: "2026-08-24T10:00:00.000Z",
    ...overrides,
  };
}

function mockCurrentRecordsOperation() {
  db.getFirstAsync.mockImplementation(async (sql: string) => {
    if (sql.includes("FROM pending_operations") && sql.includes("WHERE id = ?")) {
      return pendingOperationRow();
    }

    if (sql.includes("COUNT(*) AS total FROM pending_operations")) {
      return { total: 0 };
    }

    return null;
  });
}

function recordsPendingOperation(overrides: Partial<PendingOperation> = {}): PendingOperation {
  return {
    attempts: 1,
    clientRequestId: "request_1",
    contractId: "contract_1",
    createdAt: "2026-08-24T10:00:00.000Z",
    entityTypeId: "entity_1",
    id: "create_local_1",
    lastErrorCode: null,
    lastErrorMessage: null,
    localRecordId: "local_1",
    operation: "CREATE",
    ownerKey: "org_1:user_1",
    payload: { clientRequestId: "request_1", values: { name: "Local" } },
    serverRecordId: null,
    updatedAt: "2026-08-24T10:00:00.000Z",
    ...overrides,
  };
}

function stateUpdatePendingOperation(overrides: Partial<PendingOperation> = {}): PendingOperation {
  return {
    attempts: 1,
    clientRequestId: "client-request-id-current-1",
    contractId: "contract_real_1",
    createdAt: "2026-08-26T10:00:00.000Z",
    entityTypeId: "attendance",
    id: "state_update_pending_1",
    lastErrorCode: null,
    lastErrorMessage: null,
    localRecordId: "state_update_local_record_1",
    operation: "STATE_UPDATE",
    ownerKey: "org_1:user_1",
    payload: {
      appViewId: "attendance_view_real_1",
      clientRequestId: "client-request-id-current-1",
      date: "2026-08-26",
      extraValues: { shift_field: "turno_a" },
      historyMode: "update-current",
      stateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
      subjectDisplayName: "Persona segura",
      subjectRecordId: "person_real_1",
      uniqueness: "subject-date",
    },
    serverRecordId: null,
    updatedAt: "2026-08-26T10:01:00.000Z",
    ...overrides,
  };
}

function stateUpdateConflictResult() {
  return {
    existing: {
      extraValues: { shift_field: "turno_b" },
      recordId: "attendance_remote_1",
      stateValues: [{ fieldId: "status_field", label: "Ausente", optionId: "absent_option" }],
      updatedAt: "2026-08-26T12:00:00.000Z",
    },
    extraValues: [{
      fieldId: "shift_field",
      fieldLabel: "Turno",
      fieldType: "SELECT",
      localValue: "turno_a",
      remoteValue: "turno_b",
    }],
    requested: {
      extraValues: { shift_field: "turno_a" },
      stateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
    },
    result: "CONFLICT" as const,
    subjectRecordId: "person_real_1",
  };
}

function stateUpdateDiagnosticsRow(overrides: Record<string, unknown>) {
  return {
    attempts: 2,
    client_request_id: "client-request-id-current-1",
    contract_id: "contract_real_1",
    created_at: "2026-08-26T10:00:00.000Z",
    definition_json: JSON.stringify({
      appView: {
        config: { workflowKey: "attendance" },
        id: "attendance_view_real_1",
        icon: null,
        name: "Attendance",
        slug: "attendance",
        sortOrder: 1,
        type: "WORKFLOW",
      },
      dateFieldId: "date_field",
      extraFields: [{ id: "motivo" }],
      historyMode: "update-current",
      kind: "state-update",
      sourceEntityTypeId: "personas",
      stateFields: [
        {
          fieldId: "status_field",
          label: "Estado",
          options: [
            { label: "Presente", optionId: "present_option" },
            { label: "Ausente", optionId: "absent_option" },
          ],
          required: true,
        },
      ],
      subjectFieldId: "persona",
      targetEntityTypeId: "attendance",
      uniqueness: "subject-date",
    }),
    definition_status: "ready",
    definition_workflow_key: "attendance",
    entity_type_id: "attendance",
    id: "state_update_local_1",
    last_error_code: null,
    last_error_message: null,
    local_record_id: "state_update_local_record_1",
    operation: "STATE_UPDATE",
    owner_key: "org_real:user_real",
    payload_json: "{}",
    record_cached_at: "2026-08-26T10:01:00.000Z",
    record_sync_error_code: null,
    record_sync_error_message: null,
    record_sync_status: "syncing",
    server_record_id: null,
    updated_at: "2026-08-26T10:02:00.000Z",
    ...overrides,
  };
}

function stateUpdateLocalDiagnosticsRow(overrides: Record<string, unknown>) {
  return {
    cached_at: "2026-08-26T10:01:00.000Z",
    conflict_remote_display_name: null,
    conflict_remote_updated_at: null,
    conflict_remote_values_json: null,
    contract_id: "contract_real_1",
    definition_json: JSON.stringify({
      appView: {
        config: { workflowKey: "attendance" },
        id: "attendance_view_real_1",
        icon: null,
        name: "Attendance",
        slug: "attendance",
        sortOrder: 1,
        type: "WORKFLOW",
      },
      kind: "state-update",
    }),
    definition_status: "ready",
    definition_workflow_key: "attendance",
    display_name: "Persona segura",
    entity_type_id: "attendance",
    local_id: "state_update_local_record_1",
    owner_key: "org_real:user_real",
    pending_operation_id: null,
    remote_updated_at: null,
    server_id: null,
    sync_error_code: null,
    sync_error_message: null,
    sync_status: "pending_update",
    values_json: JSON.stringify({
      appViewId: "attendance_view_real_1",
      date: "2026-08-26",
      stateValues: [{ fieldId: "status_field", optionId: "present_option" }],
      subjectRecordId: "person_real_1",
    }),
    ...overrides,
  };
}

function stateUpdateEntityRecordRow(overrides: Record<string, unknown>) {
  return {
    cached_at: "2026-08-26T10:01:00.000Z",
    conflict_remote_display_name: null,
    conflict_remote_updated_at: null,
    conflict_remote_values_json: null,
    contract_id: "contract_real_1",
    display_name: "Persona segura",
    entity_type_id: "attendance",
    local_id: "state_update_attendance_2026_08_26_person_real_1",
    owner_key: "org_1:user_1",
    remote_updated_at: null,
    server_id: null,
    sync_error_code: null,
    sync_error_message: null,
    sync_status: "pending_update",
    values_json: JSON.stringify({
      appViewId: "attendance_view_real_1",
      date: "2026-08-26",
      stateValues: [{ fieldId: "status_field", optionId: "present_option" }],
      subjectDisplayName: "Persona segura",
      subjectRecordId: "person_real_1",
    }),
    ...overrides,
  };
}

function stateUpdatePendingOperationRow(overrides: Record<string, unknown>) {
  return {
    attempts: 1,
    client_request_id: "client_request_timeout_1",
    contract_id: "contract_real_1",
    created_at: "2026-08-27T10:00:00.000Z",
    entity_type_id: "attendance",
    id: "state_update_local_1",
    last_error_code: "OpcoNetworkError",
    last_error_message: "La solicitud a Opco agoto el tiempo de espera.",
    local_record_id: "state_update_attendance_2026_08_26_person_real_1",
    operation: "STATE_UPDATE",
    owner_key: "org_1:user_1",
    payload_json: JSON.stringify({
      appViewId: "attendance_view_real_1",
      clientRequestId: "client_request_timeout_1",
      date: "2026-08-26",
      historyMode: "update-current",
      stateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
      subjectDisplayName: "Persona segura",
      subjectRecordId: "person_real_1",
      uniqueness: "subject-date",
    }),
    server_record_id: null,
    updated_at: "2026-08-27T10:00:12.000Z",
    ...overrides,
  };
}

function stateUpdateRequestHistoryEvent(
  overrides: Partial<StateUpdateRequestHistoryEvent> = {},
): StateUpdateRequestHistoryEvent {
  return {
    abortControllerTriggered: false,
    diagnosticOperation: "SAVE",
    diagnosticRequestId: "opco_diag_1",
    diagnosticSyncRunId: "sync_1",
    errorCode: null,
    fetchResolvedAt: "2026-08-29T10:00:00.100Z",
    httpStatus: 200,
    interpretation: "success",
    method: "POST",
    pathTemplate: "/api/v1/contracts/:contractId/views/:appViewId/workflow/state-update",
    requestCompletedAt: "2026-08-29T10:00:00.300Z",
    requestDurationMs: 300,
    requestStartedAt: "2026-08-29T10:00:00.000Z",
    responseBodyStartedAt: "2026-08-29T10:00:00.200Z",
    responseParsedAt: "2026-08-29T10:00:00.300Z",
    responseRequestId: "opco_diag_1",
    responseStarted: true,
    serverTiming: [],
    timeoutMs: 12000,
    ...overrides,
  };
}

function stateUpdateSaveInput(subjectRecordId: string, optionId = "present_option") {
  return {
    appViewId: "view_attendance",
    contractId: "contract_real_1",
    date: "2026-08-26",
    historyMode: "update-current" as const,
    ownerKey: "org_1:user_1",
    stateFields: [{
      fieldId: "status_field",
      label: "Estado",
      options: [
        { label: "Presente", optionId: "present_option" },
        { label: "Ausente", optionId: "absent_option" },
      ],
      required: true,
    }],
    stateValues: [{ fieldId: "status_field", optionId }],
    subjectDisplayName: `Persona ${subjectRecordId}`,
    subjectRecordId,
    targetEntityTypeId: "attendance",
    uniqueness: "subject-date" as const,
  };
}

function stateUpdateMultiStateSaveInput(subjectRecordId: string) {
  return {
    appViewId: "view_versioning",
    contractId: "contract_real_1",
    historyMode: "append" as const,
    ownerKey: "org_1:user_1",
    stateFields: [
      {
        fieldId: "status_field",
        label: "Estatus",
        options: [
          { label: "Vigente", optionId: "status_active" },
          { label: "En revision", optionId: "status_review" },
        ],
        required: true,
      },
      {
        fieldId: "version_field",
        label: "Version",
        options: [
          { label: "1", optionId: "version_1" },
          { label: "2", optionId: "version_2" },
        ],
        required: true,
      },
    ],
    stateValues: [
      { fieldId: "status_field", optionId: "status_review" },
      { fieldId: "version_field", optionId: "version_2" },
    ],
    subjectDisplayName: `Procedimiento ${subjectRecordId}`,
    subjectRecordId,
    targetEntityTypeId: "versioning",
    uniqueness: "subject" as const,
  };
}

function openingMeasurement() {
  return {
    appViewId: "view_people",
    appViewTitle: "Personas",
    coverage: "complete" as const,
    errorCode: null,
    id: "opening_1",
    localReadMs: 10,
    preparationMs: 2,
    processedCount: 25,
    remoteRefreshMs: 400,
    result: "completed" as const,
    shownCount: 25,
    source: "local" as const,
    startedAt: "2026-09-17T12:00:00.000Z",
    timeToFirstRowsMs: 14,
  };
}



function localDbSqliteHarness(databasePath = ":memory:") {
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

let realHarness: ReturnType<typeof localDbSqliteHarness> | undefined;
let realDirectory: string | undefined;
afterEach(() => { realHarness?.stop();realHarness=undefined;if(realDirectory)rmSync(realDirectory,{recursive:true,force:true});realDirectory=undefined; });
const realScope={ownerKey:"org_1:user_1",contractId:"contract_real_1",targetEntityTypeId:"attendance",appViewId:"attendance_view_real_1",date:"2026-08-26",historyMode:"update-current" as const,uniqueness:"subject-date" as const};
async function realStore(reopen=false) {
 realHarness?.stop();__resetLocalDatabaseForTests();
 if(!reopen)realDirectory=mkdtempSync("/tmp/opco-local-db-v10-");
 realHarness=localDbSqliteHarness(realDirectory+"/cache.sqlite");sqliteMock.openDatabaseAsync.mockResolvedValue(realHarness.db);
 const store=getLocalDatabase();await store.getSelectedContractId();return store;
}
async function seedRealRow(overrides:Record<string,unknown>={}) {
 const row=stateUpdateEntityRecordRow(overrides),keys=Object.keys(row);
 await realHarness!.db.runAsync(`INSERT INTO entity_records (${keys.join(",")}) VALUES (${keys.map(()=>"?").join(",")})`,...Object.values(row));return row;
}
const realSubject={id:"person_real_1",displayName:"Persona segura"};
function realSnapshot() {return {...realScope,items:[{subject:realSubject,current:{recordId:"attendance_remote_1",updatedAt:"2026-08-26T11:00:00.000Z",stateValues:[{fieldId:"status_field",label:"Presente",optionId:"present_option"}],extraValues:{shift_field:"turno_a"}}}]};}
async function verifyRealIntegrity() {expect(await realHarness!.db.getFirstAsync("PRAGMA integrity_check")).toEqual({integrity_check:"ok"});expect(await realHarness!.db.getAllAsync("PRAGMA foreign_key_check")).toEqual([]);}
async function realUnresolved(store:ReturnType<typeof getLocalDatabase>, optionId="present_option") {
 const saved=await store.saveStateUpdateLocally({...stateUpdateSaveInput(realSubject.id,optionId),...realScope,extraValues:{shift_field:"turno_a"}});
 const operation=(await store.listPendingStateUpdateOperations(realScope.ownerKey))[0];return {saved,operation};
}

async function seedRealOperation(operation:PendingOperation) {
 await seedRealRow({local_id:operation.localRecordId,owner_key:operation.ownerKey,contract_id:operation.contractId,entity_type_id:operation.entityTypeId,values_json:JSON.stringify(operation.payload)});
 await realHarness!.db.runAsync("INSERT INTO pending_operations(id,client_request_id,operation,owner_key,contract_id,entity_type_id,local_record_id,server_record_id,payload_json,created_at,updated_at,attempts) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",operation.id,operation.clientRequestId,operation.operation,operation.ownerKey,operation.contractId,operation.entityTypeId,operation.localRecordId,operation.serverRecordId,JSON.stringify(operation.payload),operation.createdAt,operation.updatedAt,operation.attempts);
}


describe("scoped cache invalidations during background preparation", () => {
  it("notifies navigation for its committed list, not monthly coverage checkpoints or another scope", async () => {
    const navigation = vi.fn(), all = vi.fn();
    const stop = subscribeLocalDatabaseCacheChanges(navigation, { ownerKey: "org:A", contractId: "contract", kinds: ["navigation"] });
    const stopAll = subscribeLocalDatabaseCacheChanges(all), store = getLocalDatabase();
    for (let day = 1; day <= 3; day++) await store.markAttendanceDaySnapshotHydrated({ ownerKey: "org:A", contractId: "contract", appViewId: "view", targetEntityTypeId: "events", date: `2026-11-0${day}` });
    expect(all).toHaveBeenCalledTimes(3); // Every durable coverage checkpoint still publishes.
    expect(navigation).not.toHaveBeenCalled();
    await store.upsertAppViews("org:B", "contract", [], "2026-11-26T00:00:00Z");
    await store.upsertAppViews("org:A", "other-contract", [], "2026-11-26T00:00:00Z");
    expect(navigation).not.toHaveBeenCalled();
    await store.upsertAppViews("org:A", "contract", [], "2026-11-26T00:00:00Z");
    expect(navigation).toHaveBeenCalledOnce();
    stop(); stopAll();
  });
  it("does not publish a list that failed to persist and still invalidates after navigation is cleared", async () => {
    const store = getLocalDatabase(); await store.getSelectedContractId();
    const listener = vi.fn(), stop = subscribeLocalDatabaseCacheChanges(listener, { ownerKey: "org:A", contractId: "contract", kinds: ["navigation"] });
    db.runAsync.mockRejectedValueOnce(new Error("synthetic write failure"));
    await expect(store.upsertAppViews("org:A", "contract", [], "2026-11-26T00:00:00Z")).rejects.toThrow("synthetic write failure");
    expect(listener).not.toHaveBeenCalled();
    await store.clearNavigationCache(); expect(listener).toHaveBeenCalledOnce(); stop();
  });
  it("keeps Home coverage invalidations but avoids sync-attention reads for coverage-only commits", async () => {
    const store = getLocalDatabase(), home = vi.fn(), attention = vi.fn();
    const a = subscribeLocalDatabaseCacheChanges(home, { ownerKey: "org:A", contractId: "contract" });
    const b = subscribeLocalDatabaseCacheChanges(attention, { ownerKey: "org:A", contractId: "contract", kinds: ["records", "sync", "definition"] });
    await store.markAttendanceDaySnapshotHydrated({ ownerKey: "org:A", contractId: "contract", appViewId: "view", targetEntityTypeId: "events", date: "2026-11-26" });
    expect(home).toHaveBeenCalledOnce(); expect(attention).not.toHaveBeenCalled();
    await store.markSyncPhaseCompleted({ ownerKey: "org:A", contractId: "contract", entityTypeId: "events", phase: "reconciling" });
    expect(attention).toHaveBeenCalledOnce(); expect(home).toHaveBeenCalledTimes(2); a(); b();
  });
});
