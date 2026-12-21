import { stateUpdateVirtualRecord, stateUpdateVirtualRecords } from "./state-update-v10-storage";
// @ts-expect-error Node types are intentionally absent from Expo config.
import { mkdtempSync, rmSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fileDatabase } from "../test/session-sqlite-fixture";
import { getLocalDatabase, closeLocalDatabase, __resetLocalDatabaseForTests } from "./local-db";
const sqlite = vi.hoisted(() => ({openDatabaseAsync: vi.fn()}));
vi.mock("expo-sqlite", () => sqlite);
let dir: string, raw: ReturnType<typeof fileDatabase>, store: ReturnType<typeof getLocalDatabase>;
let reads: ReturnType<typeof vi.spyOn>, writes: ReturnType<typeof vi.spyOn>;
const scope = {ownerKey: "owner:batch", contractId: "contract", appViewId: "view", targetEntityTypeId: "events", date: "2026-12-20", historyMode: "append" as const, uniqueness: "subject-date" as const};
const point = {ownerKey: scope.ownerKey, contractId: scope.contractId, appViewId: scope.appViewId, entityTypeId: scope.targetEntityTypeId, date: scope.date};
const stateFields = [{fieldId: "state", label: "State", required: true, options: [{optionId: "a", label: "A"}]}];
const event = (id: string, date = scope.date) => ({subject: {id: "person-" + id, displayName: "Synthetic " + id}, current: {recordId: id, date, updatedAt: "2026-12-20T10:00:00.000Z", stateValues: [{fieldId: "state", optionId: "a", label: "A"}], extraValues: {}}});
beforeEach(async () => {
  __resetLocalDatabaseForTests(); dir = mkdtempSync("/tmp/opco-presentation-batch-"); raw = fileDatabase(dir + "/db.sqlite");
  reads = vi.spyOn(raw, "getAllAsync"); writes = vi.spyOn(raw, "runAsync"); sqlite.openDatabaseAsync.mockResolvedValue(raw);
  store = getLocalDatabase(); await store.getSelectedContractId();
  await store.upsertAppViewDefinition({ownerKey: scope.ownerKey, contractId: scope.contractId, appViewId: scope.appViewId, appViewType: "WORKFLOW", workflowKey: "attendance", status: "ready", lastPreparedAt: "2026-12-20T10:00:00.000Z",
    definition: {kind: "state-update", appView: {id: scope.appViewId, name: "Synthetic", slug: "synthetic", icon: null, sortOrder: 0, type: "WORKFLOW", config: {workflowKey: "attendance", sourceEntityTypeId: "people", targetEntityTypeId: "events", personFieldId: "person", dateFieldId: "date", statusFieldId: "state", repetitionPolicy: "MULTIPLE"}},
      sourceEntityTypeId: "people", targetEntityTypeId: "events", subjectFieldId: "person", dateFieldId: "date", historyMode: "append", uniqueness: "subject-date", stateFields, extraFields: []}});
});
afterEach(async () => { await closeLocalDatabase(); __resetLocalDatabaseForTests(); vi.restoreAllMocks(); rmSync(dir, {recursive: true, force: true}); });
async function compare(ids: string[], selected = point) {
  const expected = await Promise.all(ids.map(async recordId => {
    const scoped = await store.getCachedRecord({...selected, recordId});
    const physicalId = scoped?.localId ?? recordId;
    const physical = await store.getCachedRecord({ownerKey: selected.ownerKey, contractId: selected.contractId, entityTypeId: selected.entityTypeId, recordId: physicalId});
    return {recordId, scoped, physicalId, physical};
  }));
  const batch = await store.getCachedRecordBatch({...selected, recordIds: ids});
  for (const item of expected) {expect(batch.scoped.get(item.recordId)).toEqual(item.scoped); expect(batch.physical.get(item.physicalId)).toEqual(item.physical);}
  return batch;
}
describe("read-only Attendance presentation transaction", () => {
  it("returns the ordinary reader's exact identities and values for a large history with constant full scans", async () => {
    const ids = Array.from({length: 143}, (_, i) => "event-" + i);
    await store.upsertStateUpdateSnapshot({...scope, complete: false, items: ids.map(id => event(id))});
    await compare([ids[0], ids[142], "missing"]);
    reads.mockClear(); writes.mockClear(); const batch = await store.getCachedRecordBatch({...point, recordIds: ids});
    expect(batch.scoped.size).toBe(143); expect([...batch.scoped.values()].every(Boolean)).toBe(true);
    const fullScans = reads.mock.calls.filter((call: unknown[]) => String(call[0]).includes("SELECT key,value FROM app_metadata WHERE substr(key,1,length(?))=?"));
    expect(fullScans).toHaveLength(3); expect(reads.mock.calls.length).toBeLessThan(10); expect(writes).not.toHaveBeenCalled();
  });
  it.each(["pending_update", "failed", "conflict", "syncing"])("retains the exact %s overlay and leaves row, frozen command and outbox bytes untouched", async status => {
    const saved = await store.saveStateUpdateLocally({...scope, repetitionPolicy: "MULTIPLE", subjectRecordId: "person", subjectDisplayName: "Synthetic", stateFields, stateValues: [{fieldId: "state", optionId: "a"}]});
    await raw.runAsync("UPDATE entity_records SET sync_status=? WHERE local_id=?", status, saved.localRecordId);
    const before = {rows: await raw.getAllAsync("SELECT * FROM entity_records"), outbox: await raw.getAllAsync("SELECT * FROM pending_operations")};
    await compare([saved.localRecordId, "missing"]);
    expect(await raw.getAllAsync("SELECT * FROM entity_records")).toEqual(before.rows); expect(await raw.getAllAsync("SELECT * FROM pending_operations")).toEqual(before.outbox);
  });
  it("does not leak records across owner, contract, view or date", async () => {
    await store.upsertStateUpdateSnapshot({...scope, complete: false, items: [event("one")]});
    for (const selected of [{...point, ownerKey: "other-owner"}, {...point, contractId: "other-contract"}, {...point, appViewId: "other-view"}, {...point, date: "2026-12-19"}]) {
      const batch = await compare(["one"], selected); expect(batch.scoped.get("one")).toBeNull();
    }
  });
  it("uses a new transaction view after an ACK/version changes instead of retaining the previous read proof", async () => {
    await store.upsertStateUpdateSnapshot({...scope, complete: false, items: [event("one")]});
    const before = await compare(["one"]); const next = event("one"); next.current.updatedAt = "2026-12-20T11:00:00.000Z"; next.current.stateValues[0].label = "Updated label";
    await store.upsertStateUpdateSnapshot({...scope, complete: false, items: [next]});
    const after = await compare(["one"]); expect(after.scoped.get("one")?.remoteUpdatedAt).not.toBe(before.scoped.get("one")?.remoteUpdatedAt);
    expect(before.scoped.get("one")?.remoteUpdatedAt).toBe("2026-12-20T10:00:00.000Z");
  });
  it("keeps the original resolver for a physical local/server alias collision", async () => {
    const saved = await store.saveStateUpdateLocally({...scope, repetitionPolicy: "MULTIPLE", subjectRecordId: "person", subjectDisplayName: "Synthetic", stateFields, stateValues: [{fieldId: "state", optionId: "a"}]});
    const [row] = await raw.getAllAsync<Record<string, unknown>>("SELECT * FROM entity_records WHERE local_id=?", saved.localRecordId);
    for (const [local, server] of [["alias", "physical-A"], ["physical-B", "alias"]]) await raw.runAsync(
      "INSERT INTO entity_records(local_id,server_id,owner_key,contract_id,entity_type_id,display_name,values_json,remote_updated_at,cached_at,sync_status) VALUES (?,?,?,?,?,?,?,?,?,?)",
      local, server, scope.ownerKey, scope.contractId, scope.targetEntityTypeId, "Synthetic", row.values_json, "2026-12-20T10:00:00.000Z", "2026-12-20T10:00:00.000Z", "synced");
    await compare(["alias", "physical-A", "physical-B", saved.localRecordId]);
  });
});

