import type {IndependentOperation,OperationReceipt,IndependentResolutionCommand,IndependentResolutionReceipt,IndependentIntentRead} from "./operation-integrity";
import {attendanceRepetitionMetadata, type AttendanceRepetitionCommand} from "./attendance-repetition";
import {workflowWriteMetadata, type WorkflowWriteMetadata} from "./workflow-write-contract";
import { stateUpdateScheduleMetadata, stateUpdateSchedulesEqual, stateUpdateScheduleIntentFingerprint, type StateUpdateScheduleMetadata } from "./state-update-schedule";
import { compositeIdentityKey } from "./state-update-identity";
import type { CompositeStateIdentity } from "./opco-api";
import {
  EntityRecordValue,
  OpcoNetworkDiagnostics,
  OpcoSessionTerminationDiagnostics,
  StateUpdateBatchResult,
  StateUpdateCurrentFieldValue,
  StateUpdateField,
  StateUpdateItem,
  StateUpdateLatestItem,
} from "./opco-api";
import { createClientRequestId } from "./client-request-id";
import { CachedEntityRecord, PendingOperation } from "./offline-records";
import { ConnectivityStatus } from "./connectivity";

export const STATE_UPDATE_OPERATION = "STATE_UPDATE";
export const INDEPENDENT_STATE_UPDATE_OPERATION = "STATE_UPDATE_INDEPENDENT";
export const isStateUpdateOperation=(value:string)=>value===STATE_UPDATE_OPERATION||value===INDEPENDENT_STATE_UPDATE_OPERATION;
export const STATE_UPDATE_COMPATIBLE_WORKFLOW_KEYS = ["state-update", "attendance"] as const;

export type StateUpdateCompatibleWorkflowKey = typeof STATE_UPDATE_COMPATIBLE_WORKFLOW_KEYS[number];

export type StateUpdateSyncStatus = "synced" | "pending" | "syncing" | "failed" | "conflict";

export type OfflineStateUpdatePayload = AttendanceRepetitionCommand & WorkflowWriteMetadata & StateUpdateScheduleMetadata & {
  independentOperation?: IndependentOperation;
  independentResolution?:IndependentResolutionCommand;
  independentConflict?:OperationReceipt;
  independentReviewRequired?:boolean;
  independentResolutionDisagreement?:IndependentResolutionReceipt;
  operationReceipt?:OperationReceipt;
  identity?: CompositeStateIdentity;
  snapshotConfiguration?: string;
  expectedRecordId?: string;
  appViewId: string;
  clientRequestId: string;
  date?: string;
  snapshotDateFieldId?: string;
  snapshotEventDate?: string | null;
  expectedUpdatedAt?: string | null;
  extraValues?: Record<string, EntityRecordValue>;
  historyMode: "append" | "update-current";
  lastErrorDetails?: StateUpdateSyncErrorDetails | null;
  lastErrorHttpStatus?: number | null;
  overwrite?: boolean;
  stateValues: {
    fieldId: string;
    label?: string | null;
    optionId?: string | null;
    value?: EntityRecordValue;
  }[];
  subjectDisplayName: string;
  subjectRecordId: string;
  uniqueness: "none" | "subject" | "subject-date" | "subject-date-fields";
};

export type StateUpdateRelationValidationIssue = {
  actualEntityTypeId?: string | null;
  actualEntityTypeName?: string | null;
  cause: string;
  fieldId: string;
  fieldName?: string | null;
  relatedEntityTypeId?: string | null;
  relatedEntityTypeName?: string | null;
  targetRecordId: string;
};

export type StateUpdateSyncErrorFieldDetails = {
  expectedType?: string | null;
  expectedValues?: string[];
  fieldId: string;
  fieldLabel?: string | null;
  fieldType?: string | null;
  messages?: string[];
  relatedEntityTypeId?: string | null;
  relatedEntityTypeName?: string | null;
  relationIssues?: StateUpdateRelationValidationIssue[];
  rejectedValue?: EntityRecordValue | EntityRecordValue[] | null;
  source?: "date" | "extra" | "state" | "subject" | "unknown" | string | null;
  submittedRecordIds?: string[];
};

export type StateUpdateSyncErrorDetails = {
  entityTypeId?: string | null;
  fields: StateUpdateSyncErrorFieldDetails[];
};

export type OfflineStateUpdateValues = AttendanceRepetitionCommand & WorkflowWriteMetadata & StateUpdateScheduleMetadata & {
  independentOperation?: IndependentOperation;
  independentResolution?:IndependentResolutionCommand;
  independentConflict?:OperationReceipt;
  independentReviewRequired?:boolean;
  independentResolutionDisagreement?:IndependentResolutionReceipt;
  operationReceipt?:OperationReceipt;
  attendanceCreationCommand?: import("./attendance-command-origin").AttendanceCreationCommand;
  extraValuesFormat?: "field-value";
  identity?: CompositeStateIdentity;
  __opcoStateUpdateRemote?: { format: 1; recordId: string };
  snapshotConfiguration?: string;
  __opcoStateUpdateIntent?: 1;
  snapshotDateFieldId?: string;
  snapshotEventDate?: string | null;
  remoteRecordId?: string;
  clientRequestId?: string;
  appViewId: string;
  date?: string;
  expectedUpdatedAt?: string | null;
  extraValues?: Record<string, EntityRecordValue>;
  stateValues: StateUpdateCurrentFieldValue[];
  subjectDisplayName: string;
  subjectRecordId: string;
};

export type CachedStateUpdateRecord = AttendanceRepetitionCommand & WorkflowWriteMetadata & StateUpdateScheduleMetadata & {
  independentOperation?:IndependentOperation;
  independentResolution?:IndependentResolutionCommand;
  independentConflict?:OperationReceipt;
  independentReviewRequired?:boolean;
  independentResolutionDisagreement?:IndependentResolutionReceipt;
  conflictRemoteCaptureTime?:import("./capture-time").CaptureTimeRead;
  conflictRemoteEventOccurredAt?:string;
  conflictRemoteSchedule?: StateUpdateScheduleMetadata["schedule"];
  conflictRemoteScheduleApplication?: StateUpdateScheduleMetadata["scheduleApplication"];
  extraValuesFormat?: "field-value";
  conflictRemoteExtraValuesFormat?: "field-value";
  identity?: CompositeStateIdentity;
  clientRequestId?: string;
  conflictIdentity?: string;
  attempts?: number;
  conflictRemoteExtraValues?: Record<string, EntityRecordValue>;
  conflictRemoteStateValues?: StateUpdateCurrentFieldValue[];
  conflictRemoteUpdatedAt?: string | null;
  date?: string;
  expectedUpdatedAt?: string | null;
  extraValues?: Record<string, EntityRecordValue>;
  localRecordId: string;
  stateValues: StateUpdateCurrentFieldValue[];
  subject: {
    displayName: string;
    id: string;
  };
  syncErrorCode?: string | null;
  syncErrorMessage?: string | null;
  syncStatus: StateUpdateSyncStatus;
  updatedAt?: string | null;
};

export type StateUpdateSummary = {
  conflictCount: number;
  failedCount: number;
  pendingCount: number;
  syncingCount: number;
  totalRegistered: number;
};

export type StateUpdateOutboxDiagnosticsOperation = {
  appViewFingerprint: string;
  appViewResolved: boolean;
  clientRequestId: string;
  config: {
    definitionKind: string;
    extraFieldsCount: number;
    matchingStateValuesCount: number;
    missingStateValuesCount: number;
    sourceTargetConfigured: boolean;
    stateFieldsCount: number;
    statusOptionResolved: boolean | "no-state-values";
    workflowKey: string | null;
  };
  contractFingerprint: string;
  date: string | null;
  extraValuesCount: number;
  lastBackendErrorCode: string | null;
  lastErrorDetails: StateUpdateSyncErrorDetails | null;
  lastErrorCode: string | null;
  lastErrorPhase: string | null;
  lastErrorMessage: string | null;
  lastHttpStatus: number | null;
  operationType: string;
  payloadSchema: "current" | "legacy-batch" | "legacy-wire-states" | "unknown";
  manualRetryToken: string | null;
  manualRetryable: boolean;
  retryable: boolean;
  retryCount: number;
  stateValuesCount: number;
  subjectFingerprint: string;
  syncStatus: string;
  updatedAt: string;
};

