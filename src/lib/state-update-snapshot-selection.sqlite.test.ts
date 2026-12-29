// The selective reader must preserve the full reader's configuration and content checks.
// @ts-expect-error Node types are intentionally absent from Expo application config.
import { mkdtempSync, rmSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fileDatabase } from "../test/session-sqlite-fixture";
import { stateUpdateSnapshots, persistStateUpdateProjection, readStateUpdateSnapshotWindow, type V10StateScope } from "./state-update-v10-storage";

const namespace = "state_update_v10_snapshot:";
const definition = ["people", "person", "event-date", [["revision", false], ["event-date", false]], [["note", false]]];
const scope: V10StateScope = { ownerKey: "org:selection", contractId: "contract", targetEntityTypeId: "events", appViewId: "view", date: "2026-10-07", dateFieldId: "event-date", historyMode: "append", uniqueness: "subject", configuration: JSON.stringify(["append", "subject", "event-date", definition]) };
let raw: ReturnType<typeof fileDatabase>, db: Parameters<typeof stateUpdateSnapshots>[0], directory: string;
const key = (id: string, configuration = scope.configuration, selected = scope) => namespace + JSON.stringify([selected.ownerKey, selected.contractId, selected.targetEntityTypeId, selected.appViewId, configuration, id]);
const envelope = (id: string, updatedAt = "2026-10-06T08:00:00.000Z") => ({ format: 1, verified: true, row: {
  local_id: "cache-" + id, server_id: id, owner_key: scope.ownerKey, contract_id: scope.contractId,
  entity_type_id: scope.targetEntityTypeId, remote_updated_at: updatedAt, sync_status: "synced",
  values_json: JSON.stringify({ appViewId: scope.appViewId, subjectRecordId: "subject-" + id, date: scope.date,
    stateValues: [{ fieldId: "revision", value: "R1" }, { fieldId: "event-date", value: scope.date }], extraValues: { note: null } }),
} });
async function insert(id: string, configuration = scope.configuration, value = envelope(id)) {
  await raw.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)", key(id, configuration), JSON.stringify(value));
}
beforeEach(async () => {
  directory = mkdtempSync("/tmp/opco-snapshot-selection-"); raw = fileDatabase(directory + "/cache.sqlite");
  db = raw as unknown as Parameters<typeof stateUpdateSnapshots>[0];
  await raw.execAsync("CREATE TABLE app_metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE pending_operations(id TEXT PRIMARY KEY,payload_json TEXT NOT NULL);");
});
afterEach(async () => { await raw.closeAsync(); rmSync(directory, { recursive: true, force: true }); });

it("returns only requested envelopes without transferring unrelated histories", async () => {
  for (let n = 0; n < 136; n++) await insert("event-" + n);
  const all = await stateUpdateSnapshots(db, scope), read = vi.spyOn(raw, "getAllAsync");
  const selected = await stateUpdateSnapshots(db, scope, ["event-1", "event-115", "event-1"]);
  expect(selected).toEqual(all.filter(row => ["event-1", "event-115"].includes(row.row.server_id!)));
  expect(selected).toHaveLength(2); expect(read).toHaveBeenCalledTimes(1);
  expect(read.mock.calls[0][0]).toContain("key>=? AND key<?");
});

it("preserves exact and null-definition aliases, row order and freshness selection", async () => {
  const legacy = JSON.stringify(["append", "subject", "event-date", null]);
  await insert("event", legacy); await insert("event");
  const later = envelope("event", "2026-10-06T09:00:00.000Z");
  await raw.runAsync("UPDATE app_metadata SET value=? WHERE key=?", JSON.stringify(later), key("event", legacy));
  expect(await stateUpdateSnapshots(db, scope, ["event"])).toEqual(await stateUpdateSnapshots(db, scope));
});

it("keeps every compatible legacy representation, including an additional configuration component", async () => {
  // The prior exact-key R1 proposal would omit this representation even though the reader accepts it.
  const legacy = JSON.stringify(["append", "subject", "event-date", null, "older-extension"]);
  await insert("event", legacy);
  const full = await stateUpdateSnapshots(db, scope); expect(full).toHaveLength(1);
  expect(await stateUpdateSnapshots(db, scope, ["event"])).toEqual(full);
});

