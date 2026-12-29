import {independentPolicyFenceKey,preserveKnownFact,isOperationalFact,operationPolicyKey,operationPoliciesEqual,type IndependentOperation} from "./operation-integrity";
import { attendanceCreationMatchesPending } from "./attendance-command-origin";
import { localScopeKeyPrefix, parseLocalScopeKey } from "./local-scope-key";
import { compositeIdentityKey } from "./state-update-identity";
import type * as SQLite from "expo-sqlite";
import { normalizePreparedAppViewDefinition } from "./app-view-definitions-cache";
import type { EntityRecordRow } from "./local-db";
import type { StateUpdateScope, StateUpdateProjectionDefinition } from "./state-update-offline";
import { normalizeStateUpdateLogicalDate, usesDatedSubjectHistory } from "./state-update-offline";

const SNAPSHOT = "state_update_v10_snapshot:";
const CURRENT = "state_update_v10_current:";
const REMOTE = "state_update_v10_remote:";
const MANIFEST = "state_update_v10_manifest:";
type Envelope = { format: 1; verified: boolean; row: EntityRecordRow; key?: string };
export type V10StateScope = {independentOperation?:IndependentOperation;independentFenceKnown?:boolean} & StateUpdateScope & { configuration: string };

export function stateUpdateLogicalRemoteId(row: Pick<EntityRecordRow, "server_id" | "values_json">) {
  const values = JSON.parse(row.values_json);
  const binding = values.__opcoStateUpdateRemote;
  return typeof values.appViewId === "string" && typeof values.subjectRecordId === "string" &&
    Array.isArray(values.stateValues) && binding?.format === 1 && typeof binding.recordId === "string"
    ? binding.recordId as string : row.server_id;
}
export function stateUpdateRemoteBinding(recordId: string) {
  return { format: 1 as const, recordId };
}
const parts = (s: V10StateScope) => [s.ownerKey, s.contractId, s.targetEntityTypeId, s.appViewId, s.configuration];
const snapshotKey = (s: V10StateScope, id: string) => SNAPSHOT + JSON.stringify([...parts(s), id]);
const currentKey = (s: V10StateScope, subject: string) => CURRENT + JSON.stringify([...parts(s), normalizeStateUpdateLogicalDate(s.date) ?? null, subject]);
const manifestKey = (s: V10StateScope) => MANIFEST + JSON.stringify([...parts(s), usesDatedSubjectHistory(s) ? null : normalizeStateUpdateLogicalDate(s.date) ?? null]);
async function read<T>(db: SQLite.SQLiteDatabase, key: string): Promise<T | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM app_metadata WHERE key = ?", key);
  if (!row?.value) return null;
  try { return JSON.parse(row.value) as T; } catch { return null; }
}
async function write(db: SQLite.SQLiteDatabase, key: string, value: unknown) {
  await db.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", key, JSON.stringify(value));
}
export async function stateUpdateV10Scope(db: SQLite.SQLiteDatabase, input: StateUpdateScope, definition?: StateUpdateProjectionDefinition): Promise<V10StateScope> {
  const cached = await db.getFirstAsync<{ definition_json: string|null; fence_json?:string }>(
    "SELECT (SELECT definition_json FROM app_view_definitions WHERE owner_key=? AND contract_id=? AND app_view_id=? LIMIT 1) AS definition_json,(SELECT value FROM app_metadata WHERE key=? LIMIT 1) AS fence_json",
    input.ownerKey,input.contractId,input.appViewId,independentPolicyFenceKey(input.ownerKey,input.contractId,input.appViewId),
  );
  let fields: unknown = null;
  let independentOperation:IndependentOperation|undefined=(input as StateUpdateScope & {independentOperation?:IndependentOperation}).independentOperation;
  let independentFenceKnown=false;
  let configuredDateFieldId: string | undefined;
  let cachedMode: StateUpdateScope["historyMode"], cachedUniqueness: StateUpdateScope["uniqueness"];
  try {
    const d = cached?.definition_json ? normalizePreparedAppViewDefinition(JSON.parse(cached.definition_json)) : null;
    const fence=cached?.fence_json?JSON.parse(cached.fence_json):null;
    if(fence?.id===input.appViewId&&fence?.config?.targetEntityTypeId===input.targetEntityTypeId&&isOperationalFact(fence.config)){
      independentFenceKnown=true;independentOperation??=fence.independentOperation?.version===1?fence.independentOperation:{version:1,kind:"CREATE",policyKey:operationPolicyKey(fence.config)};
    }
    const cachedDefinition = d?.kind === "state-update" && d.targetEntityTypeId === input.targetEntityTypeId ? d : null;
    const selected = definition ?? cachedDefinition;
    if (selected) {
      const d = selected;
      const config = cachedDefinition ? preserveKnownFact(cachedDefinition.appView,cached?.fence_json?JSON.parse(cached.fence_json):undefined).config : undefined;
      if(config&&isOperationalFact(config))independentOperation={version:1,kind:"CREATE",policyKey:operationPolicyKey(config)};
      const observation = definition ? definition.observationFieldId : (config && "workflowKey" in config && config.workflowKey === "attendance" && "observationFieldId" in config ? config.observationFieldId : undefined);
      configuredDateFieldId = d.dateFieldId;
      if (!definition && cachedDefinition) { cachedMode = cachedDefinition.historyMode; cachedUniqueness = cachedDefinition.uniqueness; }
      fields = [d.sourceEntityTypeId, d.subjectFieldId, d.dateFieldId ?? null,
        d.stateFields?.map((f: { fieldId: string; required: boolean }) => [f.fieldId, f.required]),
        [...(d.extraFields?.map((f: { id: string; required: boolean }) => [f.id, f.required]) ?? []), ...(observation ? [[observation, false]] : [])]];
    }
  } catch { /* Unknown cached definition cannot certify additional configuration. */ }
  const effective = { ...input, dateFieldId: input.dateFieldId ?? configuredDateFieldId, historyMode: input.historyMode ?? cachedMode, uniqueness: input.uniqueness ?? cachedUniqueness };
  return { ...effective, ...(independentFenceKnown?{independentFenceKnown:true}:{}), ...(independentOperation?{independentOperation}:{}), configuration: JSON.stringify([
    effective.historyMode ?? "update-current", effective.uniqueness ?? (effective.date ? "subject-date" : "subject"),
    usesDatedSubjectHistory(effective) ? effective.dateFieldId : null, fields,
    ...(effective.uniqueness === "subject-date-fields" ? [compositeIdentityKey(effective.identity)] : []),
    ...(independentOperation?["independent-operation-v1",independentOperation.policyKey]:[]),
  ]) };
}
export function stateUpdateEventDate(row: EntityRecordRow, scope: StateUpdateScope) {
  const v = JSON.parse(row.values_json);
  if (!usesDatedSubjectHistory(scope)) return normalizeStateUpdateLogicalDate(v.date);
  const field = v.stateValues?.find((f: { fieldId: string }) => f.fieldId === scope.dateFieldId);
  return normalizeStateUpdateLogicalDate(typeof field?.value === "string" ? field.value : undefined) ??
    (v.snapshotDateFieldId === scope.dateFieldId ? normalizeStateUpdateLogicalDate(v.snapshotEventDate) : undefined);
}
function compatibleConfiguration(stored: string, current: string) {
  if (stored === current) return true;
  try {
    const a = JSON.parse(stored), b = JSON.parse(current);
    if(a.at(-2)==="independent-operation-v1"&&b.at(-2)==="independent-operation-v1"&&JSON.stringify(a.slice(0,-1))===JSON.stringify(b.slice(0,-1))&&operationPoliciesEqual(a.at(-1),b.at(-1)))return true;
    if (a[1] === "subject-date-fields" || b[1] === "subject-date-fields") return false;
    // First preparation persists before caching its definition. Preserve that known mode/date
    // instead of making those snapshots disappear when the same definition becomes available.
    return a[3] === null && a.slice(0, 3).every((value: unknown, index: number) => value === b[index]);
  } catch { return false; }
}
// This window belongs to one coordinated transaction view, never to a sync run or
// a connection-wide cache. A different transaction/scope must use fresh reads.
export type StateUpdateSnapshotReadWindow = {
  db: SQLite.SQLiteDatabase;
  scope: string;
  values: Map<string, string | null>;
  snapshots: Envelope[];
};
export async function readStateUpdateSnapshotWindow(db: SQLite.SQLiteDatabase, scope: V10StateScope, recordIds: readonly string[]): Promise<StateUpdateSnapshotReadWindow> {
  const window: StateUpdateSnapshotReadWindow = { db, scope: JSON.stringify(parts(scope)), values: new Map(), snapshots: [] };
  window.snapshots = await selectStateUpdateSnapshots(db, scope, recordIds, window);
  return window;
}
type SubjectSelection = { subjectRecordId: string };
export async function stateUpdateSnapshots(db: SQLite.SQLiteDatabase, scope: V10StateScope, recordIds?: readonly string[], subject?: SubjectSelection): Promise<Envelope[]> {
  return selectStateUpdateSnapshots(db, scope, recordIds, undefined, subject);
}
async function selectStateUpdateSnapshots(db: SQLite.SQLiteDatabase, scope: V10StateScope, recordIds?: readonly string[], window?: StateUpdateSnapshotReadWindow, subject?: SubjectSelection): Promise<Envelope[]> {
  const prefix = SNAPSHOT + JSON.stringify(parts(scope).slice(0, 4)).slice(0, -1) + ",";
  const ids = recordIds ? [...new Set(recordIds)] : undefined;
  if (ids?.length === 0) return [];
  // A single-event refresh needs only that event's envelopes, not every historical
  // value in the scope. Keep all compatible configuration representations: choosing
  // just today's exact key plus one legacy alias would narrow the existing reader.
  // The prefix ends in ASCII ','; '-' is its exclusive binary range successor.
  // Guard malformed keys before JSON extraction and retain row order for the
  // existing duplicate/configuration/freshness selection below. Full readers and
  // destructive reconciliation still use the unbounded, unchanged path.
  const bounded = ids && ids.length <= 200;
  // Large atomic refreshes retain the same full compatible-envelope reader, but
  // collect exact marker/absence proofs in one statement instead of per event.
  // json_each uses one bound JSON value, avoiding SQLite variable-count limits.
  const remoteKeys = ids && window ? ids.map(id => REMOTE + JSON.stringify([scope.ownerKey, scope.contractId, scope.targetEntityTypeId, id])) : [];
  if (ids && window) {
    const legacy = JSON.parse(scope.configuration);
    legacy[3] = null;
    for (const id of ids) {
      window.values.set(snapshotKey(scope, id), null);
      window.values.set(snapshotKey({ ...scope, configuration: JSON.stringify(legacy) }, id), null);
    }
    for (const key of remoteKeys) window.values.set(key, null);
  }
  const selection = bounded
    ? `key>=? AND key<? AND CASE WHEN json_valid(substr(key,?)) THEN json_extract(substr(key,?),'$[5]') IN (${ids.map(() => "?").join(",")}) ELSE 0 END`
    : "";
  const bindings = bounded ? [prefix, prefix.slice(0, -1) + "-", SNAPSHOT.length + 1, SNAPSHOT.length + 1, ...ids] : [];
  const rows = bounded
    ? await db.getAllAsync<{ key: string; value: string }>(
      window
        ? `SELECT key,value FROM (SELECT rowid AS position,key,value FROM app_metadata WHERE ${selection}
           UNION ALL SELECT rowid AS position,key,value FROM app_metadata WHERE key IN (${remoteKeys.map(() => "?").join(",")})) ORDER BY position`
        : `SELECT key,value FROM app_metadata WHERE ${selection} ORDER BY rowid`,
      ...bindings, ...remoteKeys)
    : window && ids
      ? await db.getAllAsync<{ key: string; value: string }>(`SELECT key,value FROM (
          SELECT rowid AS position,key,value FROM app_metadata WHERE substr(key,1,length(?))=?
          UNION ALL SELECT rowid AS position,key,value FROM app_metadata WHERE key IN (SELECT value FROM json_each(?))) ORDER BY position`,
          prefix, prefix, JSON.stringify(remoteKeys))
      : subject
      ? await db.getAllAsync<{ key: string; value: string }>(`SELECT key,value FROM app_metadata WHERE key>=? AND key<?
          AND CASE WHEN json_valid(value) THEN CASE WHEN json_valid(json_extract(value,'$.row.values_json')) THEN
          json_extract(json_extract(value,'$.row.values_json'),'$.subjectRecordId')=?
          ELSE 0 END ELSE 0 END ORDER BY rowid`,
          prefix, prefix.slice(0,-1)+"-", subject.subjectRecordId)
      : await db.getAllAsync<{ key: string; value: string }>("SELECT key,value FROM app_metadata WHERE substr(key,1,length(?))=?", prefix, prefix);
  const found = new Map<string, Envelope>();
  for (const r of rows) {
    if (window?.values.has(r.key)) window.values.set(r.key, r.value);
    if (window && !r.key.startsWith(SNAPSHOT)) continue;
    try {
      const value = JSON.parse(r.value) as Envelope;
      const config = JSON.parse(r.key.slice(SNAPSHOT.length))[4] as string;
      if (value?.format !== 1 || !compatibleConfiguration(config, scope.configuration) ||
          value.row?.owner_key !== scope.ownerKey || value.row.contract_id !== scope.contractId ||
          value.row.entity_type_id !== scope.targetEntityTypeId || JSON.parse(value.row.values_json).appViewId !== scope.appViewId) continue;
      const v = JSON.parse(value.row.values_json), definition = JSON.parse(scope.configuration)[3];
      const fieldIds: [string, boolean][] = definition?.[3] ?? [], extras: [string, boolean][] = definition?.[4] ?? [];
      const verified = value.verified && fieldIds.every(([field]) => v.stateValues.some((f: { fieldId: string }) => f.fieldId === field) ||
        (field === scope.dateFieldId && !!stateUpdateEventDate(value.row, scope))) && extras.every(([field]) => Object.hasOwn(v.extraValues ?? {}, field));
      const entry = { ...value, verified, key: r.key }, id = stateUpdateLogicalRemoteId(value.row)!;
      const previous = found.get(id);
      if (!previous || (config === scope.configuration && JSON.parse(previous.key!.slice(SNAPSHOT.length))[4] !== config) ||
        Date.parse(value.row.remote_updated_at ?? "") > Date.parse(previous.row.remote_updated_at ?? "")) found.set(id, entry);
    } catch { /* Invalid or incompatible cache is not content proof. */ }
  }
  return [...found.values()];
}
export async function stateUpdateVirtualRecord(db: SQLite.SQLiteDatabase, input: { ownerKey: string; contractId: string; entityTypeId: string; recordId: string }) {
  // Resolve only an exact scoped virtual local_id. A global remote ID cannot choose an AppView.
  if (!input.recordId.startsWith("state_update_snapshot_")) return null;
  const prefix = SNAPSHOT + JSON.stringify([input.ownerKey, input.contractId, input.entityTypeId]).slice(0, -1) + ",";
  const rows = await db.getAllAsync<{ value: string }>("SELECT value FROM app_metadata WHERE substr(key,1,length(?))=?", prefix, prefix);
  for (const r of rows) {
    try { const p = JSON.parse(r.value) as Envelope; if (p?.format === 1 && p.row?.local_id === input.recordId) return p.row; } catch { /* Invalid cache is absent. */ }
  }
  try {
    const p = JSON.parse(input.recordId.slice("state_update_snapshot_".length));
    if (p[0] !== input.ownerKey || p[1] !== input.contractId || p[2] !== input.entityTypeId) return null;
    const cached = await read<Envelope>(db, SNAPSHOT + JSON.stringify(p));
    if (cached?.format === 1) return { ...cached.row, local_id: input.recordId };
  } catch { /* Unrecognized virtual identity is absent. */ }
  return null;
}
/** Resolve virtual physical references from one read-only transaction view. Keep
 * first-envelope and exact-key fallback semantics of stateUpdateVirtualRecord. */