export type StateUpdateLocalRecordDiagnostics = {
  appViewFingerprint: string;
  appViewResolved: boolean;
  contractFingerprint: string;
  date: string | null;
  hasPendingOperation: boolean;
  lastErrorCode: string | null;
  localRecordFingerprint: string;
  remoteRecordExists: boolean;
  recoveryState: "OK" | "PENDING_WITH_OUTBOX" | "REMOTE_SNAPSHOT_REPAIRABLE" | "ORPHANED_LOCAL_CHANGE";
  stateValuesCount: number;
  subjectFingerprint: string;
  syncStatus: string;
  updatedAt: string;
  workflowKey: string | null;
};

export type StateUpdateOutboxDiagnostics = {
  localRecords: StateUpdateLocalRecordDiagnostics[];
  operations: StateUpdateOutboxDiagnosticsOperation[];
  summary: {
    attendanceDerivedPendingCount: number;
    conflict: number;
    eligibleForAutoSync: number;
    failed: number;
    localConflict: number;
    localFailed: number;
    localPendingCreate: number;
    localPendingUpdate: number;
    localSynced: number;
    localSyncing: number;
    localTotal: number;
    orphanedLocalChange: number;
    remoteSnapshotRepairable: number;
    pendingCreate: number;
    pendingUpdate: number;
    stateUpdateTotalLocal: number;
    syncing: number;
  };
  consistency: "OK" | "MISMATCH";
};

export type StateUpdateSyncTrigger =
  | "reconnect"
  | "unknown-to-online"
  | "manual-retry"
  | "startup-with-pending"
  | "foreground/resume"
  | "other";

export type StateUpdateSyncTelemetryResult =
  | "auth_pending"
  | "auth_timeout"
  | "cancelled_scope_changed"
  | "failed"
  | "interrupted"
  | "noop"
  | "partial_failure"
  | "ready_confirmed"
  | "ready_failed"
  | "reconnecting"
  | "records_failed_before_state_update"
  | "reconciled_success"
  | "sync_started"
  | "success";

export type StateUpdateLastReconnectTelemetry = {
  detected: boolean;
  detectedAt: string | null;
  previousConnectivityStatus: ConnectivityStatus | null;
  resultingConnectivityStatus: ConnectivityStatus | null;
};

export type StateUpdateReconnectPreflightTelemetry = {
  authDecision: "refresh_required" | "token_valid" | null;
  authRefreshCompletedAt: string | null;
  authRefreshStartedAt: string | null;
  completedAt: string | null;
  countPendingOperationsCount: number | null;
  countPendingOperationsDurationMs: number | null;
  debounceCompletedAt: string | null;
  debounceDurationMs: number | null;
  debounceStartedAt: string | null;
  listPendingStateUpdateOperationsCount: number | null;
  listPendingStateUpdateOperationsDurationMs: number | null;
  readinessAttempts: number | null;
  readinessCompletedAt: string | null;
  readinessConfirmedAt: string | null;
  readinessDurationMs: number | null;
  readinessStartedAt: string | null;
  reconnectDetectedAt: string | null;
  runSyncStartedAt: string | null;
  scopeCheckAfterReadiness: "contract_changed" | "current" | "owner_changed" | "token_changed" | "session_changed" | null;
  recordsPhaseCompletedAt?: string | null;
  recordsPhaseFailedAt?: string | null;
  recordsPhaseStartedAt?: string | null;
  recordsPhaseResult?: "completed" | "failed" | null;
  recordsOperationsCompleted?: number | null;
  recordsOperationsConflicted?: number | null;
  recordsOperationsFailed?: number | null;
  recordsOperationsRetriable?: number | null;
  stateUpdatePhaseCompletedAt?: string | null;
  stateUpdatePhaseFailedAt?: string | null;
  stateUpdatePhaseStartedAt?: string | null;
  stateUpdatePhaseResult?: "completed" | "failed" | null;
  stateUpdateOperationsSelected?: number | null;
  shouldSyncCompletedAt: string | null;
  shouldSyncDurationMs: number | null;
  shouldSyncResult: boolean | null;
  shouldSyncStartedAt: string | null;
  syncPendingWorkCompletedAt: string | null;
  syncPendingWorkStartedAt: string | null;
  syncRunId: string | null;
  trigger: StateUpdateSyncTrigger;
};

export type StateUpdateRequestDiagnostics = Pick<
  OpcoNetworkDiagnostics,
  | "abortControllerTriggered"
  | "attemptNumber"
  | "errorCode"
  | "fetchResolvedAt"
  | "httpStatus"
  | "operationResult"
  | "pathTemplate"
  | "requestCompletedAt"
  | "requestDurationMs"
  | "requestStartedAt"
  | "responseBodyStartedAt"
  | "responseParsedAt"
  | "responseStarted"
  | "timeoutMs"
> & Partial<Pick<
  OpcoNetworkDiagnostics,
  | "diagnosticOperation"
  | "diagnosticRequestId"
  | "diagnosticSyncRunId"
  | "method"
  | "responseRequestId"
  | "serverTiming"
>>;

export type StateUpdateRequestHistoryEvent = StateUpdateRequestDiagnostics & {
  attemptNumber?: number | null;
  interpretation: StateUpdateRequestInterpretation;
};

export type StateUpdateRequestInterpretation =
  | "client_timeout_before_response"
  | "http_error"
  | "network_failure"
  | "server_slow"
  | "success"
  | "unknown";

export type StateUpdateLastSyncTelemetry = {
  completedAt: string | null;
  lastRequestDiagnostics: StateUpdateRequestDiagnostics | null;
  operationsAttempted: number;
  operationsCompleted: number;
  operationsFailed: number;
  operationsSelected: number;
  reconciledAfterTimeout: boolean;
  result: StateUpdateSyncTelemetryResult;
  startedAt: string;
  syncRunId: string | null;
  timeoutOccurred: boolean;
  trigger: StateUpdateSyncTrigger;
};

export type StateUpdateActivityTelemetry = {
  completedAt: string | null;
  lastRequestDiagnostics: StateUpdateRequestDiagnostics | null;
  operationsCompleted: number;
  operationsFailed: number;
  result: StateUpdateSyncTelemetryResult;
  startedAt: string;
  syncRunId: string | null;
  timeoutOccurred: boolean;
  trigger: StateUpdateSyncTrigger | "auth_refresh" | "ready_check" | "reconnect" | "snapshot_reconciliation";
  type: "auth_refresh" | "ready_check" | "reconnect" | "snapshot_reconciliation" | "sync";
};

export type StateUpdateVisibleErrorResolution =
  | "cleared_after_success"
  | "cleared_by_user"
  | "refresh_failed"
  | "unresolved";

export type StateUpdateVisibleErrorTelemetry = {
  clearedAt: string | null;
  durationMs: number | null;
  errorCode: string;
  httpStatus: number | null;
  method: string | null;
  occurredAt: string;
  operation: string;
  pathTemplate: string | null;
  resolution: StateUpdateVisibleErrorResolution;
  syncRunId: string | null;
  timeoutOccurred: boolean;
};

export type StateUpdateSessionTerminationTelemetry = OpcoSessionTerminationDiagnostics;

