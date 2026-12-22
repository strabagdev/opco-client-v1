import type { RecordCreateAcknowledgement } from "../lib/record-create-evidence";
import { CachedEntityRecord, PendingOperation, PreparedRecordUpdate, RecordLocalIdentityConflictError } from "../lib/offline-records";
import { isLocalDatabaseUnavailableError } from "../lib/local-db-recovery";
import { isRejectedCreateInput, operationForCreateCommand, RecordCreateCommandError } from "../lib/record-create-command";
import { EntityRecordResponse, EntityRecord, EntityRecordValue, OpcoApi, OpcoApiError, OpcoAuthSessionChangedError, OpcoNetworkError } from "../lib/opco-api";
import { classifySyncTelemetryError, SyncErrorCode, SyncErrorPhase, SyncPhase, SyncTelemetryStore } from "../lib/sync-telemetry";

export type RecordsSyncStore = {
  completePendingOperation(operation: PendingOperation, record: EntityRecord, acknowledgement?: RecordCreateAcknowledgement): Promise<void>;
  failPendingOperation(operation: PendingOperation, code: string, message: string, details?: unknown, httpStatus?: number | null): Promise<void>;
  listPendingOperations(ownerKey: string): Promise<PendingOperation[]>;
  markPendingOperationConflict(operation: PendingOperation, remoteRecord: EntityRecord, code: string, message: string, replacementRejected?: boolean): Promise<void>;
  markPendingOperationSyncing(operationId: string, expected?: PendingOperation): Promise<void | boolean>;
  preparePendingUpdateCommand(operation: PendingOperation): Promise<PreparedRecordUpdate>;
  readRecordRemoteUpdatedAt(operation: PendingOperation): Promise<string | null>;
  retryPendingOperation(operation: PendingOperation, code: string, message: string): Promise<void>;
} & Partial<Pick<SyncTelemetryStore, "markSyncError" | "markSyncPhase" | "markSyncPhaseCompleted">>;

export type RecordsSyncResult = {
  completed: number;
  conflicts: number;
  failed: number;
  retriable: number;
};

let syncPromise: Promise<RecordsSyncResult> | null = null;
let syncScope: { ownerKey: string; token: string; generation: number | undefined; store: RecordsSyncStore } | null = null;

export function syncPendingRecordsOnce(params: {
  api: Pick<OpcoApi, "createEntityRecord" | "getEntityRecord" | "updateEntityRecord"> & Partial<Pick<OpcoApi, "getAuthSessionGeneration" | "getSyncCapabilities">>;
  ownerKey: string;
  store: RecordsSyncStore;
  token: string;
}): Promise<RecordsSyncResult> {
  const generation = params.api.getAuthSessionGeneration?.();
  if (syncPromise && syncScope && (syncScope.ownerKey !== params.ownerKey || syncScope.token !== params.token || syncScope.store !== params.store || syncScope.generation !== generation)) {
    // Keep one existing engine. A later session waits, then runs its own scope;
    // it must not consume another login's result as its own acknowledgement.
    return syncPromise.catch(() => undefined).then(() => {
      if (params.api.getAuthSessionGeneration?.() !== generation) return { completed: 0, conflicts: 0, failed: 0, retriable: 0 };
      return syncPendingRecordsOnce(params);
    });
  }
  if (!syncPromise) {
    syncScope = { ownerKey: params.ownerKey, token: params.token, generation, store: params.store };
    syncPromise = runSync(params, generation).finally(() => {
      syncPromise = null;
      syncScope = null;
    });
  }

  return syncPromise;
}

