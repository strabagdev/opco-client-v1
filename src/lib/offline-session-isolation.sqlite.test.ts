import {syncCapabilitiesFixtureResponse} from "../test/sync-capabilities-fixture";
// SQLite real on disk; API/credentials are synthetic doubles, not Core authentication.
// @ts-expect-error Node types intentionally absent from Expo tsconfig.
import { mkdtempSync, rmSync } from "node:fs";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { fileDatabase } from "../test/session-sqlite-fixture";
import { getLocalDatabase, closeLocalDatabase, __resetLocalDatabaseForTests } from "./local-db";
import { createTokenStorage, TOKEN_STORAGE_KEY, SESSION_OWNER_KEY_STORAGE_KEY } from "./token-storage";
import { restoreSession } from "./session-logic";
import { createOpcoApi, OpcoNetworkError, type MeResponse, type ContextResponse } from "./opco-api";
import { syncPendingRecordsOnce } from "../sync/records-sync";
import { recordCreateCommand } from "./record-create-command";

const sqlite = vi.hoisted(() => ({ openDatabaseAsync: vi.fn() }));
vi.mock("expo-sqlite", () => sqlite);
vi.mock("expo-secure-store", () => ({}));
vi.mock("react-native", () => ({ Platform: { OS: "web" } }));
const scope = { ownerKey: "org:A", contractId: "contract", entityTypeId: "entity" };
const me: MeResponse = { app: { id: "app", clientId: "client", name: "Synthetic", slug: "synthetic" }, user: { id: "A", name: null, email: "a@example.invalid" } };
const context: ContextResponse = { organization: { id: "org", name: "Synthetic" }, contracts: [{ id: "contract", name: "Synthetic", role: "MEMBER" }] };
const credential = (sub: string, serial = 1) => `e30.${btoa(JSON.stringify({ sub, serial, type: "access", appId: "app", clientId: "client", exp: 1 }))}.synthetic`;
const response = (data: unknown, status = 200) => new Response(JSON.stringify(status < 400 ? { ok: true, data } : { ok: false, error: data }), { status });
let directory: string, db: ReturnType<typeof fileDatabase>, store: ReturnType<typeof getLocalDatabase>;
const persisted = new Map<string, string>();
function tokens() { return createTokenStorage({ platformOS: "web", secureStore: {} as never, webStorage: { getItem: k => persisted.get(k) ?? null, setItem: (k, v) => { persisted.set(k, v); }, removeItem: k => { persisted.delete(k); } } }); }
async function open() { __resetLocalDatabaseForTests(); db = fileDatabase(directory + "/db.sqlite"); sqlite.openDatabaseAsync.mockResolvedValue(db); store = getLocalDatabase(); await store.getSelectedContractId(); }
async function reopen() { await closeLocalDatabase(); await open(); }
beforeEach(async () => { persisted.clear(); directory = mkdtempSync("/tmp/opco-session-isolation-"); await open();
  await store.upsertContextSnapshot(scope.ownerKey, me, context, "2026-12-08T00:00:00Z");
  await store.setSelectedContractId(scope.contractId, scope.ownerKey);
  await tokens().setSession({ accessToken: credential("A") }); await tokens().setSessionOwnerKey(scope.ownerKey);
  await store.createLocalRecord({ ...scope, localId: "local-A", clientRequestId: "request-A", values: { value: "pending-A" } });
});
afterEach(async () => { await closeLocalDatabase(); __resetLocalDatabaseForTests(); rmSync(directory, { recursive: true, force: true }); });
const originalCommands = () => db.getAllAsync("SELECT owner_key,contract_id,client_request_id,payload_json FROM pending_operations ORDER BY id");

it("reopening mixed credentials cannot expose or send another owner's durable work", async () => {
  const before = await originalCommands(); persisted.set(TOKEN_STORAGE_KEY, credential("B")); persisted.set(SESSION_OWNER_KEY_STORAGE_KEY, "org:A"); await reopen();
  const restored = await restoreSession(tokens(), { getMe: async () => { throw new OpcoNetworkError(); } }, store);
  expect(restored.status === "offline" && !!restored.snapshot).toBe(false);
  const dispatch = vi.fn(); const api = createOpcoApi({ apiUrl: "https://synthetic.invalid", fetcher: dispatch });
  expect((await syncPendingRecordsOnce({ api, store, ownerKey: "org:B", token: credential("B") })).completed).toBe(0);
  expect(dispatch).not.toHaveBeenCalled(); expect(await originalCommands()).toEqual(before);
  expect(await store.getCachedRecord({ ...scope, ownerKey: "org:B", recordId: "local-A" })).toBeNull();
});

