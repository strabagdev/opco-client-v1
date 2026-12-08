import { describe, expect, it, vi } from "vitest";
import { createTokenStorage, SESSION_OWNER_KEY_STORAGE_KEY, TOKEN_STORAGE_KEY } from "./token-storage";
import { restoreSession } from "./session-logic";
import { createOpcoApi, OpcoAuthSessionChangedError, OpcoNetworkError, type MeResponse } from "./opco-api";

vi.mock("react-native", () => ({ Platform: { OS: "web" } }));
vi.mock("expo-secure-store", () => ({}));

// JWT-shaped synthetic fixtures, not authenticated tokens. Never print credential bytes.
function credential(user: string, app = "app", serial = 1) {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: user, appId: app, clientId: app, type: "access", exp: 1, serial })}.synthetic`;
}
const me = (user: string, app = "app"): MeResponse => ({
  app: { id: app, clientId: app, name: "Synthetic", slug: app },
  user: { id: user, email: "synthetic@example.invalid", name: null },
});
function fixture() {
  const values = new Map<string, string>();
  const control = { failSet: "", failRemove: "" };
  const web = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem(key: string, value: string) { if (key === control.failSet) throw Error("synthetic persistence failure"); values.set(key, value); },
    removeItem(key: string) { if (key === control.failRemove) throw Error("synthetic persistence failure"); values.delete(key); },
  };
  const reopen = () => createTokenStorage({ platformOS: "web", webStorage: web, secureStore: {} as never });
  const snapshot = { me: me("A"), ownerKey: "org:A", context: { organization: { id: "org", name: "Synthetic" }, contracts: [{ id: "contract", name: "Synthetic", role: "MEMBER" as const }] }, syncedAt: "2026-12-08T00:00:00Z" };
  const cache = { getContextSnapshot: vi.fn(async () => snapshot) };
  const offline = { getMe: async () => { throw new OpcoNetworkError("Synthetic unavailable"); } };
  return { values, control, reopen, snapshot, cache, offline };
}
const response = (data: unknown, status = 200) => new Response(JSON.stringify(status < 400 ? { ok: true, data } : { ok: false, error: data }), { status });

describe("offline session credential/context consistency", () => {
  it("cannot reopen B with A's cached scope after a failure to persist the new owner", async () => {
    const f = fixture(), store = f.reopen();
    await store.setSession({ accessToken: credential("A") }); await store.setSessionOwnerKey("org:A");
    await store.setSession({ accessToken: credential("B") });
    f.control.failSet = SESSION_OWNER_KEY_STORAGE_KEY;
    await expect(store.setSessionOwnerKey("org:B")).rejects.toThrow("synthetic persistence failure");
    const restored = await restoreSession(f.reopen(), f.offline, f.cache);
    expect(restored.status === "offline" && !!restored.snapshot).toBe(false);
  });

  it("rejects a legacy mixed token/owner snapshot without erasing credentials or local data", async () => {
    const f = fixture();
    f.values.set(TOKEN_STORAGE_KEY, credential("B")); f.values.set(SESSION_OWNER_KEY_STORAGE_KEY, "org:A");
    const before = JSON.stringify([...f.values]);
    const restored = await restoreSession(f.reopen(), f.offline, f.cache);
    expect(restored.status === "offline" && !!restored.snapshot).toBe(false);
    expect(JSON.stringify([...f.values]) === before).toBe(true);
  });

  it("does not replace a token if invalidating an incompatible stored owner fails", async () => {
    const f = fixture(), store = f.reopen(), original = credential("A");
    await store.setSession({ accessToken: original }); await store.setSessionOwnerKey("org:A");
    f.control.failRemove = SESSION_OWNER_KEY_STORAGE_KEY;
    let rejected = false; try { await store.setSession({ accessToken: credential("B") }); } catch { rejected = true; }
    expect(rejected).toBe(true); expect((await store.getAccessToken()) === original).toBe(true);
  });

  it("invalidates offline ownership even if clearing the access token fails", async () => {
    const f = fixture(), store = f.reopen();
    await store.setSession({ accessToken: credential("A") }); await store.setSessionOwnerKey("org:A");
    f.control.failRemove = TOKEN_STORAGE_KEY;
    await expect(store.clearSession()).rejects.toThrow("synthetic persistence failure");
    const restored = await restoreSession(f.reopen(), f.offline, f.cache);
    expect(restored.status === "offline" && !!restored.snapshot).toBe(false);
  });

  it("preserves a prepared offline context with an expired token and after same-identity renewal", async () => {
    const f = fixture(), store = f.reopen();
    await store.setSession({ accessToken: credential("A") }); await store.setSessionOwnerKey("org:A");
    await store.setSession({ accessToken: credential("A", "app", 2) });
    const restored = await restoreSession(f.reopen(), f.offline, f.cache);
    expect(restored.status === "offline" && restored.snapshot?.ownerKey === "org:A").toBe(true);
  });

  it("rejects a snapshot for another application even for the same person", async () => {
    const f = fixture(); f.values.set(TOKEN_STORAGE_KEY, credential("A", "other-app")); f.values.set(SESSION_OWNER_KEY_STORAGE_KEY, "org:A");
    const restored = await restoreSession(f.reopen(), f.offline, f.cache);
    expect(restored.status === "offline" && !!restored.snapshot).toBe(false);
  });

  it("rejects a snapshot whose content does not match its stored owner", async () => {
    const f = fixture(); f.values.set(TOKEN_STORAGE_KEY, credential("A")); f.values.set(SESSION_OWNER_KEY_STORAGE_KEY, "org:A");
    f.snapshot.context.organization.id = "other-org";
    const restored = await restoreSession(f.reopen(), f.offline, f.cache);
    expect(restored.status === "offline" && !!restored.snapshot).toBe(false);
  });

  it("does not replay A's write with another account returned by the refresh cookie", async () => {
    const f = fixture(), store = f.reopen(), token = credential("A");
    await store.setSession({ accessToken: token }); await store.setSessionOwnerKey("org:A");
    let writes = 0; const invalid = vi.fn();
    const api = createOpcoApi({ apiUrl: "https://synthetic.invalid", platformOS: "web", tokenStore: store, onSessionInvalid: invalid, fetcher: async url => {
      if (String(url).endsWith("/auth/refresh")) return response({ accessToken: credential("B"), tokenType: "Bearer", expiresIn: 3600 });
      writes++; return writes === 1 ? response({ code: "TOKEN_EXPIRED", message: "Synthetic expired" }, 401) : response({ record: { id: "incorrect-replay", values: {}, updatedAt: "synthetic" } });
    } });
    let error: unknown; try { await api.createEntityRecord(token, "contract", "entity", { clientRequestId: "request-A", values: { name: "A" } }); } catch (caught) { error = caught; }
    expect(error instanceof OpcoAuthSessionChangedError).toBe(true);
    expect(writes).toBe(1); expect(invalid).toHaveBeenCalledOnce();
    expect((await store.getAccessToken()) === token || (await store.getAccessToken()) === null).toBe(true);
  });
});