export type StateUpdateSyncDiagnosticsTelemetry = {
  currentConnectivity: {
    status: ConnectivityStatus;
    updatedAt: string | null;
  };
  lastReconnect: StateUpdateLastReconnectTelemetry;
  lastReconnectPreflight?: StateUpdateReconnectPreflightTelemetry | null;
  lastStateUpdateActivity: StateUpdateActivityTelemetry | null;
  lastStateUpdateSync: StateUpdateLastSyncTelemetry | null;
  lastSessionTermination?: StateUpdateSessionTerminationTelemetry | null;
  lastVisibleErrorEvent: StateUpdateVisibleErrorTelemetry | null;
  reconnectRunHistory?: StateUpdateReconnectPreflightTelemetry[];
  requestHistory?: StateUpdateRequestHistoryEvent[];
};

export const STATE_UPDATE_REQUEST_HISTORY_LIMIT = 50;
export const STATE_UPDATE_RECONNECT_RUN_HISTORY_LIMIT = 5;

export function resolveStateUpdateSyncTelemetryResult({
  operationsFailed,
  operationsSelected,
  reconciledAfterTimeout,
}: {
  operationsFailed: number;
  operationsSelected: number;
  reconciledAfterTimeout: boolean;
}): StateUpdateSyncTelemetryResult {
  if (operationsSelected === 0) {
    return "noop";
  }

  if (operationsFailed > 0) {
    return operationsFailed === operationsSelected ? "failed" : "partial_failure";
  }

  return reconciledAfterTimeout ? "reconciled_success" : "success";
}

export function mergeStateUpdateSyncDiagnosticsTelemetry({
  completedAt,
  current,
  currentConnectivityStatus,
  operationsAttempted,
  operationsCompleted,
  operationsFailed,
  operationsSelected,
  reconciledAfterTimeout,
  lastRequestDiagnostics = null,
  startedAt,
  syncRunId = null,
  timeoutOccurred = false,
  trigger,
}: {
  completedAt: string;
  current: StateUpdateSyncDiagnosticsTelemetry;
  currentConnectivityStatus: ConnectivityStatus;
  lastRequestDiagnostics?: StateUpdateRequestDiagnostics | null;
  operationsAttempted: number;
  operationsCompleted: number;
  operationsFailed: number;
  operationsSelected: number;
  reconciledAfterTimeout: boolean;
  startedAt: string;
  syncRunId?: string | null;
  timeoutOccurred?: boolean;
  trigger: StateUpdateSyncTrigger;
}): StateUpdateSyncDiagnosticsTelemetry {
  const currentConnectivity = {
    status: currentConnectivityStatus,
    updatedAt: completedAt,
  };
  const lastStateUpdateActivity = {
    completedAt,
    lastRequestDiagnostics,
    operationsCompleted,
    operationsFailed,
    result: resolveStateUpdateSyncTelemetryResult({
      operationsFailed,
      operationsSelected,
      reconciledAfterTimeout,
    }),
    startedAt,
    syncRunId,
    timeoutOccurred,
    trigger,
    type: "sync" as const,
  };

  if (operationsSelected === 0 && (current.lastStateUpdateSync || current.lastStateUpdateActivity)) {
    const currentActivity = current.lastStateUpdateActivity;
    const shouldPreserveTerminalActivity = currentActivity?.completedAt &&
      (currentActivity.result === "success" || currentActivity.result === "reconciled_success") &&
      (currentActivity.type === "snapshot_reconciliation" || currentActivity.type === "sync");

    return {
      ...current,
      currentConnectivity,
      lastStateUpdateActivity: shouldPreserveTerminalActivity ? currentActivity : lastStateUpdateActivity,
      requestHistory: current.requestHistory ?? [],
    };
  }

  const lastStateUpdateSync = {
    completedAt,
    lastRequestDiagnostics,
    operationsAttempted,
    operationsCompleted,
    operationsFailed,
    operationsSelected,
    reconciledAfterTimeout,
    result: lastStateUpdateActivity.result,
    startedAt,
    syncRunId,
    timeoutOccurred,
    trigger,
  };
  const preflight = findStateUpdateReconnectPreflightForSyncRun(current, syncRunId);
  let closedReconnectPreflight: StateUpdateReconnectPreflightTelemetry | null = null;

  if (preflight) {
    closedReconnectPreflight = closeStateUpdateReconnectPreflightFromSyncResult({
      completedAt,
      current,
      operationsCompleted,
      operationsFailed,
      operationsSelected,
      preflight,
      syncRunId,
    });
  }

  const nextReconnectPreflight = closedReconnectPreflight ?? current.lastReconnectPreflight ?? null;
  const reconnectRunHistory = closedReconnectPreflight
    ? upsertStateUpdateReconnectRunHistory(current.reconnectRunHistory, closedReconnectPreflight)
    : current.reconnectRunHistory;

  return {
    ...current,
    currentConnectivity,
    lastStateUpdateActivity,
    lastStateUpdateSync,
    lastReconnectPreflight: nextReconnectPreflight,
    reconnectRunHistory,
    requestHistory: current.requestHistory ?? [],
  };
}

export function mergeStateUpdateReconnectPreflightTelemetryPatch(
  previous: StateUpdateReconnectPreflightTelemetry,
  patch: Partial<StateUpdateReconnectPreflightTelemetry>,
): StateUpdateReconnectPreflightTelemetry {
  return (Object.keys(previous) as (keyof StateUpdateReconnectPreflightTelemetry)[]).reduce(
    (merged, key) => {
      const value = patch[key];

      if (key === "readinessAttempts" && typeof value === "number" && typeof previous.readinessAttempts === "number") {
        return {
          ...merged,
          readinessAttempts: Math.max(previous.readinessAttempts, value),
        };
      }

      return {
        ...merged,
        [key]: value === undefined || value === null ? previous[key] : value,
      };
    },
    { ...previous },
  );
}

function findStateUpdateReconnectPreflightForSyncRun(
  current: StateUpdateSyncDiagnosticsTelemetry,
  syncRunId: string | null,
) {
  if (!syncRunId) {
    return null;
  }

  if (current.lastReconnectPreflight?.syncRunId === syncRunId) {
    return current.lastReconnectPreflight;
  }

  return (current.reconnectRunHistory ?? []).find((entry) => entry.syncRunId === syncRunId) ?? null;
}

function closeStateUpdateReconnectPreflightFromSyncResult({
  completedAt,
  current,
  operationsCompleted,
  operationsFailed,
  operationsSelected,
  preflight,
  syncRunId,
}: {
  completedAt: string;
  current: StateUpdateSyncDiagnosticsTelemetry;
  operationsCompleted: number;
  operationsFailed: number;
  operationsSelected: number;
  preflight: StateUpdateReconnectPreflightTelemetry;
  syncRunId: string | null;
}) {
  const readyRequests = (current.requestHistory ?? []).filter((request) =>
    request.diagnosticSyncRunId === syncRunId && request.diagnosticOperation === "READY_CHECK"
  );
  const confirmedReadyRequest = readyRequests.findLast((request) => request.interpretation === "success") ?? null;
  const readinessCompletedAt = preflight.readinessCompletedAt ?? confirmedReadyRequest?.requestCompletedAt ?? null;
  const readinessAttempts = getStateUpdateReadinessAttemptsForSyncRun(current, syncRunId);

  return mergeStateUpdateReconnectPreflightTelemetryPatch(preflight, {
    completedAt,
    readinessAttempts: Math.max(preflight.readinessAttempts ?? 0, readinessAttempts ?? 0) || null,
    readinessCompletedAt,
    readinessConfirmedAt: preflight.readinessConfirmedAt ?? confirmedReadyRequest?.requestCompletedAt ?? null,
    stateUpdateOperationsSelected: operationsSelected,
    stateUpdatePhaseCompletedAt: preflight.stateUpdatePhaseCompletedAt ?? completedAt,
    stateUpdatePhaseResult: operationsFailed > 0 ? "failed" : "completed",
    syncPendingWorkCompletedAt: preflight.syncPendingWorkCompletedAt ?? completedAt,
    syncRunId,
    trigger: preflight.trigger,
    recordsOperationsCompleted: preflight.recordsOperationsCompleted ?? 0,
    recordsOperationsConflicted: preflight.recordsOperationsConflicted ?? 0,
    recordsOperationsFailed: preflight.recordsOperationsFailed ?? 0,
    recordsOperationsRetriable: preflight.recordsOperationsRetriable ?? 0,
    recordsPhaseCompletedAt: preflight.recordsPhaseCompletedAt ?? completedAt,
    recordsPhaseResult: preflight.recordsPhaseResult ?? "completed",
    recordsPhaseStartedAt: preflight.recordsPhaseStartedAt ?? preflight.syncPendingWorkStartedAt,
  });
}