it("does not merge compound identity configurations", async () => {
  const compound = { ...scope, uniqueness: "subject-date-fields" as const, configuration: JSON.stringify(["append", "subject-date-fields", "event-date", definition, "identity-A"]) };
  await raw.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)", key("event", compound.configuration, compound), JSON.stringify(envelope("event")));
  await raw.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)", key("other", JSON.stringify(["append", "subject-date-fields", "event-date", null, "identity-B"]), compound), JSON.stringify(envelope("other")));
  const full = await stateUpdateSnapshots(db, compound); expect(full).toHaveLength(1);
  expect(await stateUpdateSnapshots(db, compound, ["event", "other"])).toEqual(full);
});

it("ignores malformed keys, corrupt values and foreign envelopes without SQL JSON errors", async () => {
  await insert("valid");
  const prefix = namespace + JSON.stringify([scope.ownerKey, scope.contractId, scope.targetEntityTypeId, scope.appViewId]).slice(0, -1) + ",";
  await raw.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)", prefix + "broken", JSON.stringify(envelope("broken")));
  await raw.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)", key("corrupt"), "not JSON");
  const foreign = envelope("foreign"); foreign.row.owner_key = "org:another"; await insert("foreign", scope.configuration, foreign);
  const full = await stateUpdateSnapshots(db, scope); expect(full).toHaveLength(1);
  expect(await stateUpdateSnapshots(db, scope, ["valid", "corrupt", "foreign"])).toEqual(full);
});

it.each(['id"quoted', "id%_literal", "id-ñ-😀", "id\\slash"])("binds literal remote identity %s", async id => {
  await insert(id); await insert("unrelated");
  expect((await stateUpdateSnapshots(db, scope, [id])).map(r => r.row.server_id)).toEqual([id]);
});

it("retains content verification rather than certifying missing configured values", async () => {
  const missing = envelope("partial"); missing.row.values_json = JSON.stringify({ appViewId: scope.appViewId, subjectRecordId: "person", stateValues: [], extraValues: {} });
  await insert("partial", scope.configuration, missing);
  const selected = await stateUpdateSnapshots(db, scope, ["partial"]);
  expect(selected).toEqual(await stateUpdateSnapshots(db, scope)); expect(selected[0].verified).toBe(false);
});

