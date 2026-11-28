/** Internal identity only. Never print the key or use a short fingerprint for equality. */
export function localScopeKey(namespace: string, parts: readonly (string | number | null)[]) {
  if (typeof namespace !== "string" || !namespace || !parts.every(part => part === null ||
      typeof part === "string" || typeof part === "number" && Number.isFinite(part))) {
    throw new Error("LOCAL_SCOPE_INVALID");
  }
  return JSON.stringify(["opco-local-scope", 1, namespace, ...parts]);
}

export function localScopeKeyPrefix(namespace: string, parts: readonly (string | number | null)[]) {
  return localScopeKey(namespace, parts).slice(0, -1) + ",";
}

export function parseLocalScopeKey(key: string, namespace: string): (string | number | null)[] | null {
  try {
    const value: unknown = JSON.parse(key);
    return Array.isArray(value) && value[0] === "opco-local-scope" && value[1] === 1 && value[2] === namespace &&
      value.slice(3).every(part => part === null || typeof part === "string" || typeof part === "number" && Number.isFinite(part))
      ? value.slice(3) : null;
  } catch { return null; }
}

/** Presentation only; collisions must never select a row, operation or scope. */
export function fingerprintDiagnosticValue(value: string | null) {
  if (!value) return "missing";
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `fp_${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function diagnosticLocalIdentifier(value: string) {
  return value.startsWith('["opco-local-scope",') ? fingerprintDiagnosticValue(value) : value;
}
