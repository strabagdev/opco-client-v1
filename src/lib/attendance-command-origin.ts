/** Read provenance only: never a durable local ACK or a remote binding for an outbox item. */
export type AttendanceCreationCommand = {
  version: 1; clientRequestId: string; recordId: string; subjectRecordId: string;
  contractId: string; appViewId: string; targetEntityTypeId: string; date: string;
};
export function attendanceCreationMatchesPending(proof: unknown, pending: {
  clientRequestId?: string; subjectRecordId: string; date?: string;
}, scope: {contractId: string; appViewId: string; targetEntityTypeId: string; date?: string}, remoteId: string): boolean {
  if (!proof || typeof proof !== "object") return false;
  const p = proof as Partial<AttendanceCreationCommand>;
  return p.version === 1 && typeof p.clientRequestId === "string" && p.clientRequestId.length > 0 &&
    p.clientRequestId === pending.clientRequestId && p.recordId === remoteId &&
    p.subjectRecordId === pending.subjectRecordId && p.contractId === scope.contractId &&
    p.appViewId === scope.appViewId && p.targetEntityTypeId === scope.targetEntityTypeId &&
    typeof scope.date === "string" && p.date === scope.date && p.date === pending.date;
}