it("keeps the full read for oversized hints and never writes snapshots or outbox", async () => {
  await insert("event"); await raw.runAsync("INSERT INTO pending_operations VALUES (?,?)", "pending", '{"intent":"LOCAL"}');
  const before = await raw.getAllAsync("SELECT * FROM app_metadata ORDER BY key"), outbox = await raw.getAllAsync("SELECT * FROM pending_operations");
  expect(await stateUpdateSnapshots(db, scope, Array.from({ length: 201 }, (_, n) => "hint-" + n))).toEqual(await stateUpdateSnapshots(db, scope));
  expect(await raw.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(before);
  expect(await raw.getAllAsync("SELECT * FROM pending_operations")).toEqual(outbox);
  expect(await raw.getFirstAsync("PRAGMA integrity_check")).toEqual({ integrity_check: "ok" });
});

it("does no SQL for an explicitly empty window and leaves the unbounded reader intact", async () => {
  await insert("event"); const read = vi.spyOn(raw, "getAllAsync");
  expect(await stateUpdateSnapshots(db, scope, [])).toEqual([]); expect(read).not.toHaveBeenCalled();
  expect(await stateUpdateSnapshots(db, scope)).toHaveLength(1);
});

// V2: reuse only raw evidence read in the same append snapshot transaction.
const remoteKey = (id: string) => "state_update_v10_remote:" + JSON.stringify([scope.ownerKey, scope.contractId, scope.targetEntityTypeId, id]);
const alias = () => { const c = JSON.parse(scope.configuration); c[3] = null; return JSON.stringify(c); };

it("reuses exact raw values and proven no-op marker/deletion without changing persisted content", async () => {
  await insert("event");
  await raw.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)", remoteKey("event"), '{"legacy":"retain"}');
  const next = envelope("event", "2026-10-06T09:00:00.000Z");
  await persistStateUpdateProjection(db, scope, next.row as never, true);
  const expected = await raw.getAllAsync("SELECT * FROM app_metadata ORDER BY key");
  await raw.runAsync("UPDATE app_metadata SET value=? WHERE key=?", JSON.stringify(envelope("event")), key("event"));
  await raw.withTransactionAsync(async () => {
    const window = await readStateUpdateSnapshotWindow(db, scope, ["event"]);
    const read = vi.spyOn(raw, "getFirstAsync"), write = vi.spyOn(raw, "runAsync");
    await persistStateUpdateProjection(db, scope, next.row as never, true, window);
    expect(read).not.toHaveBeenCalled();
    expect(write.mock.calls).toHaveLength(1); // the actual snapshot write is retained
    expect(write.mock.calls[0][0]).toContain("DO UPDATE SET value=excluded.value");
    read.mockRestore(); write.mockRestore();
  });
  expect(await raw.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(expected);
});

it("still writes missing remote markers and deletes actual canonical legacy aliases", async () => {
  await insert("event", alias());
  await raw.withTransactionAsync(async () => {
    const window = await readStateUpdateSnapshotWindow(db, scope, ["event"]);
    const write = vi.spyOn(raw, "runAsync");
    await persistStateUpdateProjection(db, scope, envelope("event").row as never, true, window);
    expect(write.mock.calls.some(x => x[0].includes("DO NOTHING"))).toBe(true);
    expect(write.mock.calls.some(x => x[0].includes("DELETE FROM app_metadata"))).toBe(true);
    write.mockRestore();
  });
  expect(await raw.getFirstAsync("SELECT value FROM app_metadata WHERE key=?", remoteKey("event"))).not.toBeNull();
  expect(await raw.getFirstAsync("SELECT value FROM app_metadata WHERE key=?", key("event", alias()))).toBeNull();
  expect((await stateUpdateSnapshots(db, scope))[0].verified).toBe(true);
});

it("consumes each prior once, so a second write observes the first write's newer version", async () => {
  await insert("event");
  await raw.withTransactionAsync(async () => {
    const window = await readStateUpdateSnapshotWindow(db, scope, ["event"]);
    await persistStateUpdateProjection(db, scope, envelope("event", "2026-10-06T10:00:00.000Z").row as never, true, window);
    await persistStateUpdateProjection(db, scope, envelope("event", "2026-10-06T09:00:00.000Z").row as never, true, window);
  });
  expect((await stateUpdateSnapshots(db, scope))[0].row.remote_updated_at).toBe("2026-10-06T10:00:00.000Z");
});

it("does not transfer a read window to another transaction view", async () => {
  await insert("event");
  const first = new Proxy(db, { get: (target, name) => { const v = target[name as keyof typeof target]; return typeof v === "function" ? v.bind(target) : v; } });
  const second = new Proxy(db, { get: (target, name) => { const v = target[name as keyof typeof target]; return typeof v === "function" ? v.bind(target) : v; } });
  const window = await readStateUpdateSnapshotWindow(first, scope, ["event"]);
  await persistStateUpdateProjection(second, scope, envelope("event", "2026-10-06T10:00:00.000Z").row as never, true);
  await persistStateUpdateProjection(second, scope, envelope("event", "2026-10-06T09:00:00.000Z").row as never, true, window);
  expect((await stateUpdateSnapshots(db, scope))[0].row.remote_updated_at).toBe("2026-10-06T10:00:00.000Z");
});

it("retains the raw prior's verified-content preservation rather than its derived read flag", async () => {
  const prior = envelope("event"); prior.row.values_json = JSON.stringify({appViewId:scope.appViewId,subjectRecordId:"person",stateValues:[],extraValues:{}});
  await insert("event", scope.configuration, prior);
  const window = await readStateUpdateSnapshotWindow(db, scope, ["event"]);
  expect(window.snapshots[0].verified).toBe(false);
  const incoming = {...prior.row, local_id:"new-local"};
  await persistStateUpdateProjection(db, scope, incoming as never, false, window);
  const stored = await raw.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?", key("event"));
  expect(JSON.parse(stored!.value).verified).toBe(true);
  expect(JSON.parse(stored!.value).row.local_id).toBe("new-local");
});

it("rolls back window-based persistence atomically on SQL failure and keeps outbox byte for byte", async () => {
  await insert("event");await raw.runAsync("INSERT INTO pending_operations VALUES (?,?)", "intent", '{"durable":"LOCAL"}');
  const before = await raw.getAllAsync("SELECT * FROM app_metadata ORDER BY key"), outbox = await raw.getAllAsync("SELECT * FROM pending_operations");
  await raw.execAsync("CREATE TRIGGER fail_snapshot BEFORE UPDATE ON app_metadata WHEN NEW.key LIKE 'state_update_v10_snapshot:%' BEGIN SELECT RAISE(ABORT,'snapshot-window-failure'); END;");
  await expect(raw.withTransactionAsync(async () => {
    const window = await readStateUpdateSnapshotWindow(db, scope, ["event"]);
    await persistStateUpdateProjection(db, scope, envelope("event", "2026-10-06T10:00:00.000Z").row as never, true, window);
  })).rejects.toThrow("snapshot-window-failure");
  expect(await raw.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(before);
  expect(await raw.getAllAsync("SELECT * FROM pending_operations")).toEqual(outbox);
  expect(await raw.getFirstAsync("PRAGMA integrity_check")).toEqual({integrity_check:"ok"});
});

it.each(['id"quoted', "id%_literal", "id-ñ-😀", "id\\slash"])("window keeps all compatible aliases and binds marker identity %s literally", async id => {
  const extended = JSON.stringify(["append", "subject", "event-date", null, "older-extension"]);
  await insert(id, extended);
  await raw.runAsync("INSERT INTO app_metadata VALUES (?,?)", remoteKey(id), "legacy-marker");
  const window = await readStateUpdateSnapshotWindow(db, scope, [id]);
  expect(window.snapshots).toEqual(await stateUpdateSnapshots(db, scope, [id]));
  expect(window.snapshots).toHaveLength(1);
  await persistStateUpdateProjection(db, scope, envelope(id).row as never, true, window);
  expect((await raw.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",remoteKey(id)))?.value).toBe("legacy-marker");
  expect(await raw.getFirstAsync("SELECT value FROM app_metadata WHERE key=?",key(id,extended))).not.toBeNull();
});

it("keeps the parameter budget and full compatible reader above200 IDs while retaining only exact requested proofs", async () => {
  await insert("event");
  const read = vi.spyOn(raw,"getAllAsync");
  const window = await readStateUpdateSnapshotWindow(db,scope,["event",...Array.from({length:199},(_,n)=>"missing-"+n)]);
  expect(window.snapshots).toHaveLength(1);
  expect(read.mock.calls[0].length-1).toBeLessThanOrEqual(999);
  const oversized = await readStateUpdateSnapshotWindow(db,scope,Array.from({length:201},(_,n)=>"missing-"+n));
  expect(read.mock.calls.at(-1)!.length-1).toBeLessThanOrEqual(999);
  expect(oversized.snapshots).toEqual(await stateUpdateSnapshots(db,scope));
  expect(oversized.values.has(key("event"))).toBe(false);
  expect(oversized.values.has(remoteKey("event"))).toBe(false);
  expect(oversized.values.get(key("missing-0"))).toBeNull();
  expect(oversized.values.get(key("missing-0",alias()))).toBeNull();
  expect(oversized.values.get(remoteKey("missing-0"))).toBeNull();
  await persistStateUpdateProjection(db,scope,envelope("missing-0").row as never,true,oversized);
  expect(await raw.getFirstAsync("SELECT value FROM app_metadata WHERE key=?",remoteKey("missing-0"))).not.toBeNull();
});