it("a foreign refresh identity leaves A recoverable after reopen; A later accepts its exact command once", async () => {
  // Model an already attempted command. The normal first claim adds the frozen
  // CREATE envelope; that additive metadata is not a change to its wire body.
  const pending = (await store.listPendingOperations(scope.ownerKey))[0];
  const original = recordCreateCommand(pending);
  const expectedCommand = { clientRequestId: original.clientRequestId, values: original.values };
  await store.markPendingOperationSyncing(pending.id);
  await store.retryPendingOperation(pending, "NETWORK_ERROR", "Synthetic interrupted delivery");
  const before = await originalCommands(), failedAPI = createOpcoApi({ apiUrl: "https://synthetic.invalid", platformOS: "web", tokenStore: tokens(), fetcher: async url => String(url).endsWith("/auth/refresh")
    ? response({ accessToken: credential("B"), tokenType: "Bearer", expiresIn: 3600 })
    : response({ code: "TOKEN_EXPIRED", message: "Synthetic expiry" }, 401) });
  const attempt = await syncPendingRecordsOnce({ api: failedAPI, store, ownerKey: scope.ownerKey, token: credential("A") });
  expect(attempt).toMatchObject({ retriable: 1, failed: 0, completed: 0 }); expect(await originalCommands()).toEqual(before);
  await reopen(); expect(await originalCommands()).toEqual(before);
  const refreshed = credential("A", 2); await tokens().setSession({ accessToken: refreshed }); await tokens().setSessionOwnerKey(scope.ownerKey);
  const accepted: unknown[] = [], restored = await restoreSession(tokens(), { getMe: async () => { throw new OpcoNetworkError(); } }, store);
  expect(restored.status === "offline" && restored.snapshot?.ownerKey === scope.ownerKey).toBe(true);
  const api = createOpcoApi({ apiUrl: "https://synthetic.invalid", fetcher: async (_url, init) => {const capability=syncCapabilitiesFixtureResponse(_url);if(capability)return capability;
    accepted.push(JSON.parse(String(init?.body))); return response({ createReceiptVersion: 1, record: { id: "remote-A", displayName: "pending-A", updatedAt: "2026-12-08T00:01:00.000Z", values: { value: "pending-A" } } });
  } });
  const recovered = await syncPendingRecordsOnce({ api, store, ownerKey: scope.ownerKey, token: refreshed });
  const diagnostic = { result: recovered, errors: await db.getAllAsync("SELECT last_error_code FROM pending_operations"), attempts: accepted.length };
  expect(recovered.completed, JSON.stringify(diagnostic)).toBe(1);
  expect(accepted).toEqual([{...expectedCommand,createEvidenceAcceptance:["original-v1","identity-v1"]}]);
  expect(await originalCommands()).toEqual([]); await reopen(); expect(await originalCommands()).toEqual([]);
  expect((await store.getCachedRecord({ ...scope, recordId: "local-A" }))?.syncStatus).toBe("synced");
});

it("a context persistence failure cannot borrow A's snapshot for B and preserves both owners' outbox", async () => {
  const before = await originalCommands(); await tokens().setSession({ accessToken: credential("B") }); await tokens().setSessionOwnerKey("org:B");
  const run = db.runAsync; db.runAsync = async (sql: string, ...args: unknown[]) => { if (sql.includes("INTO context_snapshot")) throw Error("Synthetic SQLite failure"); return run(sql, ...args); };
  await expect(store.upsertContextSnapshot("org:B", { ...me, user: { ...me.user, id: "B" } }, context, "2026-12-08T00:00:00Z")).rejects.toThrow("Synthetic SQLite failure");
  db.runAsync = run; await reopen();
  const restored = await restoreSession(tokens(), { getMe: async () => { throw new OpcoNetworkError(); } }, store);
  expect(restored.status === "offline" && !!restored.snapshot).toBe(false); expect(await originalCommands()).toEqual(before);
  expect((await store.getContextSnapshot(scope.ownerKey))?.ownerKey).toBe(scope.ownerKey);
});
