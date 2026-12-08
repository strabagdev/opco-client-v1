import type { CachedContextSnapshot } from "./app-navigation-cache";
import type { MeResponse } from "./opco-api";

type AccessIdentity = { appId: string; clientId: string; sub: string };

function decodePayload(value: string) {
  let binary: string;
  if (typeof globalThis.atob === "function") binary = globalThis.atob(value);
  else {
    // Same decoder on runtimes without atob; no native storage/API change.
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    binary = "";
    let bits = 0, buffer = 0;
    for (const char of value.replace(/=+$/, "")) {
      const digit = alphabet.indexOf(char);
      if (digit < 0) throw new Error("Invalid credential encoding");
      buffer = (buffer << 6) | digit; bits += 6;
      if (bits >= 8) { bits -= 8; binary += String.fromCharCode((buffer >> bits) & 255); }
    }
  }
  return decodeURIComponent(Array.from(binary, char => `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`).join(""));
}

/** Consistency only: decoding does not verify a signature or encrypt local data.
 * Expiry is deliberately not an offline lock; only Core can confirm revocation. */
export function readAccessIdentity(token: string | null): AccessIdentity | null {
  if (!token || token.length > 32_768) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts.every(Boolean)) return null;
  try {
    const normalized = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + (4 - normalized.length % 4) % 4, "=");
    const decoded = decodePayload(padded);
    if (!decoded) return null;
    const claims = JSON.parse(decoded) as Record<string, unknown>;
    if (claims.type !== "access" || ![claims.appId, claims.clientId, claims.sub].every(x => typeof x === "string" && x.length > 0)) return null;
    return { appId: claims.appId as string, clientId: claims.clientId as string, sub: claims.sub as string };
  } catch { return null; }
}

export function sameAccessIdentity(a: string | null, b: string | null) {
  const previous = readAccessIdentity(a), next = readAccessIdentity(b);
  return !!previous && !!next && previous.appId === next.appId && previous.clientId === next.clientId && previous.sub === next.sub;
}

export function tokenMatchesMe(token: string, me: MeResponse) {
  const identity = readAccessIdentity(token);
  return !!identity && identity.sub === me?.user?.id && identity.appId === me?.app?.id && identity.clientId === me?.app?.clientId;
}

export function isCompatibleSessionSnapshot(token: string, ownerKey: string, snapshot: CachedContextSnapshot | null): snapshot is CachedContextSnapshot {
  return !!snapshot && snapshot.ownerKey === ownerKey &&
    ownerKey === `${snapshot.context?.organization?.id}:${snapshot.me?.user?.id}` && tokenMatchesMe(token, snapshot.me);
}