function syncStateUpdateReconnectPreflightReadinessFromRequestHistory(
  current: StateUpdateSyncDiagnosticsTelemetry,
  event: StateUpdateRequestHistoryEvent,
): StateUpdateSyncDiagnosticsTelemetry {
  const syncRunId = event.diagnosticSyncRunId ?? null;

  if (event.diagnosticOperation !== "READY_CHECK" || !syncRunId) {
    return current;
  }

  const preflight = findStateUpdateReconnectPreflightForSyncRun(current, syncRunId);

  if (!preflight) {
    return current;
  }

  const readyRequests = getStateUpdateReadyRequestsForSyncRun(current, syncRunId);
  const readinessAttempts = getStateUpdateReadinessAttemptsForSyncRun(current, syncRunId);
  const latestReadyRequest = readyRequests.at(-1) ?? null;
  const confirmedReadyRequest = readyRequests.findLast((request) => request.interpretation === "success") ?? null;
  const nextPreflight = mergeStateUpdateReconnectPreflightTelemetryPatch(preflight, {
    readinessAttempts: Math.max(preflight.readinessAttempts ?? 0, readinessAttempts ?? 0) || null,
    readinessCompletedAt: confirmedReadyRequest
      ? confirmedReadyRequest.requestCompletedAt
      : preflight.readinessCompletedAt ?? latestReadyRequest?.requestCompletedAt,
    readinessConfirmedAt: confirmedReadyRequest?.requestCompletedAt ?? preflight.readinessConfirmedAt,
    readinessStartedAt: preflight.readinessStartedAt ?? readyRequests[0]?.requestStartedAt ?? null,
  });

  return {
    ...current,
    lastReconnectPreflight: current.lastReconnectPreflight?.syncRunId === syncRunId
      ? nextPreflight
      : current.lastReconnectPreflight ?? null,
    reconnectRunHistory: upsertStateUpdateReconnectRunHistory(current.reconnectRunHistory, nextPreflight),
  };
}

function getStateUpdateReadyRequestsForSyncRun(
  current: StateUpdateSyncDiagnosticsTelemetry,
  syncRunId: string | null,
) {
  return (current.requestHistory ?? []).filter((request) =>
    request.diagnosticSyncRunId === syncRunId && request.diagnosticOperation === "READY_CHECK"
  );
}

function getStateUpdateReadinessAttemptsForSyncRun(
  current: StateUpdateSyncDiagnosticsTelemetry,
  syncRunId: string | null,
) {
  const attempts = getStateUpdateReadyRequestsForSyncRun(current, syncRunId).length;

  return attempts > 0 ? attempts : null;
}

export function stateUpdateRequestDiagnosticsFromNetwork(
  diagnostics: OpcoNetworkDiagnostics | null | undefined,
): StateUpdateRequestDiagnostics | null {
  if (!diagnostics) {
    return null;
  }

  return {
    abortControllerTriggered: diagnostics.abortControllerTriggered,
    attemptNumber: diagnostics.attemptNumber ?? null,
    diagnosticOperation: diagnostics.diagnosticOperation,
    diagnosticRequestId: diagnostics.diagnosticRequestId,
    diagnosticSyncRunId: diagnostics.diagnosticSyncRunId ?? null,
    errorCode: diagnostics.errorCode ?? null,
    fetchResolvedAt: diagnostics.fetchResolvedAt,
    httpStatus: diagnostics.httpStatus,
    method: diagnostics.method,
    pathTemplate: diagnostics.pathTemplate,
    requestCompletedAt: diagnostics.requestCompletedAt,
    requestDurationMs: diagnostics.requestDurationMs,
    requestStartedAt: diagnostics.requestStartedAt,
    responseBodyStartedAt: diagnostics.responseBodyStartedAt,
    responseParsedAt: diagnostics.responseParsedAt,
    responseRequestId: diagnostics.responseRequestId,
    responseStarted: diagnostics.responseStarted,
    serverTiming: diagnostics.serverTiming,
    timeoutMs: diagnostics.timeoutMs,
  };
}

export function appendStateUpdateRequestHistory(
  current: StateUpdateSyncDiagnosticsTelemetry,
  event: StateUpdateRequestDiagnostics,
  limit = STATE_UPDATE_REQUEST_HISTORY_LIMIT,
): StateUpdateSyncDiagnosticsTelemetry {
  if (!isStateUpdateDiagnosticPath(event.pathTemplate)) {
    return current;
  }

  const nextEvent: StateUpdateRequestHistoryEvent = {
    ...event,
    attemptNumber: normalizeDiagnosticAttemptNumber(event.attemptNumber),
    diagnosticOperation: event.diagnosticOperation ?? "OTHER",
    diagnosticRequestId: event.diagnosticRequestId ?? "unknown",
    diagnosticSyncRunId: event.diagnosticSyncRunId ?? null,
    errorCode: event.errorCode ?? null,
    interpretation: interpretStateUpdateRequest(event),
    method: event.method ?? "UNKNOWN",
    responseRequestId: event.responseRequestId ?? null,
    serverTiming: event.serverTiming ?? [],
  };

  const requestHistory = [...(current.requestHistory ?? []), nextEvent].slice(-limit);
  const withRequestHistory = {
    ...current,
    requestHistory,
  };

  return syncStateUpdateReconnectPreflightReadinessFromRequestHistory(withRequestHistory, nextEvent);
}

export function upsertStateUpdateReconnectRunHistory(
  history: StateUpdateReconnectPreflightTelemetry[] | null | undefined,
  next: StateUpdateReconnectPreflightTelemetry,
  limit = STATE_UPDATE_RECONNECT_RUN_HISTORY_LIMIT,
) {
  const previous = (history ?? []).find((entry) => entry.syncRunId === next.syncRunId) ?? null;
  const merged = previous ? mergeStateUpdateReconnectPreflightTelemetryPatch(previous, next) : next;

  return [
    ...(history ?? []).filter((entry) => entry.syncRunId !== next.syncRunId),
    merged,
  ].slice(-limit);
}

export function interpretStateUpdateRequest(event: StateUpdateRequestDiagnostics): StateUpdateRequestInterpretation {
  if (event.abortControllerTriggered && !event.responseStarted) {
    return "client_timeout_before_response";
  }

  if (event.httpStatus && event.httpStatus >= 400) {
    return "http_error";
  }

  if (event.httpStatus === null) {
    return "network_failure";
  }

  if ((event.serverTiming ?? []).some((metric) => typeof metric.durationMs === "number" && metric.durationMs > event.timeoutMs)) {
    return "server_slow";
  }

  if (event.httpStatus >= 200 && event.httpStatus < 400) {
    return "success";
  }

  return "unknown";
}

export function isStateUpdateDiagnosticPath(pathTemplate: string) {
  return pathTemplate === "/api/v1/health" ||
    pathTemplate === "/api/v1/auth/refresh" ||
    pathTemplate === "/api/v1/ready" ||
    pathTemplate.endsWith("/workflow/state-update") ||
    pathTemplate.endsWith("/workflow/attendance");
}

function normalizeDiagnosticAttemptNumber(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 99 ? value : null;
}

export function usesDatedSubjectHistory(input: Pick<StateUpdateScope, "dateFieldId" | "historyMode" | "uniqueness">) {
  return Boolean(input.dateFieldId && input.historyMode === "append" && input.uniqueness === "subject");
}

