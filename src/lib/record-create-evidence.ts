import { OpcoApiError, type EntityRecordResponse } from "./opco-api";

/** Identity confirmation is never an original version for a subsequent local edit. */
export type RecordCreateAcknowledgement = {
  version: 1;
  kind: "original" | "identity-only";
  clientRequestId: string;
  recordId: string;
};

export function classifyCreateAcknowledgement(response: EntityRecordResponse, status: number, clientRequestId: string): RecordCreateAcknowledgement {
  const fail = () => { throw new OpcoApiError("No se puede verificar la confirmación de creación. El pendiente se conserva.", "CREATE_EVIDENCE_INVALID", 409); };
  const record = response?.record;
  if (![200,201].includes(status) || !clientRequestId || !record || typeof record.id !== "string" || !record.id ||
      typeof record.displayName !== "string" || typeof record.updatedAt !== "string" || !Number.isFinite(Date.parse(record.updatedAt)) ||
      !record.values || typeof record.values !== "object" || Array.isArray(record.values)) return fail();
  const explicit = response.createEvidence;
  if (response.createReceiptVersion !== undefined && response.createReceiptVersion !== 1) return fail();
  if (explicit !== undefined && (explicit.version !== 1 || explicit.kind !== "identity-only" ||
      explicit.clientRequestId !== clientRequestId || explicit.recordId !== record.id || response.createReceiptVersion !== undefined)) return fail();
  return {version:1,kind:response.createReceiptVersion===1?"original":"identity-only",clientRequestId,recordId:record.id};
}
