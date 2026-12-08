import type { EntityDefinition, EntityField, EntityRecordValue } from './opco-api';
import type { CachedEntityRecord, OfflineRecordPayload, PendingOperation } from './offline-records';
import { revisionCanonical } from './revision-receipts';
import { getWritableFields } from './record-form';
import { recordCreateCommand } from './record-create-command';

export type IntegerReplacementField = { target: EntityField; source: { id: string; key: string; name: string } };
export type IntegerResolutionSnapshot = { operation: PendingOperation; record: CachedEntityRecord };
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function integerReplacementFields(definition: EntityDefinition): IntegerReplacementField[] {
  const result: IntegerReplacementField[] = [];
  for (const target of definition.fields) {
    const rule = target.config?.integerReplacement;
    if ((target.config?.display as {showInClient?:boolean}|undefined)?.showInClient === false) continue;
    if (!rule || !getWritableFields(definition).some(field=>field.id===target.id)) continue;
    if (!object(rule) || rule.version !== 1 || typeof rule.sourceFieldId !== 'string' || !object(rule.source) ||
      rule.source.id !== rule.sourceFieldId || typeof rule.source.key !== 'string' || !rule.source.key ||
      typeof rule.source.name !== 'string' || rule.source.type !== 'TEXT' || target.type !== 'INTEGER' ||
      target.active === false || target.multiple || rule.source.id === target.id || rule.source.key === target.key ||
      result.some(p => p.source.id === rule.sourceFieldId)) throw new Error('La definición no permite revisar esta cantidad con seguridad. Actualiza su lectura.');
    result.push({ target, source: { id: rule.source.id, key: rule.source.key, name: rule.source.name } });
  }
  return result;
}
export function needsIntegerReplacementReview(record: CachedEntityRecord, definition: EntityDefinition) {
  return record.syncErrorCode === 'FIELD_REPLACEMENT_CONFLICT' || record.syncErrorCode === 'INVALID_FIELD_VALUE' &&
    integerReplacementFields(definition).some(p=>Object.hasOwn(record.values,p.source.key));
}
export const integerResolutionFingerprint = (value: unknown) => revisionCanonical(value);
export function originalIntegerResolutionCommand(snapshot: IntegerResolutionSnapshot) {
  const op=snapshot.operation,payload=op.payload as OfflineRecordPayload;
  if(op.operation==='CREATE'){
    const command=recordCreateCommand(op);
    return {clientRequestId:command.clientRequestId,values:command.values};
  }
  const sent=payload.sentCommand??payload.rejectedCommand;
  if(!sent || typeof sent.clientRequestId!=='string' || !sent.clientRequestId || typeof sent.expectedUpdatedAt!=='string' || !object(sent.values))throw new Error('No se conserva la confirmación del envío original. El pendiente no se modificó; revisa su sincronización antes de sustituirlo.');
  return {clientRequestId:sent.clientRequestId,expectedUpdatedAt:sent.expectedUpdatedAt,values:sent.values};
}
export function requireIntegerResolution(snapshot: IntegerResolutionSnapshot, definition: EntityDefinition) {
  const { operation: op, record } = snapshot;
  const payload = op.payload as OfflineRecordPayload;
  if (!['CREATE','UPDATE'].includes(op.operation) || op.entityTypeId !== definition.id || op.localRecordId !== record.localId ||
    !['failed','conflict'].includes(record.syncStatus) || op.attempts < 1 ||
    !(payload.lastErrorHttpStatus === 409 && (op.lastErrorCode === 'FIELD_REPLACEMENT_CONFLICT' || payload.integerReplacementRejected === true) ||
      payload.lastErrorHttpStatus === 400 && op.lastErrorCode === 'INVALID_FIELD_VALUE') ||
    (op.operation === 'CREATE' && (op.serverRecordId || record.serverId))) {
    throw new Error('Primero debe confirmarse el resultado del envío original. No se cambió la operación pendiente.');
  }
  originalIntegerResolutionCommand(snapshot);
  const fields = integerReplacementFields(definition).filter(p => Object.hasOwn(payload.values,p.source.key) || Object.hasOwn(payload.values,p.target.key));
  if (!fields.length) throw new Error('La definición actual no permite resolver esta operación. Se conserva el pendiente.');
  return fields;
}
export function resolvedIntegerValues(snapshot: IntegerResolutionSnapshot, definition: EntityDefinition, choices: Record<string,string>) {
  const fields = requireIntegerResolution(snapshot,definition);
  const values = { ...(snapshot.operation.payload as OfflineRecordPayload).values };
  for (const {target,source} of fields) {
    const text = choices[target.id]?.trim();
    const value = text && /^[+-]?\d+$/.test(text) ? Number(text) : NaN;
    const validation = target.config?.validation as {minimum?:number;maximum?:number} | undefined;
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647 ||
      (typeof validation?.minimum === 'number' && value < validation.minimum) || (typeof validation?.maximum === 'number' && value > validation.maximum)) {
      throw new Error(`Ingresa un número entero válido en «${target.name}».`);
    }
    delete values[source.key];
    values[target.key] = value;
  }
  return values as Record<string,EntityRecordValue>;
}
