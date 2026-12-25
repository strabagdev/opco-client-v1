import {isOperationalFact} from "../lib/operation-integrity";
import {assertOperationalCommand, operationalCalendarKey, OperationalCalendarError} from "../lib/operational-calendar";
import type { AppViewDefinitionCache } from "../lib/app-view-definitions-cache";
import { loadAppViewsWithCache, type AppNavigationCache } from "../lib/app-navigation-cache";
import {attendanceRepetitionMetadata,attendanceRepetitionPolicy} from "../lib/attendance-repetition";
import {workflowWriteMetadata,WorkflowWriteReviewError} from "../lib/workflow-write-contract";
import { StateUpdateScheduleReviewError, stateUpdateScheduleMetadata } from "../lib/state-update-schedule";
import { compositeIdentityKey } from "../lib/state-update-identity";
import { isLocalDatabaseUnavailableError } from "../lib/local-db-recovery";
import { PendingOperation } from "../lib/offline-records";
import { type AttendanceWorkflowConfig, OpcoApi, OpcoApiError, OpcoAuthSessionChangedError, OpcoNetworkError, StateUpdateBatchResult } from "../lib/opco-api";
import {
  OfflineStateUpdatePayload,
  INDEPENDENT_STATE_UPDATE_OPERATION,
  isStateUpdateOperation,
  stateUpdateRequestDiagnosticsFromNetwork,
  stateUpdateRemoteItemMatchesPayload,
  workflowTelemetryScopeId,
} from "../lib/state-update-offline";
import { classifySyncTelemetryError, SyncTelemetryStore } from "../lib/sync-telemetry";

export type StateUpdateSyncStore = {
  completeIndependentResolution?:import("../lib/state-update-offline").StateUpdateOfflineStore["completeIndependentResolution"];
  completeStateUpdateOperation(operation: PendingOperation, result: Extract<StateUpdateBatchResult, { result: "CREATED" | "UNCHANGED" | "UPDATED" }>): Promise<void>;
  failStateUpdateOperation(operation: PendingOperation, code: string, message: string, details?: unknown, httpStatus?: number | null): Promise<void>;
  listPendingStateUpdateOperations(ownerKey: string): Promise<PendingOperation[]>;
  markStateUpdateOperationConflict(operation: PendingOperation, result: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>): Promise<void>;
  markStateUpdateOperationSyncing(operationId: string, expectedRequestId?: string): Promise<boolean | void>;
  retryStateUpdateOperation(operation: PendingOperation, code: string, message: string): Promise<void>;
} & Partial<Pick<AppViewDefinitionCache,"getAppViewDefinition">> & Partial<Pick<AppNavigationCache, "getAppViews" | "upsertAppViews">> & Partial<Pick<SyncTelemetryStore, "markSyncError" | "markSyncPhase" | "markSyncPhaseCompleted">>;

export type StateUpdateSyncResult = {
  completed: number;
  conflicts: number;
  failed: number;
  lastRequestDiagnostics: ReturnType<typeof stateUpdateRequestDiagnosticsFromNetwork>;
  operationsAttempted: number;
  operationsSelected: number;
  reconciledAfterTimeout: boolean;
  retriable: number;
  timeoutOccurred: boolean;
};

let syncPromise: Promise<StateUpdateSyncResult> | null = null;
let syncScope: { ownerKey: string; token: string; generation: number | undefined; store: StateUpdateSyncStore } | null = null;

