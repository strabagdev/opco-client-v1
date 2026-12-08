import { afterEach, describe, expect, it, vi } from "vitest";
import { isCompatibleSessionSnapshot, readAccessIdentity, sameAccessIdentity } from "./session-identity";
import type { CachedContextSnapshot } from "./app-navigation-cache";

const encode = (value: unknown) => btoa(unescape(encodeURIComponent(JSON.stringify(value)))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const token = (values: Record<string, unknown> = {}) => `${encode({ alg: "HS256" })}.${encode({ type: "access", appId: "app", clientId: "client", sub: "user", exp: 1, ...values })}.synthetic`;
afterEach(() => vi.unstubAllGlobals());
describe("access identity consistency (not authentication or encryption)", () => {
  it.each([null, "", "opaque", "a.b.c", "a.e30.c", "a.%%%25.c"])("rejects unusable identity case %#", value => {
    expect(readAccessIdentity(value)).toBeNull();
  });
  it("reads expired identity without imposing online authentication while offline", () => {
    expect(readAccessIdentity(token())).toEqual({ appId: "app", clientId: "client", sub: "user" });
    expect(sameAccessIdentity(token(), token({ exp: 9999999999 }))).toBe(true);
  });
  it.each([{ sub: "other" }, { appId: "other" }, { clientId: "other" }, { type: "login-selection" }, { sub: null }])("rejects incompatible credential case %#", claims => {
    expect(sameAccessIdentity(token(), token(claims))).toBe(false);
  });
  it("does not depend on a browser atob implementation", () => {
    const value = token({ sub: "persona-á" }); vi.stubGlobal("atob", undefined);
    expect(readAccessIdentity(value)?.sub === "persona-á").toBe(true);
  });
  it("rejects oversized or incomplete credentials", () => {
    expect(readAccessIdentity("a." + "x".repeat(33000) + ".c")).toBeNull();
    expect(readAccessIdentity(token().replace(/\.synthetic$/, "."))).toBeNull();
  });
  it("checks every cached identity component including owner and organization", () => {
    const snapshot = { ownerKey: "org:user", me: { user: { id: "user" }, app: { id: "app", clientId: "client" } }, context: { organization: { id: "org" } } } as CachedContextSnapshot;
    expect(isCompatibleSessionSnapshot(token(), "org:user", snapshot)).toBe(true);
    expect(isCompatibleSessionSnapshot(token(), "org:other", snapshot)).toBe(false);
    expect(isCompatibleSessionSnapshot(token(), "org:user", { ...snapshot, ownerKey: "other:user" })).toBe(false);
    expect(isCompatibleSessionSnapshot(token(), "org:user", null)).toBe(false);
  });
});