async function runSync({
  api,
  ownerKey,
  store,
  token,
}: {
  api: Pick<OpcoApi, "createEntityRecord" | "getEntityRecord" | "updateEntityRecord"> & Partial<Pick<OpcoApi, "getAuthSessionGeneration" | "getSyncCapabilities">>;
  ownerKey: string;
  store: RecordsSyncStore;
  token: string;
}, generation: number | undefined): Promise<RecordsSyncResult> {
  const operations = await store.listPendingOperations(ownerKey);
  const scopes = uniqueOperationScopes(operations);
  const scopesWithErrors = new Set<string>();
  const result = {
    completed: 0,
    conflicts: 0,
    failed: 0,
    retriable: 0,
  };

  await Promise.all(
    scopes.map((scope) =>
      safeMarkSyncPhase(store, {
        attemptedAt: new Date().toISOString(),
        contractId: scope.contractId,
        entityTypeId: scope.entityTypeId,
        ownerKey,
        phase: "pushing",
      }),
    ),
  );

  const negotiated = new Set<string>();
  for (const operation of operations) {
    if (api.getAuthSessionGeneration?.() !== generation) {
      for (const scope of scopes) scopesWithErrors.add(operationScopeKey(scope));
      break;
    }
    let attemptedOperation = operation;
    try {
      const negotiationKey=operation.contractId+":"+operation.entityTypeId;
      if(api.getSyncCapabilities && !negotiated.has(negotiationKey)){
        await api.getSyncCapabilities(token,operation.contractId,operation.entityTypeId);
        negotiated.add(negotiationKey);
      }
      if (operation.operation === "CREATE") {
        const payload = operation.payload;
        // Reading a legacy command for explicit quantity review remains supported.
        // Dispatch cannot infer the original body of an uncertain previous attempt.
        if (payload && typeof payload === "object" && !Object.hasOwn(payload, "sentCreateCommand") &&
            operation.attempts > 0 && !isRejectedCreateInput(operation)) {
          throw new RecordCreateCommandError("CREATE_COMMAND_UNAVAILABLE");
        }
        attemptedOperation = operationForCreateCommand(operation);
      }
      if (await store.markPendingOperationSyncing(operation.id,operation) === false) continue;

      const response =
        operation.operation === "CREATE"
          ? await api.createEntityRecord(token, operation.contractId, operation.entityTypeId, {
              clientRequestId: attemptedOperation.clientRequestId,
              values: (attemptedOperation.payload as { values: Record<string, EntityRecordValue> }).values,
            })
          : await prepareAndSyncUpdate({
              api,
              operation,
              prepared: await store.preparePendingUpdateCommand(operation),
              setAttemptedOperation: (preparedOperation) => {
                attemptedOperation = preparedOperation;
              },
              token,
            });

      if(response.createAcknowledgement)await store.completePendingOperation(attemptedOperation,response.record,response.createAcknowledgement);
      else await store.completePendingOperation(attemptedOperation,response.record);
      result.completed += 1;
    } catch (error) {
      if (error instanceof RecordConflictDetected) {
        await store.markPendingOperationConflict(attemptedOperation, error.remoteRecord, error.code, error.message,error.replacementRejected);
        scopesWithErrors.add(operationScopeKey(operation));
        await safeMarkSyncError(store, {
          code: "CONFLICT",
          contractId: operation.contractId,
          entityTypeId: operation.entityTypeId,
          ownerKey: operation.ownerKey,
          phase: "pushing",
        });
        result.conflicts += 1;
        continue;
      }

      const classification = classifySyncError(error);
      scopesWithErrors.add(operationScopeKey(operation));
      await safeMarkSyncError(store, {
        code: classifySyncTelemetryError(error),
        contractId: operation.contractId,
        entityTypeId: operation.entityTypeId,
        ownerKey: operation.ownerKey,
        phase: "pushing",
      });

      if (classification.action === "retry") {
        await store.retryPendingOperation(attemptedOperation, classification.code, classification.message);
        result.retriable += 1;
        if (error instanceof OpcoApiError && (error.retryAfterMs ?? 0) > 0) break;
        if (error instanceof OpcoAuthSessionChangedError) {
          for (const scope of scopes) scopesWithErrors.add(operationScopeKey(scope));
          break;
        }
        continue;
      }

      await store.failPendingOperation(
        attemptedOperation,
        classification.code,
        classification.message,
        error instanceof OpcoApiError ? error.details : undefined,
        error instanceof OpcoApiError ? error.status : null,
      );
      result.failed += 1;
    }
  }

  await Promise.all(
    scopes.filter((scope) => !scopesWithErrors.has(operationScopeKey(scope))).map((scope) =>
      safeMarkSyncPhaseCompleted(store, {
        contractId: scope.contractId,
        entityTypeId: scope.entityTypeId,
        ownerKey,
        phase: "pushing",
      }),
    ),
  );

  return result;
}

async function safeMarkSyncPhase(
  store: RecordsSyncStore,
  input: { attemptedAt?: string; contractId: string; entityTypeId: string; ownerKey: string; phase: SyncPhase },
) {
  try {
    await store.markSyncPhase?.(input);
  } catch {
    // Telemetry writes must not create retry loops or drop pending work.
  }
}

async function safeMarkSyncPhaseCompleted(
  store: RecordsSyncStore,
  input: { completedAt?: string; contractId: string; entityTypeId: string; ownerKey: string; phase: SyncErrorPhase },
) {
  try {
    await store.markSyncPhaseCompleted?.(input);
  } catch {
    // A failed telemetry write cannot turn a sync cycle into a false success.
  }
}

async function safeMarkSyncError(
  store: RecordsSyncStore,
  input: { code: SyncErrorCode; contractId: string; entityTypeId: string; ownerKey: string; phase: SyncErrorPhase },
) {
  try {
    await store.markSyncError?.(input);
  } catch {
    // If SQLite itself is unavailable, the storage recovery state owns the visible error.
  }
}

