import type { OfflineRecordPayload, PendingOperation, RecordCreateCommand } from "./offline-records";
import { revisionCanonical } from "./revision-receipts";

export class RecordCreateCommandError extends Error {
  readonly code: string;

  constructor(code = "CREATE_COMMAND_INVALID") {
    super("No se puede verificar el contenido del envío original. El pendiente se conserva para revisión.");
    this.name = "RecordCreateCommandError";
    this.code = code;
  }
}

/** The current intent may be B/C while the exact dispatched command is still A. */
export function recordCreateCommand(operation: PendingOperation): RecordCreateCommand {
  const payload = operation.payload as OfflineRecordPayload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new RecordCreateCommandError();
  const candidate = Object.hasOwn(payload, "sentCreateCommand")
    ? payload.sentCreateCommand
    : { clientRequestId: operation.clientRequestId, intentId: payload.intentId || operation.clientRequestId, values: payload.values };
  if (operation.operation !== "CREATE" || !candidate ||
      typeof candidate.clientRequestId !== "string" || !candidate.clientRequestId ||
      candidate.clientRequestId !== operation.clientRequestId ||
      typeof candidate.intentId !== "string" || !candidate.intentId ||
      !candidate.values || typeof candidate.values !== "object" || Array.isArray(candidate.values)) {
    throw new RecordCreateCommandError();
  }
  return candidate;
}

export function operationForCreateCommand(operation: PendingOperation): PendingOperation {
  const command = recordCreateCommand(operation);
  if (!Object.hasOwn(operation.payload, "sentCreateCommand")) return operation;
  return { ...operation, payload: { ...operation.payload, intentId: command.intentId, values: command.values } };
}

export function sameRecordOperation(left: PendingOperation, right: PendingOperation) {
  return left.id === right.id && left.operation === right.operation &&
    left.ownerKey === right.ownerKey && left.contractId === right.contractId &&
    left.entityTypeId === right.entityTypeId && left.localRecordId === right.localRecordId &&
    left.clientRequestId === right.clientRequestId;
}

export function sameCreateCommand(left: PendingOperation, right: PendingOperation) {
  try { return revisionCanonical(recordCreateCommand(left)) === revisionCanonical(recordCreateCommand(right)); }
  catch { return false; }
}

/** These specific Core input errors are emitted before a write or after rollback.
 * Auth, record-readback and idempotency errors do not prove rejection of a CREATE. */
export function isRejectedCreateInput(operation: PendingOperation) {
  const payload = operation.payload as OfflineRecordPayload;
  return operation.operation === "CREATE" && (
    payload.lastErrorHttpStatus === 400 &&
      ["INVALID_FIELD_VALUE", "INVALID_RELATION", "UNKNOWN_FIELD", "INACTIVE_FIELD", "UNIQUE_CONSTRAINT"].includes(operation.lastErrorCode ?? "") ||
    payload.lastErrorHttpStatus === 409 && operation.lastErrorCode === "UNIQUE_FIELD_CONFLICT"
  );
}