export type StateUpdateScope = {
  scheduleBindingId?: string;
  identity?: CompositeStateIdentity;
  appViewId: string;
  contractId: string;
  date?: string;
  dateFieldId?: string;
  historyMode?: "append" | "update-current";
  uniqueness?: "none" | "subject" | "subject-date" | "subject-date-fields";
  ownerKey: string;
  targetEntityTypeId: string;
};

export type SaveStateUpdateLocallyInput = AttendanceRepetitionCommand & WorkflowWriteMetadata & StateUpdateScope & StateUpdateScheduleMetadata & {
  independentOperation?: IndependentOperation;
  // Attendance may repeat an already-confirmed immutable intent without resetting its delivery.
  preserveIdenticalConfirmedIntent?: boolean;
  targetLocalRecordId?: string;
  editLocalIntent?: true;
  correctRejectedRequestId?: string;
  assertCorrectionActive?: () => boolean;
  expectedUpdatedAt?: string | null;
  extraValues?: Record<string, EntityRecordValue>;
  historyMode: "append" | "update-current";
  overwrite?: boolean;
  stateFields: StateUpdateField[];
  stateValues: {
    fieldId: string;
    optionId?: string | null;
    value?: EntityRecordValue;
  }[];
  subjectDisplayName: string;
  subjectRecordId: string;
  uniqueness: "none" | "subject" | "subject-date" | "subject-date-fields";
};

export type ResolveStateUpdateConflictWithLocalInput = SaveStateUpdateLocallyInput & {
  localRecordId: string;
  conflictIdentity: string;
};

export type DiscardStateUpdateConflictInput = StateUpdateScope & {
  subjectRecordId: string;
  localRecordId: string;
  conflictIdentity: string;
};

export type SearchStateUpdateSubjectsInput = StateUpdateScope & {
  searchFieldId?: string;
  search: string;
  sourceEntityTypeId: string;
};

export type StateUpdateProjectionDefinition = {
  identityFields?: StateUpdateField[];
  identityDefinition?: { version: 1; definitionId: string };
  sourceEntityTypeId: string;
  subjectFieldId?: string;
  dateFieldId?: string;
  stateFields: Pick<StateUpdateField, "fieldId" | "required">[];
  extraFields?: { id: string; required: boolean }[];
  observationFieldId?: string;
};

export type UpsertStateUpdateSnapshotInput = StateUpdateScope & {
  /** In-memory ordering proof only; never persisted or accepted from Core. */
  readFence?: import("./state-update-read-fence").StateUpdateReadFence;
  subjectPresentation?:import("./subject-presentation").SubjectPresentationDefinition;
  schedulePolicy?: import("./state-update-schedule").StateUpdateSchedulePolicy;
  scheduleResolution?: import("./state-update-schedule").StateUpdateScheduleResolution;
  projectionDefinition?: StateUpdateProjectionDefinition;
  sourceEntityTypeId?: string;
  complete?: boolean;
  expectedRemoteEventCount?: number;
  dateFieldId?: string;
  items: StateUpdateItem[];
  latest?: StateUpdateLatestItem[];
};

export type StateUpdateSnapshotReconcileResult = {
  presentationWrite?:{status:"stored"|"failed";complete:boolean;persistedSubjects:number;requestedSubjects:number};
  contentVerified?: boolean;
  persistedRemoteEventCount?: number;
  staleSyncedRemoved: number;
};

export type StateUpdateSnapshotCoverage = {
  contentVerified?: boolean;
  downloadedThroughPage: number;
  lastSuccessfulRefreshAt: string;
  pageSize: number;
  status: "complete" | "partial";
  total: number;
};

// A separate proof for per-subject current; latest pagination is not this proof.
export type StateUpdateCurrentCoverageScope = StateUpdateScope & { sourceEntityTypeId: string };
export type StateUpdateCurrentCoverage = {
  /** HTTP batch capacity; absent on legacy per-subject proofs. Never substitutes content verification. */
  requestBatchSize?: number;
  status: "complete" | "partial";
  sourceComplete: boolean;
  totalSubjects: number;
  subjects: Record<string, { status: "verified"; remoteRecordId: string | null } | { status: "failed" }>;
  requestCount: number;
  durationMs: number;
  refreshedAt: string;
};

export type StateUpdateSnapshotCoverageInput = StateUpdateScope & {
  snapshotResult?: StateUpdateSnapshotReconcileResult;
  pagination: {
    hasMore: boolean;
    page: number;
    pageSize: number;
    total: number;
  };
  refreshedAt?: string;
};

export type AttendanceDaySnapshotHydration = {
  lastSuccessfulRefreshAt: string;
};

export type AttendanceDaySnapshotScope = StateUpdateScope & {
  date: string;
};

export type ReviewStateUpdateScheduleInput = StateUpdateScope & {
  localRecordId:string;subjectRecordId:string;clientRequestId:string;
  previousApplication: import("./state-update-schedule").StateUpdateScheduleApplication;
  application: import("./state-update-schedule").StateUpdateScheduleApplication;
};
export function isDefinitiveStateUpdateRejection(operation: PendingOperation, record: CachedEntityRecord): boolean {
  const payload = operation.payload as OfflineStateUpdatePayload;
  const details = payload.lastErrorDetails;
  return isStateUpdateOperation(operation.operation) && record.syncStatus === "failed" &&
    !record.serverId && !operation.serverRecordId && operation.attempts > 0 &&
    operation.lastErrorCode === "INVALID_FIELD_VALUE" && record.syncErrorCode === "INVALID_FIELD_VALUE" &&
    payload.lastErrorHttpStatus === 400 && !payload.expectedUpdatedAt && !payload.expectedRecordId &&
    !payload.targetRecordId && !payload.overwrite && !payload.operationReceipt && !payload.independentConflict && !payload.independentResolution &&
    (!payload.independentOperation || payload.independentOperation.kind === "CREATE") &&
    details?.entityTypeId === operation.entityTypeId && details.fields.length > 0 &&
    details.fields.every(field => Boolean(field.fieldId) && ["state", "extra"].includes(field.source ?? "") && Boolean(field.messages?.length));
}

export type RejectedStateUpdateCandidate = { record: CachedStateUpdateRecord; details: StateUpdateSyncErrorDetails; message: string };