export async function stateUpdateVirtualRecords(db: SQLite.SQLiteDatabase, input: {
  ownerKey: string; contractId: string; entityTypeId: string; recordIds: readonly string[];
}): Promise<Map<string, EntityRecordRow | null>> {
  const requested = new Set(input.recordIds.filter(id => id.startsWith("state_update_snapshot_")));
  const result = new Map<string, EntityRecordRow | null>();
  if (!requested.size) return result;
  const prefix = SNAPSHOT + JSON.stringify([input.ownerKey, input.contractId, input.entityTypeId]).slice(0, -1) + ",";
  const rows = await db.getAllAsync<{key: string; value: string}>("SELECT key,value FROM app_metadata WHERE substr(key,1,length(?))=?", prefix, prefix);
  const keys = new Map(rows.map(row => [row.key, row.value]));
  for (const row of rows) {
    try {
      const value = JSON.parse(row.value) as Envelope;
      if (value?.format === 1 && value.row && requested.has(value.row.local_id) && !result.has(value.row.local_id)) result.set(value.row.local_id, value.row);
    } catch { /* Same malformed-cache exclusion as the individual resolver. */ }
  }
  for (const id of requested) {
    if (result.has(id)) continue;
    let selected: EntityRecordRow | null = null;
    try {
      const parts = JSON.parse(id.slice("state_update_snapshot_".length));
      if (parts[0] === input.ownerKey && parts[1] === input.contractId && parts[2] === input.entityTypeId) {
        const key = SNAPSHOT + JSON.stringify(parts);
        // Unusual historical non-array keys are not covered by the prefix scan.
        const cached = key.startsWith(prefix) ? (keys.has(key) ? JSON.parse(keys.get(key)!) as Envelope : null) : await read<Envelope>(db, key);
        if (cached?.format === 1) selected = { ...cached.row, local_id: id };
      }
    } catch { /* An unrecognized virtual identity remains absent. */ }
    result.set(id, selected);
  }
  return result;
}