it("keeps exact virtual aliases, first-envelope order, fallback and foreign-scope rejection with one scan", async () => {
  const encoded = [scope.ownerKey, scope.contractId, scope.targetEntityTypeId, scope.appViewId, "configuration", "remote"];
  const fallback = "state_update_snapshot_" + JSON.stringify(encoded), direct = "state_update_snapshot_non-json-direct";
  const row = {local_id: direct, server_id: "remote", owner_key: scope.ownerKey, contract_id: scope.contractId, entity_type_id: scope.targetEntityTypeId,
    display_name: "First", values_json: JSON.stringify({appViewId: scope.appViewId, subjectRecordId: "person", stateValues: []}), sync_status: "synced", cached_at: "2026-12-20T10:00:00Z", remote_updated_at: "2026-12-20T10:00:00Z"};
  const namespace = "state_update_v10_snapshot:";
  await raw.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)", namespace + JSON.stringify(encoded), JSON.stringify({format: 1, row}));
  await raw.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)", namespace + JSON.stringify([...encoded.slice(0, 5), "second"]), JSON.stringify({format: 1, row: {...row, display_name: "Must not replace first alias"}}));
  const ids = [fallback, direct, "state_update_snapshot_broken", "ordinary-remote-id"];
  const db = raw as unknown as Parameters<typeof stateUpdateVirtualRecord>[0];
  const input = {ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: scope.targetEntityTypeId};
  const expected = await Promise.all(ids.map(recordId => stateUpdateVirtualRecord(db, {...input, recordId})));
  reads.mockClear(); writes.mockClear(); const result = await stateUpdateVirtualRecords(db, {...input, recordIds: ids});
  for (const [index, id] of ids.entries()) expect(result.get(id) ?? null).toEqual(expected[index]);
  expect(reads).toHaveBeenCalledTimes(1); expect(writes).not.toHaveBeenCalled();
  const foreign = await stateUpdateVirtualRecords(db, {...input, ownerKey: "other-owner", recordIds: [fallback, direct]});
  expect([...foreign.values()]).toEqual([null, null]);
});