export type StateUpdateOfflineStore = {
  getRejectedStateUpdateCandidate?(input: StateUpdateScope & {subjectRecordId:string; localRecordId?:string}): Promise<RejectedStateUpdateCandidate | null>;
  getStateUpdateScheduleReviewCandidate?(input:StateUpdateScope & {subjectRecordId:string}):Promise<StateUpdateItem|null>;
  reviewStateUpdateSchedule?(input:ReviewStateUpdateScheduleInput):Promise<void>;
  getStateUpdateScheduleContext?(input: StateUpdateScope & {policy: import("./state-update-schedule").StateUpdateSchedulePolicy}): Promise<import("./state-update-schedule").CachedStateUpdateScheduleContext | null>;
  getStateUpdateCurrentCoverage(input: StateUpdateCurrentCoverageScope): Promise<StateUpdateCurrentCoverage | null>;
  setStateUpdateCurrentCoverage(input: StateUpdateCurrentCoverageScope & {
    coverage: StateUpdateCurrentCoverage;
    /** Persist every checkpoint; defer only its visual invalidation until the batch boundary. */
    notifyCacheChange?: boolean;
  }): Promise<void>;
  hasIndependentPolicyFence?(input:{ownerKey:string;contractId:string;appViewId:string;targetEntityTypeId:string}):Promise<boolean>;
  queueIndependentResolution?(input:DiscardStateUpdateConflictInput & {action:IndependentResolutionCommand["action"]}):Promise<void>;
  completeIndependentResolution?(operation:PendingOperation,result:IndependentResolutionReceipt):Promise<void>;
  restoreIndependentOperations?(input:{ownerKey:string;contractId:string;appViewId:string;targetEntityTypeId:string;items:IndependentIntentRead[];assertCurrent?:()=>void}):Promise<void>;
  completeStateUpdateOperation(operation: PendingOperation, result: Extract<StateUpdateBatchResult, { result: "CREATED" | "UNCHANGED" | "UPDATED" }>): Promise<void>;
  discardStateUpdateLocalChange(input: DiscardStateUpdateConflictInput): Promise<void>;
  failStateUpdateOperation(operation: PendingOperation, code: string, message: string, details?: unknown, httpStatus?: number | null): Promise<void>;
  getAttendanceDaySnapshotHydration(input: AttendanceDaySnapshotScope): Promise<AttendanceDaySnapshotHydration | null>;
  getStateUpdateSnapshotCoverage(input: StateUpdateScope): Promise<StateUpdateSnapshotCoverage | null>;
  getAttendanceDailyRecords(input:StateUpdateScope & {subjectRecordId:string}):Promise<(CachedStateUpdateRecord & {serverRecordId?:string})[]>;
  getStateUpdateSummary(input: StateUpdateScope & { pendingOnly?: boolean }): Promise<StateUpdateSummary>;
  getStateUpdateOutboxDiagnostics(ownerKey: string): Promise<StateUpdateOutboxDiagnostics>;
  getStateUpdateSyncDiagnosticsTelemetry(ownerKey: string): Promise<StateUpdateSyncDiagnosticsTelemetry | null>;
  listPendingStateUpdateOperations(ownerKey: string): Promise<PendingOperation[]>;
  getStateUpdateResolutionOutcome(input: StateUpdateScope & { localRecordId: string; clientRequestId: string }): Promise<"confirmed" | "pending" | "conflict" | "failed" | "superseded" | "discarded">;
  listStateUpdateConflicts(input: StateUpdateScope): Promise<CachedStateUpdateRecord[]>;
  listStateUpdateLatest(input: StateUpdateScope & { page?: number; pageSize?: number; search?: string; searchFieldId?: string }): Promise<{
    items: StateUpdateLatestItem[];
    pagination: {
      hasMore: boolean;
      page: number;
      pageSize: number;
      total: number;
    };
  }>;
  markStateUpdateOperationConflict(operation: PendingOperation, result: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>): Promise<void>;
  markStateUpdateOperationSyncing(operationId: string, expectedRequestId?: string): Promise<boolean | void>;
  retryFailedStateUpdateOperations(input: { ownerKey: string; manualRetryToken?: string | null }): Promise<number>;
  retryStateUpdateOperation(operation: PendingOperation, code: string, message: string): Promise<void>;
  saveStateUpdateLocally(input: SaveStateUpdateLocallyInput): Promise<CachedStateUpdateRecord>;
  getStateUpdateLocalCancellation?(input: StateUpdateScope & { localRecordId: string; subjectRecordId: string }): Promise<{ clientRequestId: string } | null>;
  cancelNeverDispatchedStateUpdate?(input: StateUpdateScope & { localRecordId: string; subjectRecordId: string; clientRequestId: string }): Promise<void>;
  recordStateUpdateSessionTermination(ownerKey: string, event: StateUpdateSessionTerminationTelemetry): Promise<void>;
  recordStateUpdateVisibleErrorEvent(ownerKey: string, event: StateUpdateVisibleErrorTelemetry): Promise<void>;
  resolveStateUpdateVisibleErrorEvent(ownerKey: string, resolution: StateUpdateVisibleErrorResolution): Promise<void>;
  resolveStateUpdateConflictWithLocal(input: ResolveStateUpdateConflictWithLocalInput): Promise<CachedStateUpdateRecord>;
  markAttendanceDaySnapshotHydrated(input: AttendanceDaySnapshotScope & { refreshedAt?: string }): Promise<void>;
  markStateUpdateSnapshotCoverage(input: StateUpdateSnapshotCoverageInput): Promise<void>;
  setStateUpdateSyncDiagnosticsTelemetry(ownerKey: string, telemetry: StateUpdateSyncDiagnosticsTelemetry): Promise<void>;
  searchStateUpdateSubjects(input: SearchStateUpdateSubjectsInput): Promise<StateUpdateItem[]>;
  upsertStateUpdateSnapshot(input: UpsertStateUpdateSnapshotInput): Promise<StateUpdateSnapshotReconcileResult>;
};

export function workflowTelemetryScopeId(appViewId: string) {
  return `workflow:${appViewId}`;
}

export function isStateUpdateCompatibleWorkflow(workflowKey: unknown): workflowKey is StateUpdateCompatibleWorkflowKey {
  return typeof workflowKey === "string" && STATE_UPDATE_COMPATIBLE_WORKFLOW_KEYS.includes(workflowKey as StateUpdateCompatibleWorkflowKey);
}

export function createStateUpdateClientRequestId() {
  return createClientRequestId();
}

export function normalizeStateUpdateLogicalDate(value?: string | null) {
  if (!value) {
    return undefined;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value.trim());

  return match ? `${match[1]}-${match[2]}-${match[3]}` : value.trim();
}

export function resolveStateUpdateClientRequestId({
  existingClientRequestId,
  existingPayload,
  nextPayload,
}: {
  existingClientRequestId?: string | null;
  existingPayload?: OfflineStateUpdatePayload | null;
  nextPayload: OfflineStateUpdatePayload;
}) {
  if (existingClientRequestId && existingPayload && stateUpdateIntentsEqual(existingPayload, nextPayload)) {
    return existingClientRequestId;
  }

  return createStateUpdateClientRequestId();
}