export async function rememberStateUpdateRemote(db: SQLite.SQLiteDatabase, scope: StateUpdateScope, recordId: string) {
  const key = REMOTE + JSON.stringify([scope.ownerKey, scope.contractId, scope.targetEntityTypeId, recordId]);
  await db.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING", key, JSON.stringify({ format: 1, recordId }));
}
export async function persistStateUpdateProjection(db: SQLite.SQLiteDatabase, scope: V10StateScope, row: EntityRecordRow, verified: boolean, window?: StateUpdateSnapshotReadWindow) {
  const id = stateUpdateLogicalRemoteId(row);
  if (!id) throw new Error("El snapshot de estado no tiene identidad remota.");
  const values = window?.db === db && window.scope === JSON.stringify(parts(scope)) ? window.values : undefined;
  const take = (key: string) => {
    const known = values?.has(key) ?? false;
    const value = values?.get(key);
    // Consume each proof once. A repeated write must observe the preceding write.
    values?.delete(key);
    return { known, value };
  };
  const remote = values ? take(REMOTE + JSON.stringify([scope.ownerKey, scope.contractId, scope.targetEntityTypeId, id])) : undefined;
  const selectedPrior = values ? take(snapshotKey(scope, id)) : undefined;
  // ON CONFLICT DO NOTHING changes nothing for any existing marker, including
  // legacy values. Absence/unknown still executes the original durable insert.
  if (!remote?.known || typeof remote.value !== "string") await rememberStateUpdateRemote(db, scope, id);
  let prior: Envelope | null;
  if (selectedPrior?.known) {
    try { prior = selectedPrior.value ? JSON.parse(selectedPrior.value) as Envelope : null; }
    catch { prior = null; }
  } else prior = await read<Envelope>(db, snapshotKey(scope, id));
  // updatedAt resolves freshness of the SAME event, never selection of the workflow's current.
  if (prior?.format === 1 && Date.parse(prior.row.remote_updated_at ?? "") > Date.parse(row.remote_updated_at ?? "")) return;
  if (prior?.verified && !verified && prior.row.remote_updated_at === row.remote_updated_at) {
    await write(db, snapshotKey(scope, id), { ...prior, row: { ...prior.row, local_id: row.local_id } });
    return;
  }
  await write(db, snapshotKey(scope, id), { format: 1, verified, row } satisfies Envelope);
  const configuration = JSON.parse(scope.configuration);
  if (verified && configuration[3] !== null) {
    configuration[3] = null;
    const legacyKey = snapshotKey({ ...scope, configuration: JSON.stringify(configuration) }, id);
    const selectedLegacy = values ? take(legacyKey) : undefined;
    // Skip only a deletion proven to affect zero rows in this transaction.
    if (!selectedLegacy?.known || selectedLegacy.value !== null) await db.runAsync("DELETE FROM app_metadata WHERE key=?", legacyKey);
  }
}
export async function persistStateUpdateAuthority(db: SQLite.SQLiteDatabase, scope: V10StateScope, subject: string, remoteId: string | null, verified: boolean, requiresCoverage = false) {
  await write(db, currentKey(scope, subject), { format: 1, verified, remoteId, requiresCoverage });
}
export async function stateUpdateAuthority(db: SQLite.SQLiteDatabase, scope: V10StateScope, subject: string) {
  const prefix = CURRENT + JSON.stringify(parts(scope).slice(0, 4)).slice(0, -1) + ",";
  const entries = await db.getAllAsync<{ key: string; value: string }>("SELECT key,value FROM app_metadata WHERE substr(key,1,length(?))=?", prefix, prefix);
  for (const row of entries.sort((a, b) => Number(b.key === currentKey(scope, subject)) - Number(a.key === currentKey(scope, subject)))) {
    try {
      const p = JSON.parse(row.key.slice(CURRENT.length));
      if (p[5] !== (normalizeStateUpdateLogicalDate(scope.date) ?? null) || p[6] !== subject || !compatibleConfiguration(p[4], scope.configuration)) continue;
      const r = JSON.parse(row.value) as { format: number; verified: boolean; remoteId: string | null; requiresCoverage?: boolean };
      if (r.format === 1 && r.verified && !r.requiresCoverage && (r.remoteId === null || typeof r.remoteId === "string")) return r;
    } catch { /* No authority from malformed markers. */ }
  }
  return null;
}
/** Compare representations of one remote identity only; pending overlays are separate.
 * A receipt's later physical insertion/cache touch cannot advance its remote version.
 * On equal/unknown versions prefer the canonical cache, then a stable local identity.
 */