export function syncPendingStateUpdatesOnce(params: {
  api: Pick<OpcoApi, "saveStateUpdateWorkflow"> & Partial<Pick<OpcoApi, "getStateUpdateWorkflow" | "getAuthSessionGeneration" | "getAppViews" | "getSyncCapabilities" | "resolveIndependentOperation">>;
  ownerKey: string;
  store: StateUpdateSyncStore;
  syncRunId?: string | null;
  token: string;
}): Promise<StateUpdateSyncResult> {
  const generation = params.api.getAuthSessionGeneration?.();
  if (syncPromise && syncScope && (syncScope.ownerKey !== params.ownerKey || syncScope.token !== params.token || syncScope.store !== params.store || syncScope.generation !== generation)) {
    // Keep one existing engine. A later session waits, then runs its own scope;
    // it must not consume another login's result as its own acknowledgement.
    return syncPromise.catch(() => undefined).then(() => {
      if (params.api.getAuthSessionGeneration?.() !== generation) return { completed: 0, conflicts: 0, failed: 0, lastRequestDiagnostics: null, operationsAttempted: 0, operationsSelected: 0, reconciledAfterTimeout: false, retriable: 0, timeoutOccurred: false };
      return syncPendingStateUpdatesOnce(params);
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
  syncRunId = null,
  token,
}: {
  api: Pick<OpcoApi, "saveStateUpdateWorkflow"> & Partial<Pick<OpcoApi, "getStateUpdateWorkflow" | "getAuthSessionGeneration" | "getAppViews" | "getSyncCapabilities" | "resolveIndependentOperation">>;
  ownerKey: string;
  store: StateUpdateSyncStore;
  syncRunId?: string | null;
  token: string;
}, generation: number | undefined) {
  const operations = await store.listPendingStateUpdateOperations(ownerKey);
  const scopes = uniqueStateUpdateScopes(operations);
  const scopesWithErrors = new Set<string>();
  const result: StateUpdateSyncResult = {
    completed: 0,
    conflicts: 0,
    failed: 0,
    lastRequestDiagnostics: null,
    operationsAttempted: 0,
    operationsSelected: operations.filter((operation) => isStateUpdateOperation(operation.operation)).length,
    reconciledAfterTimeout: false,
    retriable: 0,
    timeoutOccurred: false,
  };

  await Promise.all(scopes.map((scope) =>
    store.markSyncPhase?.({
      attemptedAt: new Date().toISOString(),
      contractId: scope.contractId,
      entityTypeId: workflowTelemetryScopeId(scope.appViewId),
      ownerKey,
      phase: "pushing",
    }).catch(() => undefined),
  ));

  // A retained command must not be reinterpreted by a Core that only understands one-per-day.
  // Share this authenticated compatibility read inside this run, never across owners or reconnects.
  const repetitionChecks=new Map<string,Promise<void>>();
  const definitionRecoveries = new Map<string, Promise<AttendanceWorkflowConfig>>();
  const negotiated = new Map<string,boolean>();
  for (const operation of operations) {
    if (api.getAuthSessionGeneration?.() !== generation) {
      for (const scope of scopes) scopesWithErrors.add(stateUpdateScopeKey(scope, scope.contractId));
      break;
    }
    const payload = operation.payload as OfflineStateUpdatePayload;

    try {
      if (!isStateUpdateOperation(operation.operation)) {
        continue;
      }

      const negotiationKey=operation.contractId+":"+operation.entityTypeId;
      if (await store.markStateUpdateOperationSyncing(operation.id, operation.clientRequestId) === false) continue;
      result.operationsAttempted += 1;

      let prepared: Awaited<ReturnType<NonNullable<StateUpdateSyncStore["getAppViewDefinition"]>>> | undefined;
      try { prepared = await store.getAppViewDefinition?.(ownerKey,operation.contractId,payload.appViewId); }
      catch (error) { if (!payload.operationalDay) throw error; }
      if (api.getAuthSessionGeneration?.() !== generation) throw new OpcoAuthSessionChangedError();
      const view = prepared?.definition.appView;
      let cachedConfig=view?.type==="WORKFLOW" ? view.config as AttendanceWorkflowConfig & {workflow?:string} : null;
      if (payload.operationalDay && (!prepared ||
          prepared.ownerKey !== ownerKey || prepared.contractId !== operation.contractId || prepared.appViewId !== payload.appViewId ||
          !["attendance", "state-update"].includes(prepared.definition.kind) || view?.id !== payload.appViewId ||
          !cachedConfig || cachedConfig.targetEntityTypeId !== operation.entityTypeId ||
          !matchesOperationalDefinition(cachedConfig, payload))) {
        const key = JSON.stringify([operation.contractId, payload.appViewId, operation.entityTypeId]);
        let recovering = definitionRecoveries.get(key);
        if (!recovering) {
          recovering = recoverOperationalDefinition({ api, store, ownerKey, token, operation, payload, generation });
          definitionRecoveries.set(key, recovering);
        }
        cachedConfig = await recovering;
      }
      if(cachedConfig && (cachedConfig.workflowKey??cachedConfig.workflow)==="attendance" && attendanceRepetitionPolicy(cachedConfig)!==(payload.repetitionPolicy??"ONE_PER_DAY")) {
        throw new OpcoApiError("La política preparada cambió desde esta captura. Revisa la intención conservada; no se reinterpretó.","ATTENDANCE_POLICY_CHANGED",409);
      }
      if(cachedConfig?.operationalCalendar || payload.operationalDay)assertOperationalCommand(cachedConfig?.operationalCalendar,payload);
      if (cachedConfig?.captureTime && (!payload.captureTime || payload.captureTime.fieldId!==cachedConfig.captureTime.fieldId || payload.captureTime.timeZone!==cachedConfig.captureTime.timeZone)) throw new OpcoApiError("El pendiente anterior requiere revisión de captura; no se inventó una hora ni se modificó la intención.","CAPTURE_TIME_REVIEW_REQUIRED",409);
      if(payload.repetitionPolicy&&payload.repetitionPolicy!=="ONE_PER_DAY"){
        const key=JSON.stringify([operation.contractId,payload.appViewId,payload.date,payload.repetitionPolicy]);
        let compatible=repetitionChecks.get(key);
        if(!compatible){
          compatible=(async()=>{
            if(!api.getStateUpdateWorkflow)throw new OpcoApiError("No se pudo acreditar la política de este servidor. La intención se conserva.","ATTENDANCE_POLICY_UNVERIFIED",409);
            const read=await api.getStateUpdateWorkflow(token,operation.contractId,payload.appViewId,{date:payload.date,subjectRecordId:payload.subjectRecordId,pageSize:1},{diagnosticSyncRunId:syncRunId});
            if(read.appView.id!==payload.appViewId||read.date!==payload.date||read.repetitionPolicy!==payload.repetitionPolicy||read.historyMode!=="append"||read.uniqueness!=="subject-date")throw new OpcoApiError("El servidor o la definición no acreditan esta política. Revisa la intención conservada.","ATTENDANCE_POLICY_UNVERIFIED",409);
          })();repetitionChecks.set(key,compatible);
        }
        await compatible;
      }
      if (api.getAuthSessionGeneration?.() !== generation) throw new OpcoAuthSessionChangedError();
      if(payload.independentOperation||operation.operation===INDEPENDENT_STATE_UPDATE_OPERATION||isOperationalFact(cachedConfig)){
      if(api.getSyncCapabilities && !negotiated.has(negotiationKey)){
        const available=await api.getSyncCapabilities(token,operation.contractId,operation.entityTypeId);
        negotiated.set(negotiationKey,"independentOperations"in available&&available.independentOperations===true);
      }

        if(negotiated.get(negotiationKey)!==true)throw new OpcoApiError("El servidor no admite todavía estas garantías. Tu intención se conserva sin reenviarla por un protocolo anterior.","OPERATION_PROTOCOL_UNAVAILABLE",409);
        if(!payload.independentOperation)throw new OpcoApiError("La intención anterior no acredita su procedencia. Se conserva para revisión explícita.","OPERATION_LEGACY_PROVENANCE_REQUIRED",409);
        if(payload.independentResolution){
          if(!api.resolveIndependentOperation||!store.completeIndependentResolution)throw new OpcoApiError("La resolución requiere un protocolo compatible. Tu decisión se conserva.","OPERATION_PROTOCOL_UNAVAILABLE",409);
          const receipt=await api.resolveIndependentOperation(token,operation.contractId,payload.appViewId,payload.independentResolution);
          await store.completeIndependentResolution(operation,receipt);result.completed+=1;continue;
        }
      }
      const response = await api.saveStateUpdateWorkflow(token, operation.contractId, payload.appViewId, {
        ...(payload.independentOperation?{independentOperation:payload.independentOperation}:{}),
        ...attendanceRepetitionMetadata(payload),
        ...workflowWriteMetadata(payload),
        ...stateUpdateScheduleMetadata(payload),
        identity: payload.identity,
        clientRequestId: operation.clientRequestId,
        date: payload.date,
        expectedUpdatedAt: payload.expectedUpdatedAt ?? undefined,
        extraValues: payload.extraValues,
        overwrite: payload.overwrite,
        stateValues: payload.stateValues.map((value) => ({
          fieldId: value.fieldId,
          label: value.label,
          optionId: value.optionId,
          value: value.value,
        })),
        subjectRecordId: payload.subjectRecordId,
      }, {
        diagnosticSyncRunId: syncRunId,
      });
      if (payload.identity && (response.appView.id !== payload.appViewId || compositeIdentityKey(response.identity) !== compositeIdentityKey(payload.identity))) throw new OpcoApiError("La respuesta no corresponde a la identidad enviada.", "STATE_UPDATE_IDENTITY_MISMATCH", 409);
      const operationResult = response.results[0];

      if (!operationResult) {
        throw new OpcoApiError("Opco no devolvio resultado para cambio de estado.", "STATE_UPDATE_EMPTY_RESULT", 500);
      }

      if (operationResult.result === "CONFLICT") {
        await store.markStateUpdateOperationConflict(operation, operationResult);
        scopesWithErrors.add(stateUpdateScopeKey(payload, operation.contractId));
        await markStateUpdateSyncError(store, ownerKey, operation.contractId, payload.appViewId, "CONFLICT");
        result.conflicts += 1;
        continue;
      }

      if (operationResult.result === "ERROR") {
        await store.failStateUpdateOperation(operation, operationResult.code, operationResult.message);
        scopesWithErrors.add(stateUpdateScopeKey(payload, operation.contractId));
        await markStateUpdateSyncError(store, ownerKey, operation.contractId, payload.appViewId, "VALIDATION");
        result.failed += 1;
        continue;
      }

      await store.completeStateUpdateOperation(operation, operationResult);
      result.completed += 1;
    } catch (error) {
      if(payload.independentResolution&&error instanceof OpcoApiError&&error.code==="OPERATION_RESOLUTION_ALREADY_RECORDED"){
        const accepted=(error.details as {resolution?:import("../lib/operation-integrity").IndependentResolutionReceipt}|undefined)?.resolution;
        if(accepted?.intentRequestId===operation.clientRequestId&&accepted.action===payload.independentResolution.action&&accepted.appView.id===payload.appViewId&&accepted.originalRecordId===payload.independentResolution.expectedRecordId&&store.completeIndependentResolution){
          try{await store.completeIndependentResolution(operation,accepted);result.completed+=1;}
          catch{await store.failStateUpdateOperation(operation,"OPERATION_RESOLUTION_UNVERIFIED","La resolución anterior no acredita tu intención. Se conserva para revisión.");result.failed+=1;}
          continue;
        }
      }
      if(payload.independentResolution&&error instanceof OpcoApiError&&["OPERATION_BASE_CHANGED","OPERATION_RESOLUTION_ALREADY_RECORDED"].includes(error.code)){
        const conflict=(error.details as {independentConflict?:Extract<StateUpdateBatchResult,{result:"CONFLICT"}>}|undefined)?.independentConflict;
        if(conflict?.result==="CONFLICT"&&conflict.subjectRecordId===payload.subjectRecordId&&conflict.operationReceipt?.clientRequestId===operation.clientRequestId&&conflict.operationReceipt.policyKey===payload.independentOperation?.policyKey&&conflict.operationReceipt.outcome==="CONFLICT"&&conflict.existing.recordId===payload.independentResolution.expectedRecordId){
          await store.markStateUpdateOperationConflict(operation,conflict);result.conflicts+=1;scopesWithErrors.add(stateUpdateScopeKey(payload,operation.contractId));continue;
        }
      }
      const classification = classifyStateUpdateSyncError(error);
      const requestDiagnostics = error instanceof OpcoNetworkError
        ? stateUpdateRequestDiagnosticsFromNetwork(error.diagnostics)
        : null;

      if (requestDiagnostics) {
        result.lastRequestDiagnostics = requestDiagnostics;
        result.timeoutOccurred = requestDiagnostics.abortControllerTriggered === true;
      }

      if (shouldAttemptRemoteStateUpdateReconcile(error, classification, payload)) {
        const reconciled = await completeOperationIfRemoteStateMatches({
          api,
          operation,
          payload,
          store,
          syncRunId,
          token,
        });

        if (reconciled) {
          result.completed += 1;
          result.reconciledAfterTimeout = true;
          continue;
        }
      }

      scopesWithErrors.add(stateUpdateScopeKey(payload, operation.contractId));
      await markStateUpdateSyncError(
        store,
        ownerKey,
        operation.contractId,
        payload.appViewId,
        classifySyncTelemetryError(error),
      );

      if (classification.action === "retry") {
        await store.retryStateUpdateOperation(operation, classification.code, classification.message);
        result.retriable += 1;
        if (error instanceof OpcoApiError && (error.retryAfterMs ?? 0) > 0) break;
        if (error instanceof OpcoAuthSessionChangedError) {
          for (const scope of scopes) scopesWithErrors.add(stateUpdateScopeKey(scope, scope.contractId));
          break;
        }
        continue;
      }

      await store.failStateUpdateOperation(
        operation,
        classification.code,
        classification.message,
        error instanceof OpcoApiError ? error.details : undefined,
        error instanceof OpcoApiError ? error.status : null,
      );
      result.failed += 1;
    }
  }

  await Promise.all(scopes.filter((scope) => !scopesWithErrors.has(stateUpdateScopeKey(scope, scope.contractId))).map((scope) =>
    store.markSyncPhaseCompleted?.({
      contractId: scope.contractId,
      entityTypeId: workflowTelemetryScopeId(scope.appViewId),
      ownerKey,
      phase: "pushing",
    }).catch(() => undefined),
  ));

  return result;
}

async function recoverOperationalDefinition({ api, store, ownerKey, token, operation, payload, generation }: {
  api: Pick<OpcoApi, "saveStateUpdateWorkflow"> & Partial<Pick<OpcoApi, "getAppViews" | "getAuthSessionGeneration">>;
  store: StateUpdateSyncStore;
  ownerKey: string;
  token: string;
  operation: PendingOperation;
  payload: OfflineStateUpdatePayload;
  generation: number | undefined;
}): Promise<AttendanceWorkflowConfig> {
  const isCurrent = () => api.getAuthSessionGeneration?.() === generation;
  const assertCurrent = () => { if (!isCurrent()) throw new OpcoAuthSessionChangedError(); };
  const unavailable = () => new OpcoApiError(
    "No se pudo comprobar la definición vigente. La intención original se conserva para reintentar con conexión.",
    "STATE_UPDATE_DEFINITION_UNAVAILABLE", 503,
  );
  try {
    assertCurrent();
    if (!api.getAppViews || !store.getAppViews || !store.upsertAppViews) throw unavailable();
    // Reuse authenticated assigned-view loading and its existing in-flight/cache
    // machinery. Offline fallback is useful for consultation, not write authority.
    const recovered = await loadAppViewsWithCache({
      api: api as Pick<OpcoApi, "getAppViews">,
      cache: store as Pick<AppNavigationCache, "getAppViews" | "upsertAppViews">,
      invalidationKey: `state-update-definition:${generation}`,
      ownerKey, contractId: operation.contractId, token, isCurrent,
    });
    assertCurrent();
    if (recovered.fromCache || recovered.offline) throw unavailable();
    const assigned = recovered.views.find(candidate => candidate.id === payload.appViewId);
    if (assigned?.type !== "WORKFLOW" || assigned.config.workflowKey !== "attendance" ||
        assigned.config.targetEntityTypeId !== operation.entityTypeId) throw unavailable();
    // This config attests only compatibility for this run. Ordinary preparation
    // still owns the complete persisted workflow definition and data coverage.
    return assigned.config as AttendanceWorkflowConfig;
  } catch (error) {
    assertCurrent();
    if (error instanceof OpcoAuthSessionChangedError) throw error;
    throw unavailable();
  }
}

function matchesOperationalDefinition(config: AttendanceWorkflowConfig, payload: OfflineStateUpdatePayload) {
  try {
    return Boolean(config.operationalCalendar &&
      operationalCalendarKey(config.operationalCalendar) === payload.operationalDay?.calendarKey);
  } catch { return false; }
}

async function completeOperationIfRemoteStateMatches({
  api,
  operation,
  payload,
  store,
  syncRunId,
  token,
}: {
  api: Pick<OpcoApi, "saveStateUpdateWorkflow"> & Partial<Pick<OpcoApi, "getStateUpdateWorkflow" | "getAuthSessionGeneration">>;
  operation: PendingOperation;
  payload: OfflineStateUpdatePayload;
  store: StateUpdateSyncStore;
  syncRunId: string | null;
  token: string;
}) {
  if (payload.independentOperation || !api.getStateUpdateWorkflow) {
    return false;
  }

  try {
    const response = await api.getStateUpdateWorkflow(token, operation.contractId, payload.appViewId, {
      date: payload.date,
      identity: payload.identity,
      subjectRecordId: payload.subjectRecordId,
    }, {
      diagnosticSyncRunId: syncRunId,
    });
    if (payload.identity && (compositeIdentityKey(response.identityContext) !== compositeIdentityKey(payload.identity) || response.date !== payload.date)) return false;
    const item = response.items.find((candidate) => candidate.subject.id === payload.subjectRecordId);

    if (!item?.current || !stateUpdateRemoteItemMatchesPayload(item, payload)) {
      return false;
    }

    await store.completeStateUpdateOperation(operation, {
      recordId: item.current.recordId,
      result: "UNCHANGED",
      subjectRecordId: payload.subjectRecordId,
      updatedAt: item.current.updatedAt,
      ...(item.current.captureTime?{captureTime:item.current.captureTime}:{}),
    });

    return true;
  } catch {
    return false;
  }
}

function shouldAttemptRemoteStateUpdateReconcile(
  error: unknown,
  classification: ReturnType<typeof classifyStateUpdateSyncError>,
  payload: OfflineStateUpdatePayload,
) {
  if (payload.operationalDay || payload.writeCommand || payload.historyMode === "append" || payload.uniqueness === "none") {
    return false;
  }

  return (classification.action === "retry" && error instanceof OpcoNetworkError) ||
    (error instanceof OpcoApiError && error.code === "IDEMPOTENCY_RESULT_UNAVAILABLE");
}

function classifyStateUpdateSyncError(error: unknown): { action: "fail" | "retry"; code: string; message: string } {
  if (error instanceof OpcoApiError && error.code === "OPERATION_PROTOCOL_UNAVAILABLE") return {action:"retry",code:error.code,message:error.message};
  if (error instanceof OpcoAuthSessionChangedError) return { action: "retry", code: error.code, message: error.message };
  if(error instanceof OperationalCalendarError) return {action:"fail",code:error.code,message:error.message};
  if(error instanceof WorkflowWriteReviewError) return {action:"fail",code:error.code,message:error.message};
  if (error instanceof StateUpdateScheduleReviewError) {
    return { action: "fail", code: error.code, message: error.message };
  }
  if (error instanceof OpcoApiError && error.code === "IDEMPOTENCY_KEY_REUSED") {
    return {
      action: "fail",
      code: error.code,
      message: "La clave de idempotencia ya fue usada con otra intencion. Requiere revision manual.",
    };
  }

  if (error instanceof OpcoApiError && error.code === "IDEMPOTENCY_RESULT_UNAVAILABLE") {
    return {
      action: "fail",
      code: error.code,
      message: "Opco no pudo reponer el resultado guardado. Requiere recuperacion manual.",
    };
  }

  if (error instanceof OpcoNetworkError || isLocalDatabaseUnavailableError(error)) {
    return {
      action: "retry",
      code: error instanceof Error ? error.name : "NETWORK",
      message: "Se reintentara cuando vuelva la conexion.",
    };
  }

  if (error instanceof OpcoApiError && (error.status >= 500 || error.status === 429)) {
    return {
      action: "retry",
      code: error.code,
      message: error.message,
    };
  }

  return {
    action: "fail",
    code: error instanceof OpcoApiError ? error.code : "STATE_UPDATE_SYNC_ERROR",
    message: error instanceof Error ? error.message : "No fue posible sincronizar el cambio de estado.",
  };
}

async function markStateUpdateSyncError(
  store: StateUpdateSyncStore,
  ownerKey: string,
  contractId: string,
  appViewId: string,
  code: Parameters<NonNullable<SyncTelemetryStore["markSyncError"]>>[0]["code"],
) {
  try {
    await store.markSyncError?.({
      code,
      contractId,
      entityTypeId: workflowTelemetryScopeId(appViewId),
      ownerKey,
      phase: "pushing",
    });
  } catch {
    // Telemetry never owns the operation lifecycle.
  }
}

function uniqueStateUpdateScopes(operations: PendingOperation[]) {
  const scopes = new Map<string, { appViewId: string; contractId: string }>();

  for (const operation of operations) {
    const payload = operation.payload as OfflineStateUpdatePayload;

    scopes.set(stateUpdateScopeKey(payload, operation.contractId), {
      appViewId: payload.appViewId,
      contractId: operation.contractId,
    });
  }

  return [...scopes.values()];
}

function stateUpdateScopeKey(scope: { appViewId: string }, contractId: string) {
  return `${contractId}:${scope.appViewId}`;
}