function uniqueOperationScopes(operations: PendingOperation[]) {
  const scopes = new Map<string, { contractId: string; entityTypeId: string }>();

  for (const operation of operations) {
    scopes.set(operationScopeKey(operation), {
      contractId: operation.contractId,
      entityTypeId: operation.entityTypeId,
    });
  }

  return [...scopes.values()];
}

function operationScopeKey(scope: Pick<PendingOperation, "contractId" | "entityTypeId">) {
  return `${scope.contractId}:${scope.entityTypeId}`;
}

async function prepareAndSyncUpdate({
  api,
  operation,
  prepared,
  setAttemptedOperation,
  token,
}: {
  api: Pick<OpcoApi, "getEntityRecord" | "updateEntityRecord">;
  operation: PendingOperation;
  prepared: PreparedRecordUpdate;
  setAttemptedOperation(operation: PendingOperation): void;
  token: string;
}): Promise<EntityRecordResponse> {
  if (!operation.serverRecordId) {
    throw new OpcoApiError("No se puede sincronizar UPDATE sin server_id.", "MISSING_SERVER_RECORD_ID", 400);
  }

  setAttemptedOperation(prepared.operation);

  if (!prepared.command) {
    const remote = await api.getEntityRecord(
      token,
      operation.contractId,
      operation.entityTypeId,
      operation.serverRecordId,
    );
    throw new RecordConflictDetected(remote.record);
  }

  if (!prepared.recovering) {
    const remote = await api.getEntityRecord(
      token,
      operation.contractId,
      operation.entityTypeId,
      operation.serverRecordId,
    );

    if (remote.record.updatedAt !== prepared.command.expectedUpdatedAt) {
      throw new RecordConflictDetected(remote.record);
    }
  }

  try {
    return await api.updateEntityRecord(token, operation.contractId, operation.entityTypeId, operation.serverRecordId, {
      clientRequestId: prepared.command.clientRequestId,
      expectedUpdatedAt: prepared.command.expectedUpdatedAt,
      values: prepared.command.values,
    });
  } catch (error) {
    const remoteRecord = readRemoteVersionConflictRecord(error);
    if (remoteRecord) throw new RecordConflictDetected(remoteRecord,
      error instanceof OpcoApiError && isPlainObject(error.details) && error.status===409 && error.details.reason==='FIELD_REPLACEMENT_CONFLICT');
    throw error;
  }
}

function readRemoteVersionConflictRecord(error: unknown): EntityRecord | null {
  if (!(error instanceof OpcoApiError) || error.code !== "REMOTE_VERSION_CHANGED") return null;
  if (!isPlainObject(error.details) || !isPlainObject(error.details.record)) return null;
  const record = error.details.record;
  if (
    typeof record.id !== "string" ||
    typeof record.displayName !== "string" ||
    typeof record.updatedAt !== "string" ||
    !isPlainObject(record.values)
  ) {
    return null;
  }

  return record as EntityRecord;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getRecordSyncLabel(record: Pick<CachedEntityRecord, "syncStatus">) {
  if (record.syncStatus === "pending_create" || record.syncStatus === "pending_update") {
    return "Pendiente";
  }

  if (record.syncStatus === "syncing") {
    return "Sincronizando";
  }

  if (record.syncStatus === "failed") {
    return "Error";
  }

  if (record.syncStatus === "conflict") {
    return "Conflicto";
  }

  return null;
}

export class RecordConflictDetected extends Error {
  code = "REMOTE_VERSION_CHANGED";

  constructor(public readonly remoteRecord: EntityRecord, public readonly replacementRejected = false) {
    super("Este registro cambio en Opco mientras tenias modificaciones locales pendientes.");
    this.name = "RecordConflictDetected";
    if(replacementRejected)this.code="FIELD_REPLACEMENT_CONFLICT";
  }
}

function classifySyncError(error: unknown): { action: "failed" | "retry"; code: string; message: string } {
  if (error instanceof RecordLocalIdentityConflictError) return { action: "failed", code: error.code, message: error.message };
  if (error instanceof RecordCreateCommandError) return { action: "failed", code: error.code, message: error.message };
  if (error instanceof OpcoAuthSessionChangedError) return { action: "retry", code: error.code, message: error.message };
  if (isLocalDatabaseUnavailableError(error)) {
    return { action: "retry", code: "SQLITE_UNAVAILABLE", message: "No fue posible acceder a SQLite local." };
  }

  if (error instanceof OpcoNetworkError) {
    return { action: "retry", code: "NETWORK", message: error.message };
  }

  if (error instanceof OpcoApiError) {
    if (error.status >= 500 || error.status === 429) {
      return { action: "retry", code: error.code || "SERVER", message: error.message };
    }

    if (error.code === "TOKEN_EXPIRED") {
      return { action: "retry", code: error.code, message: error.message };
    }

    return { action: "failed", code: error.code, message: error.message };
  }

  return { action: "retry", code: "NETWORK", message: "No fue posible conectar con Opco." };
}