function preferSyncedRepresentation(candidate: EntityRecordRow, previous: EntityRecordRow) {
  const candidateVersion = Date.parse(candidate.remote_updated_at ?? "");
  const previousVersion = Date.parse(previous.remote_updated_at ?? "");
  if (Number.isFinite(candidateVersion) || Number.isFinite(previousVersion)) {
    if (!Number.isFinite(candidateVersion)) return false;
    if (!Number.isFinite(previousVersion)) return true;
    if (candidateVersion !== previousVersion) return candidateVersion > previousVersion;
  }
  const canonical = (row: EntityRecordRow) => row.server_id === stateUpdateLogicalRemoteId(row);
  if (canonical(candidate) !== canonical(previous)) return canonical(candidate);
  return candidate.local_id < previous.local_id;
}
export async function stateUpdateRows(db: SQLite.SQLiteDatabase, input: StateUpdateScope, selected?: SubjectSelection): Promise<EntityRecordRow[]> {
  const scope = await stateUpdateV10Scope(db, input);
  let all = await db.getAllAsync<EntityRecordRow>(`SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=?
    ${selected ? "AND CASE WHEN json_valid(values_json) THEN json_extract(values_json,'$.appViewId')=? AND json_extract(values_json,'$.subjectRecordId')=?" + " ELSE 0 END" : ""}`,
    scope.ownerKey, scope.contractId, scope.targetEntityTypeId,
    ...(selected ? [scope.appViewId, selected.subjectRecordId] : []));
  // Resolve freshness/overlays across this subject before the caller filters its day.
  // Filtering dates first could resurrect an older envelope after an event moved day.
  let snapshots = await stateUpdateSnapshots(db, scope, undefined, selected);
  if (selected) {
    // Subject filtering discovers candidate IDs, not their winning representation.
    // Fetch every compatible envelope/receipt of those IDs before applying the
    // final subject/date filter, so a newer moved record cannot resurrect an old copy.
    const ids=[...new Set([...all.map(stateUpdateLogicalRemoteId),...snapshots.map(p=>stateUpdateLogicalRemoteId(p.row))].filter((id):id is string=>!!id))];
    if(ids.length>200) return stateUpdateRows(db,input);
    if(ids.length) {
      snapshots=await stateUpdateSnapshots(db,scope,ids);
      const marks=ids.map(()=>"?").join(",");
      all=await db.getAllAsync<EntityRecordRow>(`SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND (
        CASE WHEN json_valid(values_json) THEN json_extract(values_json,'$.appViewId')=? AND json_extract(values_json,'$.subjectRecordId')=? ELSE 0 END
        OR server_id IN (${marks}) OR CASE WHEN json_valid(values_json) THEN json_extract(values_json,'$.__opcoStateUpdateRemote.recordId') IN (${marks}) ELSE 0 END) ORDER BY rowid`,
        scope.ownerKey,scope.contractId,scope.targetEntityTypeId,scope.appViewId,selected.subjectRecordId,...ids,...ids);
    }
  }
  const legacy = all.filter(row => {
    const values = JSON.parse(row.values_json);
    return values.appViewId === scope.appViewId && (scope.uniqueness !== "subject-date-fields" || (!!scope.identity && compositeIdentityKey(values.identity) === compositeIdentityKey(scope.identity)));
  });
  // Preserve collision handling against foreign/other-day occupants without
  // materializing every historical row in this entity.
  const occupants = new Map(all.map(row => [row.local_id, row]));
  const missing = selected ? [...new Set(snapshots.map(p => p.row.local_id).filter(id => !occupants.has(id)))] : [];
  for (let offset=0; offset<missing.length; offset+=100) {
    const ids=missing.slice(offset,offset+100);
    const rows=await db.getAllAsync<EntityRecordRow>(`SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND local_id IN (${ids.map(()=>"?").join(",")})`, scope.ownerKey,scope.contractId,scope.targetEntityTypeId,...ids);
    for(const row of rows) occupants.set(row.local_id,row);
  }
  const manifest = await read<{ ids: string[] }>(db, manifestKey(scope));
  const remote = new Map<string, EntityRecordRow>();
  for (const row of legacy.filter(r => r.sync_status === "synced")) {
    const id = stateUpdateLogicalRemoteId(row);
    if (id && (!manifest || manifest.ids.includes(id) ||
      (!usesDatedSubjectHistory(scope) && normalizeStateUpdateLogicalDate(JSON.parse(row.values_json).date) !== normalizeStateUpdateLogicalDate(scope.date)))) {
      const previous = remote.get(id);
      if (!previous || preferSyncedRepresentation(row, previous)) remote.set(id, row);
    }
  }
  for (const projection of snapshots) {
    let row = projection.row;
    const id = stateUpdateLogicalRemoteId(row)!;
    const occupant = occupants.get(row.local_id);
    if (occupant && (JSON.parse(occupant.values_json).appViewId !== scope.appViewId ||
        (occupant.sync_status !== "synced" && stateUpdateLogicalRemoteId(occupant) !== id))) {
      const identity = projection.key ? JSON.parse(projection.key.slice(SNAPSHOT.length)) : [...parts(scope), id];
      row = { ...row, local_id: "state_update_snapshot_" + JSON.stringify(identity) };
    }
    const previous = remote.get(id);
    if (!previous || Date.parse(row.remote_updated_at ?? "") >= Date.parse(previous.remote_updated_at ?? "")) remote.set(id, row);
  }
  const pending = legacy.filter(r => r.sync_status !== "synced");
  for (const row of pending) {
    const id = stateUpdateLogicalRemoteId(row);
    if (id && (!scope.date || normalizeStateUpdateLogicalDate(JSON.parse(row.values_json).date) === normalizeStateUpdateLogicalDate(scope.date))) {
      remote.delete(id); // Display only this query's scoped overlay, never consume it from hydration.
    }
  }
  // Presentation overlay only. Never bind/confirm a physical command from a GET.
  for (const [remoteId, row] of remote) {
    const values = JSON.parse(row.values_json);
    if (pending.some(p => attendanceCreationMatchesPending(values.attendanceCreationCommand,
      JSON.parse(p.values_json), scope, remoteId))) remote.delete(remoteId);
  }
  return [...remote.values(), ...pending];
}
export async function reconcileStateUpdateProjections(db: SQLite.SQLiteDatabase, scope: V10StateScope, ids: string[]) {
  const rows = await stateUpdateSnapshots(db, scope);
  let removed = 0;
  for (const { row, key } of rows) {
    if ((!usesDatedSubjectHistory(scope) && normalizeStateUpdateLogicalDate(JSON.parse(row.values_json).date) !== normalizeStateUpdateLogicalDate(scope.date)) ||
      ids.includes(stateUpdateLogicalRemoteId(row)!)) continue;
    await db.runAsync("DELETE FROM app_metadata WHERE key=?", key ?? snapshotKey(scope, stateUpdateLogicalRemoteId(row)!)); removed++;
  }
  // Hide stale legacy cache for this workflow without deleting shared rows/receipts or outbox.
  await write(db, manifestKey(scope), { ids });
  return removed;
}
export async function invalidateStateUpdateAuthorities(db: SQLite.SQLiteDatabase, scope: V10StateScope, subject: string) {
  const prefix = CURRENT + JSON.stringify(parts(scope).slice(0, 4)).slice(0, -1) + ",";
  const rows = await db.getAllAsync<{ key: string }>("SELECT key FROM app_metadata WHERE substr(key,1,length(?))=?", prefix, prefix);
  for (const row of rows) {
    try { const key = JSON.parse(row.key.slice(CURRENT.length)); if ((!scope.identity || key[4] === scope.configuration) && key.at(-1) === subject) await db.runAsync("DELETE FROM app_metadata WHERE key=?", row.key); } catch { /* Unrecognized marker is not authority. */ }
  }
  const coveragePrefix = localScopeKeyPrefix("state_update_current_coverage", [scope.ownerKey, scope.contractId, scope.appViewId]);
  const coverageRows = await db.getAllAsync<{ key: string; value: string }>(
    "SELECT key,value FROM app_metadata WHERE substr(key,1,length(?))=?", coveragePrefix, coveragePrefix);
  for (const row of coverageRows) {
    const key = parseLocalScopeKey(row.key, "state_update_current_coverage");
    if (!key || key[0] !== scope.ownerKey || key[1] !== scope.contractId || key[2] !== scope.appViewId ||
        key[4] !== scope.targetEntityTypeId || (scope.identity && key[9] !== compositeIdentityKey(scope.identity))) continue;
    const value = JSON.parse(row.value);
    if (value.subjects?.[subject]) { value.subjects[subject] = { status: "failed" }; value.status = "partial"; await write(db, row.key, value); }
  }
}