export function createStateUpdateLocalRecordId(input: {
  identity?: CompositeStateIdentity;
  appViewId: string;
  date?: string;
  historyMode: "append" | "update-current";
  subjectRecordId: string;
  uniqueness: "none" | "subject" | "subject-date" | "subject-date-fields";
}) {
  if (input.historyMode === "append" || input.uniqueness === "none") {
    return `state_update_${encodeStableId(input.appViewId)}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }

  if (input.uniqueness === "subject-date-fields") {
    if (!input.identity || !input.date) throw new Error("COMPOSITE_CONTEXT_REQUIRED");
    return "state_update_" + JSON.stringify([input.appViewId, input.date, compositeIdentityKey(input.identity), input.subjectRecordId]);
  }
  const datePart = input.uniqueness === "subject-date" ? input.date ?? "no-date" : "current";

  return `state_update_${encodeStableId(input.appViewId)}_${encodeStableId(datePart)}_${encodeStableId(input.subjectRecordId)}`;
}

export function stateUpdateResultLocalRecordId(input: {
  appViewId: string;
  date?: string;
  historyMode: "append" | "update-current";
  subjectRecordId: string;
  uniqueness: "none" | "subject" | "subject-date" | "subject-date-fields";
}) {
  return createStateUpdateLocalRecordId(input);
}

export function normalizeStateUpdateRecord(record: CachedEntityRecord, clientRequestId?: string): CachedStateUpdateRecord {
  const values = record.values as Record<string, EntityRecordValue> as OfflineStateUpdateValues;
  const conflictValues = record.conflictRemoteValues as Partial<OfflineStateUpdateValues> | null;

  return {
    ...(values.independentOperation?{independentOperation:values.independentOperation}:{}),
    ...(values.independentResolution?{independentResolution:values.independentResolution}:{}),
    ...(conflictValues?.independentConflict?{independentConflict:conflictValues.independentConflict}:{}),
    independentReviewRequired:conflictValues?.independentReviewRequired,
    independentResolutionDisagreement:conflictValues?.independentResolutionDisagreement,
    conflictRemoteEventOccurredAt:conflictValues?.eventOccurredAt,
    conflictRemoteCaptureTime:conflictValues?.captureTime as import("./capture-time").CaptureTimeRead|undefined,
    ...attendanceRepetitionMetadata(values),
    clientRequestId: clientRequestId ?? (typeof values.clientRequestId === "string" ? values.clientRequestId : undefined),
    conflictIdentity: JSON.stringify([record.localId, record.serverId, record.values, record.conflictRemoteValues,
      record.conflictRemoteUpdatedAt, clientRequestId ?? values.clientRequestId]),
    ...workflowWriteMetadata(values),
    ...stateUpdateScheduleMetadata(values),
    ...(conflictValues?.schedule !== undefined ? { conflictRemoteSchedule: conflictValues.schedule } : {}),
    ...(conflictValues?.scheduleApplication !== undefined ? { conflictRemoteScheduleApplication: conflictValues.scheduleApplication } : {}),
    conflictRemoteExtraValues: conflictValues?.extraValues,
    conflictRemoteExtraValuesFormat: conflictValues?.extraValuesFormat,
    conflictRemoteStateValues: conflictValues?.stateValues,
    conflictRemoteUpdatedAt: record.conflictRemoteUpdatedAt,
    identity: values.identity,
    date: normalizeStateUpdateLogicalDate(values.date),
    expectedUpdatedAt: values.expectedUpdatedAt,
    extraValues: values.extraValues,
    extraValuesFormat: values.extraValuesFormat,
    localRecordId: record.localId,
    stateValues: values.stateValues,
    subject: {
      displayName: values.subjectDisplayName,
      id: values.subjectRecordId,
    },
    syncErrorCode: record.syncErrorCode,
    syncErrorMessage: record.syncErrorMessage,
    syncStatus: mapRecordStatusToStateUpdate(record.syncStatus),
    updatedAt: record.remoteUpdatedAt ?? record.updatedAt,
  };
}

export function buildOfflineStateValues(
  stateFields: StateUpdateField[],
  stateValues: { fieldId: string; label?: string | null; optionId?: string | null; value?: EntityRecordValue }[],
): StateUpdateCurrentFieldValue[] {
  return stateValues.map((value) => {
    const field = stateFields.find((item) => item.fieldId === value.fieldId);
    const option = field?.options.find((item) => item.optionId === value.optionId);

    return {
      fieldId: value.fieldId,
      label: option?.label ?? value.label ?? formatOfflineStateValue(field, value.value),
      optionId: value.optionId ?? null,
      value: value.value,
    };
  });
}

export function stateUpdateRecordToItem(record: CachedStateUpdateRecord): StateUpdateItem {
  if (!record.updatedAt) {
    return {
      current: null,
      subject: record.subject,
    };
  }

  return {
    current: {
      ...stateUpdateScheduleMetadata(record),
      ...(record.scheduleApplication && record.syncStatus==="failed" && record.syncErrorCode==="SCHEDULE_REVISION_CHANGED" && !record.expectedUpdatedAt ? {localScheduleReviewRequired:true} : {}),
      ...(record.syncStatus !== "synced"
        ? { localExpectedUpdatedAt: record.expectedUpdatedAt ?? null } : {}),
      extraValues: record.extraValues,
      extraValuesFormat: record.extraValuesFormat,
      recordId: record.localRecordId,
      stateValues: record.stateValues,
      updatedAt: record.updatedAt,
    },
    subject: record.subject,
  };
}

export function stateUpdateRemoteItemMatchesPayload(
  item: StateUpdateItem,
  payload: OfflineStateUpdatePayload,
) {
  if (!item.current || item.subject.id !== payload.subjectRecordId) {
    return false;
  }

  if(payload.captureTime && (!item.current.captureTime || item.current.captureTime.fieldId!==payload.captureTime.fieldId || item.current.captureTime.timeZone!==payload.captureTime.timeZone || (payload.eventOccurredAt!==undefined && item.current.captureTime.value!==payload.eventOccurredAt))) return false;
  const remoteStateValues = normalizeStateUpdateCurrentStateValues(item.current);
  const remoteExtraValues = item.current.extraValues ?? {};

  const hasSchedule = Object.keys(stateUpdateScheduleMetadata(payload)).length || Object.keys(stateUpdateScheduleMetadata(item.current)).length;
  return (!hasSchedule || stateUpdateSchedulesEqual(item.current, payload)) &&
    stateUpdateRequestedStatesMatch(remoteStateValues, payload.stateValues) &&
    stateUpdateRequestedExtrasMatch(remoteExtraValues, payload.extraValues);
}

export function stateUpdateIntentsEqual(
  previous: OfflineStateUpdatePayload,
  next: OfflineStateUpdatePayload,
) {
  return JSON.stringify(normalizeStateUpdateIntent(previous)) === JSON.stringify(normalizeStateUpdateIntent(next));
}

export function normalizeStateUpdateIntent(payload: OfflineStateUpdatePayload) {
  const schedule = stateUpdateScheduleIntentFingerprint(payload);
  return {
    ...workflowWriteMetadata(payload),
    ...(payload.independentOperation?{independentOperation:payload.independentOperation}:{}),
    ...(payload.independentResolution?{independentResolution:payload.independentResolution}:{}),
    ...attendanceRepetitionMetadata(payload),
    ...(schedule !== undefined ? { schedule } : {}),
    ...(payload.identity ? { identity: compositeIdentityKey(payload.identity) } : {}),
    appViewId: payload.appViewId,
    date: payload.date ?? null,
    expectedUpdatedAt: payload.expectedUpdatedAt ?? null,
    extraValues: normalizeStateUpdateExtraValues(payload.extraValues),
    historyMode: payload.historyMode,
    overwrite: payload.overwrite === true,
    stateValues: normalizeStateUpdateStateValues(payload.stateValues),
    subjectRecordId: payload.subjectRecordId,
    uniqueness: payload.uniqueness,
  };
}

export function isValidStateUpdateRemoteUpdatedAt(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) {
    return false;
  }

  const parsed = Date.parse(value);

  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

export function normalizeStateUpdateSyncErrorDetails(details: unknown): StateUpdateSyncErrorDetails | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return null;
  }

  const raw = details as { entityTypeId?: unknown; fields?: unknown; relationDiagnostics?: unknown };
  const legacyFields = Array.isArray(raw.fields)
    ? raw.fields.map(normalizeStateUpdateSyncErrorFieldDetails).filter((field): field is StateUpdateSyncErrorFieldDetails => Boolean(field))
    : [];
  const relationFields = normalizeRelationDiagnosticsFields(raw.relationDiagnostics);
  const fields = [...legacyFields, ...relationFields];

  if (fields.length === 0) {
    return null;
  }

  return {
    entityTypeId: typeof raw.entityTypeId === "string" ? raw.entityTypeId : null,
    fields,
  };
}

function normalizeStateUpdateSyncErrorFieldDetails(field: unknown): StateUpdateSyncErrorFieldDetails | null {
  if (!field || typeof field !== "object" || Array.isArray(field)) {
    return null;
  }

  const raw = field as Record<string, unknown>;
  const fieldId = raw.fieldId;

  if (typeof fieldId !== "string" || !fieldId.trim()) {
    return null;
  }

  return {
    expectedType: typeof raw.expectedType === "string" ? raw.expectedType : null,
    expectedValues: Array.isArray(raw.expectedValues)
      ? raw.expectedValues.filter((value): value is string => typeof value === "string")
      : undefined,
    fieldId,
    fieldLabel: typeof raw.fieldLabel === "string" ? raw.fieldLabel : null,
    fieldType: typeof raw.fieldType === "string" ? raw.fieldType : null,
    messages: Array.isArray(raw.messages)
      ? raw.messages.filter((message): message is string => typeof message === "string")
      : undefined,
    relatedEntityTypeId: typeof raw.relatedEntityTypeId === "string" ? raw.relatedEntityTypeId : null,
    relatedEntityTypeName: typeof raw.relatedEntityTypeName === "string" ? raw.relatedEntityTypeName : null,
    relationIssues: undefined,
    rejectedValue: normalizeStateUpdateDiagnosticRejectedValue(raw.rejectedValue),
    source: typeof raw.source === "string" ? raw.source : null,
    submittedRecordIds: Array.isArray(raw.submittedRecordIds)
      ? raw.submittedRecordIds.filter((value): value is string => typeof value === "string")
      : undefined,
  };
}

function normalizeRelationDiagnosticsFields(details: unknown): StateUpdateSyncErrorFieldDetails[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return [];
  }

  const raw = details as { fields?: unknown };

  if (!Array.isArray(raw.fields)) {
    return [];
  }

  return raw.fields
    .map(normalizeRelationDiagnosticsField)
    .filter((field): field is StateUpdateSyncErrorFieldDetails => Boolean(field));
}

function normalizeRelationDiagnosticsField(field: unknown): StateUpdateSyncErrorFieldDetails | null {
  if (!field || typeof field !== "object" || Array.isArray(field)) {
    return null;
  }

  const raw = field as Record<string, unknown>;
  const fieldId = raw.fieldId;

  if (typeof fieldId !== "string" || !fieldId.trim()) {
    return null;
  }

  const submittedRecordIds = Array.isArray(raw.submittedRecordIds)
    ? raw.submittedRecordIds.filter((value): value is string => typeof value === "string")
    : [];
  const relationIssues = Array.isArray(raw.issues)
    ? raw.issues.map(normalizeRelationValidationIssue).filter((issue): issue is StateUpdateRelationValidationIssue => Boolean(issue))
    : [];

  return {
    expectedType: "RELATION_TARGET_RECORD",
    fieldId,
    fieldLabel: typeof raw.fieldName === "string" ? raw.fieldName : null,
    fieldType: "RELATION",
    messages: relationIssues.length
      ? relationIssues.map((issue) => relationIssueMessage(issue.cause, issue.targetRecordId))
      : ["Causa no determinada"],
    relatedEntityTypeId: typeof raw.relatedEntityTypeId === "string" ? raw.relatedEntityTypeId : null,
    relatedEntityTypeName: typeof raw.relatedEntityTypeName === "string" ? raw.relatedEntityTypeName : null,
    relationIssues,
    rejectedValue: submittedRecordIds,
    source: "relation",
    submittedRecordIds,
  };
}

function normalizeRelationValidationIssue(issue: unknown): StateUpdateRelationValidationIssue | null {
  if (!issue || typeof issue !== "object" || Array.isArray(issue)) {
    return null;
  }

  const raw = issue as Record<string, unknown>;

  if (typeof raw.fieldId !== "string" || typeof raw.targetRecordId !== "string") {
    return null;
  }

  return {
    actualEntityTypeId: typeof raw.actualEntityTypeId === "string" ? raw.actualEntityTypeId : null,
    actualEntityTypeName: typeof raw.actualEntityTypeName === "string" ? raw.actualEntityTypeName : null,
    cause: typeof raw.cause === "string" && raw.cause.trim() ? raw.cause : "UNDETERMINED",
    fieldId: raw.fieldId,
    fieldName: typeof raw.fieldName === "string" ? raw.fieldName : null,
    relatedEntityTypeId: typeof raw.relatedEntityTypeId === "string" ? raw.relatedEntityTypeId : null,
    relatedEntityTypeName: typeof raw.relatedEntityTypeName === "string" ? raw.relatedEntityTypeName : null,
    targetRecordId: raw.targetRecordId,
  };
}

function relationIssueMessage(cause: string, targetRecordId: string) {
  const reason = cause === "UNDETERMINED" ? "Causa no determinada" : cause;

  return `${targetRecordId}: ${reason}`;
}

function normalizeStateUpdateDiagnosticRejectedValue(value: unknown): StateUpdateSyncErrorFieldDetails["rejectedValue"] {
  if (value === null || value === undefined || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeStateUpdateDiagnosticRejectedValue(item))
      .filter((item) => item === null || typeof item === "string" || typeof item === "number" || typeof item === "boolean");
  }

  return null;
}

function stateUpdateRequestedStatesMatch(
  remoteStateValues: StateUpdateCurrentFieldValue[],
  requestedStateValues: OfflineStateUpdatePayload["stateValues"],
) {
  return requestedStateValues.every((requested) =>
    remoteStateValues.some((remote) =>
      remote.fieldId === requested.fieldId &&
      JSON.stringify(normalizeStateUpdateValue(remote.value ?? remote.optionId)) ===
        JSON.stringify(normalizeStateUpdateValue(requested.value ?? requested.optionId)),
    ),
  );
}

function stateUpdateRequestedExtrasMatch(
  remoteExtraValues: Record<string, EntityRecordValue>,
  requestedExtraValues?: Record<string, EntityRecordValue>,
) {
  if (!requestedExtraValues) {
    return true;
  }

  return Object.entries(requestedExtraValues).every(([fieldId, requested]) =>
    JSON.stringify(normalizeStateUpdateValue(remoteExtraValues[fieldId])) === JSON.stringify(normalizeStateUpdateValue(requested)),
  );
}

function normalizeStateUpdateStateValues(stateValues: OfflineStateUpdatePayload["stateValues"]) {
  return (Array.isArray(stateValues) ? stateValues : [])
    .map((value) => ({
      fieldId: value.fieldId,
      optionId: value.optionId ?? null,
      value: normalizeStateUpdateValue(value.value),
    }))
    .sort((first, second) => first.fieldId.localeCompare(second.fieldId));
}

function formatOfflineStateValue(field: StateUpdateField | undefined, value: EntityRecordValue | undefined) {
  if (value === null || value === undefined) {
    return null;
  }

  if (field?.type === "BOOLEAN") {
    return value === true ? "Si" : "No";
  }

  if (Array.isArray(value) || typeof value === "object") {
    return null;
  }

  return String(value);
}

function normalizeStateUpdateExtraValues(extraValues?: Record<string, EntityRecordValue>) {
  if (!extraValues) {
    return [];
  }

  return Object.entries(extraValues)
    .map(([fieldId, value]) => [fieldId, normalizeStateUpdateValue(value)] as const)
    .sort(([first], [second]) => first.localeCompare(second));
}

function normalizeStateUpdateValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? Number(value) : value;
  }

  if (typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(normalizeStateUpdateValue);
  }

  if ("id" in value && typeof (value as { id?: unknown }).id === "string") {
    return { id: (value as { id: string }).id };
  }

  const normalizedEntries: [string, unknown][] = Object.entries(value as Record<string, unknown>)
    .map(([key, nested]) => [key, normalizeStateUpdateValue(nested)]);

  return Object.fromEntries(normalizedEntries.sort(([first], [second]) => first.localeCompare(second)));
}

function normalizeStateUpdateCurrentStateValues(current: NonNullable<StateUpdateItem["current"]>): StateUpdateCurrentFieldValue[] {
  if (Array.isArray(current.stateValues)) {
    return current.stateValues;
  }

  const states = (current as unknown as { states?: unknown }).states;

  if (!states || typeof states !== "object" || Array.isArray(states)) {
    return [];
  }

  return Object.entries(states).map(([fieldId, rawValue]) => {
    const value = rawValue && typeof rawValue === "object" && !Array.isArray(rawValue)
      ? rawValue as { label?: unknown; optionId?: unknown }
      : {};

    return {
      fieldId,
      label: typeof value.label === "string" ? value.label : null,
      optionId: typeof value.optionId === "string" ? value.optionId : null,
      value: rawValue as EntityRecordValue,
    };
  });
}

function mapRecordStatusToStateUpdate(syncStatus: CachedEntityRecord["syncStatus"]): StateUpdateSyncStatus {
  if (syncStatus === "pending_create" || syncStatus === "pending_update") {
    return "pending";
  }

  if (syncStatus === "syncing") {
    return "syncing";
  }

  if (syncStatus === "failed") {
    return "failed";
  }

  if (syncStatus === "conflict") {
    return "conflict";
  }

  return "synced";
}

function encodeStableId(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_");
}
