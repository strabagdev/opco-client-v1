import { expect, it } from "vitest";
import { diagnosticLocalIdentifier, fingerprintDiagnosticValue, localScopeKey, localScopeKeyPrefix, parseLocalScopeKey } from "./local-scope-key";
import { fingerprintSyncDiagnosticScope, formatSyncStatusDiagnosticsCopy, syncDiagnosticScopeKey, updateSyncStatusHistory, type SyncStatusDiagnostics } from "./sync-status-diagnostics";
import { formatRecordsFailedOperationDiagnosticsCopyText, getRecordsFailedOperationDiagnosticsSections } from "../renderers/records/sync-diagnostics";
import type { RecordsFailedOperationDiagnostics } from "./offline-records";

it("uses complete typed parts including separators, Unicode, empty strings and null", () => {
  const variants = [["a:b", "c"], ["a", "b:c"], ["a,b", "c"], ["a", "b,c"], ["", "null"], [null, ""], ["🙂", "[]"]];
  expect(new Set(variants.map(parts => localScopeKey("n", parts))).size).toBe(variants.length);
  expect(localScopeKey("one", ["a"])).not.toBe(localScopeKey("two", ["a"]));
  expect(parseLocalScopeKey(localScopeKey("n", ["a:b", null, 3]), "n")).toEqual(["a:b", null, 3]);
  expect(parseLocalScopeKey(localScopeKey("n", ["x"]), "other")).toBeNull();
  expect(parseLocalScopeKey("not json", "n")).toBeNull();
  expect(() => localScopeKey("n", [NaN])).toThrow("LOCAL_SCOPE_INVALID");
  expect(() => localScopeKey("n", [undefined as unknown as string])).toThrow("LOCAL_SCOPE_INVALID");
});

it("prefixes include only that complete owner, without treating SQL wildcard characters as patterns", () => {
  const prefix = localScopeKeyPrefix("n", ["owner%_🙂"]);
  expect(localScopeKey("n", ["owner%_🙂", "c"])).toMatch(prefix);
  expect(localScopeKey("n", ["owner%_🙂x", "c"]).startsWith(prefix)).toBe(false);
});

it("fingerprints remain display only and new internal IDs are redacted", () => {
  const A = "c13-org:c13000000000000008e133eca", B = "c13-org:c1300000000000000d99744ac";
  expect(fingerprintDiagnosticValue(A)).toBe(fingerprintDiagnosticValue(B));
  const id = localScopeKey("remote-record", [A, "PRIVATE_CONTRACT", "PRIVATE_ENTITY", "record"]);
  expect(diagnosticLocalIdentifier(id)).toMatch(/^fp_[a-f0-9]{8}$/);
  expect(diagnosticLocalIdentifier(id)).not.toMatch(/c13-org|PRIVATE/);
  expect(diagnosticLocalIdentifier("existing-opaque-id")).toBe("existing-opaque-id");
});

it("does not reuse memory diagnostic history for scopes with the same display fingerprint", () => {
  const A = "org:Aa", B = "org:BB", contract = "c";
  expect(fingerprintSyncDiagnosticScope(A, contract)).toBe(fingerprintSyncDiagnosticScope(B, contract));
  expect(syncDiagnosticScopeKey(A, contract)).not.toBe(syncDiagnosticScopeKey(B, contract));
  const next = { reason: "new scope", indicator: { state: "online" }, checklist: [], activities: [] } as unknown as SyncStatusDiagnostics;
  const history = updateSyncStatusHistory({ at: "2026-11-27T10:00:00Z", current: {
    scopeKey: syncDiagnosticScopeKey(A, contract), events: [{ at: "2026-11-27T09:00:00Z", process: "A-only", from: "Sin información", to: "Correcto", reason: "A-only", runId: null }],
  }, next, scopeKey: syncDiagnosticScopeKey(B, contract) });
  expect(JSON.stringify(history.events)).not.toContain("A-only");
  expect(formatSyncStatusDiagnosticsCopy(next, history)).not.toContain(A);
  expect(formatSyncStatusDiagnosticsCopy(next, history)).not.toContain(B);
});

it("keeps action identity exact while diagnostic rows and copy conceal the new full-scope ID", () => {
  const id = localScopeKey("remote-record", ["PRIVATE_OWNER", "PRIVATE_CONTRACT", "entity", "record"]);
  const operation = { localRecordId: id, manualRetryToken: `records:${id}`, manualRetryable: true,
    operation: "UPDATE", entityTypeId: "entity", syncStatus: "failed", lastErrorCode: "NETWORK_ERROR",
    lastErrorDetails: null, lastErrorMessage: "Unavailable", syncErrorMessage: null,
  } as unknown as RecordsFailedOperationDiagnostics;
  const sections = getRecordsFailedOperationDiagnosticsSections([operation]);
  expect(sections[0].manualRetryToken).toBe(`records:${id}`);
  expect(JSON.stringify(sections[0].rows)).not.toMatch(/PRIVATE/);
  expect(formatRecordsFailedOperationDiagnosticsCopyText(sections)).not.toMatch(/PRIVATE/);
});
