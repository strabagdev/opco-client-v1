import type { PanelSnapshotScope } from "./local-db";
import type { OpcoNetworkDiagnostics } from "./opco-api";

export type PanelReadEvent = {
  readId: string; at: string; scopeFingerprint: string; datasetFingerprint: string; keyFingerprint: string;
  expectedRevision: string | null; actualRevision: string | null;
  phase: "request" | "response" | "definition" | "snapshot_write" | "snapshot_read" | "transport";
  result: "started" | "received" | "matched" | "reconciled" | "persisted" | "hit" | "miss" | "failed" | "cancelled";
  errorCode: string | null; page: number; pageSize: number;
  syncedAt: string | null;
  causeCode?: string | null;
  causeType?: string | null;
  httpStatus?: number | null;
};
type ReadScope = { readId: string; key: PanelSnapshotScope };
let sequence = 0;
let events: readonly PanelReadEvent[] = [];
const scopes = new Map<string, {scope:string;read:ReadScope}>();
const listeners = new Set<() => void>();
function fingerprint(value: string) {
  let hash = 0;
  for (let n = 0; n < value.length; n++) hash = ((hash << 5) - hash + value.charCodeAt(n)) | 0;
  return `panel_fp_${(hash >>> 0).toString(16).padStart(8, "0")}`;
}
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, stable(item)]));
  return value ?? null;
}
const safeRevision = (value?: string | null) => !value ? null : /^[a-f0-9]{64}$/i.test(value) ? value : fingerprint(value);

export function beginPanelRead(key: PanelSnapshotScope): ReadScope {
  const readId = `panel-read-${Date.now()}-${++sequence}`;
  const read={readId,key};
  scopes.set(readId, {scope:JSON.stringify([key.ownerKey, key.contractId]),read});
  // Scope equality is exact and internal; a diagnostic fingerprint is never authorization.
  if (scopes.size > 80) scopes.delete(scopes.keys().next().value!);
  return read;
}
const safeCause=(code:unknown)=>typeof code==="string"&&/^[A-Z][A-Z0-9_]{0,79}$/.test(code)?code:null;
const safeCauseType=(name:unknown)=>typeof name==="string"&&["Error","TypeError","SyntaxError","OpcoApiError","OpcoNetworkError","PanelDefinitionError","PanelCompatibilityError","PanelLocalReadError","PanelSnapshotMissingError","RevisionReceiptError","AnalysisUnavailableError"].includes(name)?name:null;
const safeStatus=(status:unknown)=>typeof status==="number"&&Number.isInteger(status)&&status>=100&&status<=599?status:null;
export function panelReadFailure(error:unknown) {
  const value=error&&typeof error==="object"?error as {code?:unknown;status?:unknown;name?:unknown}:{};
  return {causeCode:safeCause(value.code)??"UNCLASSIFIED_READ_FAILURE",causeType:safeCauseType(value.name),httpStatus:safeStatus(value.status)};
}
/** Reuses the existing API diagnostic callback and read ID; never records bodies/headers. */
export function recordPanelReadTransport(diagnostics:OpcoNetworkDiagnostics) {
  const read=scopes.get(diagnostics.diagnosticRequestId??"")?.read;if(!read)return;
  recordPanelRead(read,"transport",diagnostics.operationResult==="success"?"received":"failed",undefined,null,undefined,
    {causeCode:safeCause(diagnostics.errorCode),httpStatus:diagnostics.httpStatus});
}
export function recordPanelRead(scope: ReadScope, phase: PanelReadEvent["phase"], result: PanelReadEvent["result"],
  revision?: string | null, errorCode: string | null = null, syncedAt?: string | null,
  failure?:{causeCode?:string|null;causeType?:string|null;httpStatus?:number|null}) {
  const key = { ...scope.key, configRevision: revision ?? scope.key.configRevision ?? null };
  const event: PanelReadEvent = {
    readId: scope.readId, at: new Date().toISOString(), phase, result,
    scopeFingerprint: fingerprint(JSON.stringify([key.ownerKey, key.contractId, key.appViewId])),
    datasetFingerprint: fingerprint(key.datasetId),
    keyFingerprint: fingerprint(JSON.stringify(stable({ ...key, filters: key.filters ?? {}, search: key.search?.trim() || "" }))),
    expectedRevision: safeRevision(scope.key.configRevision), actualRevision: safeRevision(revision),
    errorCode: errorCode && /^PANEL_[A-Z_]+$/.test(errorCode) ? errorCode : null,
    page: key.page, pageSize: key.pageSize,
    syncedAt: syncedAt && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(syncedAt) ? syncedAt : null,
    causeCode:safeCause(failure?.causeCode),
    causeType:safeCauseType(failure?.causeType),
    httpStatus:safeStatus(failure?.httpStatus)??[...events].reverse().find(event=>event.readId===scope.readId&&event.phase==="transport")?.httpStatus??null,
  };
  events = [...events, event].slice(-80);
  listeners.forEach(listener => { try { listener(); } catch { /* Observers cannot fail a read. */ } });
}
export const getPanelReadEvents = () => events;
export function subscribePanelReadEvents(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function panelReadRows(history: readonly PanelReadEvent[], ownerKey: string | null, contractId: string | null): string[][] {
  const scope = JSON.stringify([ownerKey, contractId]);
  const selected = ownerKey && contractId ? history.filter(event => scopes.get(event.readId)?.scope === scope) : [];
  return selected.length ? selected.map((event, n) => [`PANEL ${n + 1}`, JSON.stringify(event)]) : [["PANEL", "Sin lectura registrada para el scope activo"]];
}
