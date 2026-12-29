import { invalidateStateUpdateReads } from "./state-update-read-fence";
import {createSQLiteWorkQueue,sqliteWorkPriority,isIndependentSQLiteCacheRead} from "./sqlite-work-queue";

import {preserveKnownFact,isOperationalFact,independentPolicyFenceKey,independentOriginalMatchesPayload,type OperationIntegrity,type IndependentResolutionCommand,type IndependentResolutionReceipt,type IndependentIntentRead} from "./operation-integrity";
import type { RecordCreateAcknowledgement } from "./record-create-evidence";
import { assertRecordsSnapshotProof } from "./records-refresh-proof";
import { integerReplacementFields, integerResolutionFingerprint, resolvedIntegerValues, requireIntegerResolution, originalIntegerResolutionCommand, type IntegerResolutionSnapshot } from "./integer-replacement-resolution";
import { localScopeKey, localScopeKeyPrefix, fingerprintDiagnosticValue } from "./local-scope-key";
import {revisionHash} from "./revision-receipts";
import type {AttendanceCatalogScope,AttendanceCatalogState,AttendanceCatalogUpdate,AttendanceCatalogStore} from "./attendance-catalog";
import {assertOperationalCommand,OperationalCalendarError,parseOperationalCalendar} from "./operational-calendar";
import {assertCaptureAck,captureRead,asCaptureCommand,type CaptureTimeRead} from "./capture-time";
import {createClientRequestId} from "./client-request-id";
import {attendanceRepetitionMetadata} from "./attendance-repetition";
import { createRevisionReceiptStorage, type RevisionReceiptStore } from "./revision-receipt-storage";
import { relationKind } from "./relation-cardinality";
import {pinnedWorkflowWriteMetadata,workflowWriteMetadata,WorkflowWriteReviewError} from "./workflow-write-contract";
import {normalizeOfflinePreparationRunReceipt,type OfflinePreparationRunReceipt} from "./app-view-prewarm";
import {persistSubjectPresentations,hydrateSubjectPresentations,type PresentationScope} from "./subject-presentation-cache";
import type {PresentedSubject} from "./subject-presentation";
import { panelDefinitionKey, parseCoherentPanelDefinition, type PanelDefinitionScope } from "./panel-definition";
import { workflowRecordMatches, SearchComparisonError, fieldSearchComparison, type WorkflowSearchComparison } from "./search-comparison";
import { cachedWorkflowComparison, cachedWorkflowCodeSearchField, codeSearchTextMatches, CodeSearchCacheError } from "./workflow-code-search";
import { validateScheduleResolution, type CachedStateUpdateScheduleContext, type StateUpdateSchedulePolicy } from "./state-update-schedule";
import { pinnedStateUpdateScheduleMetadata, stateUpdateScheduleMetadata, stateUpdateScheduleRequest, stateUpdateSchedulesEqual, canonicalScheduleMetadata, StateUpdateScheduleReviewError } from "./state-update-schedule";
import { compositeIdentityKey } from "./state-update-identity";
import { stateUpdateV10Scope, stateUpdateRows, readStateUpdateSnapshotWindow, stateUpdateSnapshots, stateUpdateVirtualRecord, stateUpdateVirtualRecords,
  stateUpdateLogicalRemoteId, stateUpdateRemoteBinding, stateUpdateEventDate,
  persistStateUpdateProjection, persistStateUpdateAuthority, stateUpdateAuthority,
  reconcileStateUpdateProjections, rememberStateUpdateRemote, invalidateStateUpdateAuthorities,
} from "./state-update-v10-storage";
import { buildSyncAttentionProblems, type AttentionRow, type SyncAttentionProblem } from "./sync-attention";
import * as SQLite from "expo-sqlite";
import { isRejectedCreateInput, recordCreateCommand, sameCreateCommand, sameRecordOperation } from "./record-create-command";
import { revisionCanonical } from "./revision-receipts";
import { migrateLegacyAppViewsTable, migrateLegacySyncTelemetryTable } from "./sqlite-legacy-conversion";
import { getSQLiteStatementErrorDiagnostic, preserveSQLiteStatementErrors, type SQLiteStatementErrorDiagnostic } from "./sqlite-statement-errors";

import { AppNavigationCache, CachedAppViewsSnapshot, CachedContextSnapshot } from "./app-navigation-cache";
import {
  isDefinitiveStateUpdateRejection,
  buildOfflineStateValues,
  createStateUpdateLocalRecordId,
  isStateUpdateCompatibleWorkflow,
  StateUpdateLocalRecordDiagnostics,
  normalizeStateUpdateSyncErrorDetails,
  normalizeStateUpdateRecord,
  OfflineStateUpdatePayload,
  OfflineStateUpdateValues,
  usesDatedSubjectHistory,
  resolveStateUpdateClientRequestId,
  stateUpdateIntentsEqual,
  ResolveStateUpdateConflictWithLocalInput,
  DiscardStateUpdateConflictInput,
  SaveStateUpdateLocallyInput,
  SearchStateUpdateSubjectsInput,
  AttendanceDaySnapshotHydration,
  AttendanceDaySnapshotScope,
  STATE_UPDATE_OPERATION,
  INDEPENDENT_STATE_UPDATE_OPERATION,
  isStateUpdateOperation,
  StateUpdateSyncDiagnosticsTelemetry,
  StateUpdateOutboxDiagnostics,
  StateUpdateOfflineStore,
  StateUpdateRequestDiagnostics,
  StateUpdateRequestHistoryEvent,
  STATE_UPDATE_RECONNECT_RUN_HISTORY_LIMIT,
  STATE_UPDATE_REQUEST_HISTORY_LIMIT,
  StateUpdateScope,
  StateUpdateSnapshotCoverage,
  StateUpdateSnapshotCoverageInput,
  StateUpdateCurrentCoverage,
  StateUpdateCurrentCoverageScope,
  StateUpdateSessionTerminationTelemetry,
  StateUpdateSnapshotReconcileResult,
  StateUpdateVisibleErrorResolution,
  StateUpdateVisibleErrorTelemetry,
  stateUpdateRemoteItemMatchesPayload,
  stateUpdateRecordToItem,
  UpsertStateUpdateSnapshotInput,
  normalizeStateUpdateLogicalDate,
} from "./state-update-offline";
import {
  AppViewDefinitionCache,
  AppViewDefinitionStatus,
  CachedAppViewDefinition,
  PreparedAppViewDefinition,
  normalizePreparedAppViewDefinition,
  UpsertAppViewDefinitionInput,
} from "./app-view-definitions-cache";
import {
  OfflinePreparationDiagnostics,
  parseOfflinePreparationDiagnostics,
} from "./app-view-prewarm";
import { CachedEntityDefinition, EntityDefinitionCache } from "./definition-cache";
import {
  LocalDatabaseRecoverySummary,
  LocalDatabaseStorageState,
  LocalDatabaseUnavailableCause,
  LocalDatabaseUnavailableError,
  isAccessHandleBusyError,
  sanitizeLocalDatabaseErrorMessage,
} from "./local-db-recovery";
import {
  buildLocalDisplayName,
  CachedEntityRecord,
  createLocalRecordId,
  OfflineRecordPayload,
  OfflineRecordStore,
  PendingOperation,
  RecordsReconcileDiagnostics,
  RecordSyncStatus,
  RecordsSyncSummary,
  RecordOutboxConsistency,
  RecordOutboxConsistencyIssueCode,
  PreparedRecordUpdate,
  RecordUpdateCommand,
  RecordLocalIdentityConflictError,
  fingerprintRecordsScope,
  normalizeRecordValuesForPersistence,
  assertRecordsReadActive,
  RecordsReadCancelledError,
  type ReconcileRemoteRecordsSnapshotInput,
  type RecordsRefreshFence,
  type UpsertRemoteRecordsInput,
} from "./offline-records";
import { AppView, ContextResponse, EntityDefinition, EntityField, EntityRecord, EntityRecordValue, MeResponse, OpcoApi, OpcoApiError, PanelResponse, PanelAppView, ReportResponse, StateUpdateBatchResult, StateUpdateItem } from "./opco-api";
import {
  emptySyncTelemetry,
  SyncErrorCode,
  SyncErrorPhase,
  SyncPhase,
  SyncTelemetry,
  SyncTelemetryStore,
} from "./sync-telemetry";
import { RecordsSyncStore } from "../sync/records-sync";
import { StateUpdateSyncStore } from "../sync/state-update-sync";
import {
  interruptUnfinishedRecordsOpenings,
  type RecordsOpeningHistoryStore,
  type RecordsOpeningMeasurement,
  upsertRecordsOpeningHistory,
} from "./records-opening-history";

export { fingerprintDiagnosticValue } from "./local-scope-key";

// New local generation: deliberately do not import or delete the legacy database.
export const LOCAL_DATABASE_NAME = "opco-client-v10-epoch2.db";
const DATABASE_NAME = LOCAL_DATABASE_NAME;
const SCHEMA_VERSION = "10";
const SELECTED_CONTRACT_ID_KEY = "selected_contract_id";
const OFFLINE_PREPARATION_DIAGNOSTICS_KEY = "offline_preparation_diagnostics";
const ATTENDANCE_CONTEXT_SELECTION_KEY = "attendance_context_selection";
const ATTENDANCE_DAY_SNAPSHOT_HYDRATION_KEY = "attendance_day_snapshot_hydration";
const STATE_UPDATE_SNAPSHOT_COVERAGE_KEY = "state_update_snapshot_coverage";
const STATE_UPDATE_SYNC_DIAGNOSTICS_KEY = "state_update_sync_diagnostics";
const RECORDS_OPENING_HISTORY_KEY = "records_opening_history";
const SCHEMA_VERSION_KEY = "schema_version";
const GLOBAL_DATABASE_STATE_KEY = "__opcoClientLocalDatabaseState";

type CoordinatedDatabase = Omit<SQLite.SQLiteDatabase, "withTransactionAsync"> & {
  withTransactionAsync(
    task: (transaction: SQLite.SQLiteDatabase) => Promise<void>,
    diagnosticName?: SQLiteCoordinatorOperationName,
  ): Promise<void>;
};

export type SQLiteCoordinatorOperationName =
  | `transaction:${string}`
  | `${"exec" | "read" | "write"}:${string}`;

export type SQLiteCoordinatorOperationDiagnostics = {
  completedAt: string | null;
  durationMs: number;
  enqueuedAt: string;
  id: string;
  name: SQLiteCoordinatorOperationName;
  startedAt: string | null;
  status: "waiting" | "running" | "completed" | "error";
  statementError?: SQLiteStatementErrorDiagnostic;
};

export type SQLiteCoordinatorDiagnostics = {
  active: SQLiteCoordinatorOperationDiagnostics | null;
  hasDatabasePromise: boolean;
  hasMigrationPromise: boolean;
  recent: SQLiteCoordinatorOperationDiagnostics[];
  storageStatus: LocalDatabaseStorageState["status"];
  waiting: SQLiteCoordinatorOperationDiagnostics[];
  waitingByName: Partial<Record<SQLiteCoordinatorOperationName, number>>;
  waitingOmitted: number;
  waitingTotal: number;
};

type LocalDatabaseGlobalState = {
  cacheChangeListeners: Set<(change?: LocalDatabaseCacheChange) => void>;
  coordinatedDatabase: CoordinatedDatabase | null;
  coordinatorActive: SQLiteCoordinatorOperationDiagnostics | null;
  coordinatorRecent: SQLiteCoordinatorOperationDiagnostics[];
  coordinatorSequence: number;
  coordinatorWaiting: SQLiteCoordinatorOperationDiagnostics[];
  connectionOperationPromise: Promise<void> | null;
  workQueue?: ReturnType<typeof createSQLiteWorkQueue>;
  coordinatorIdleListeners?: Set<() => void>;
  closePromise: Promise<void> | null;
  database: SQLite.SQLiteDatabase | null;
  databasePromise: Promise<CoordinatedDatabase> | null;
  lifecycleCloseRegistered: boolean;
  hasReachedReady?: boolean;
  lastUnavailableError: LocalDatabaseUnavailableError | null;
  listeners: Set<() => void>;
  migrationPromise: Promise<void> | null;
  migratedSchemaVersion: string | null;
  storageState: LocalDatabaseStorageState;
};

type LocalDatabaseGlobal = typeof globalThis & {
  [GLOBAL_DATABASE_STATE_KEY]?: LocalDatabaseGlobalState;
};

export type LocalDatabase = AttendanceCatalogStore & RevisionReceiptStore & AppNavigationCache &
  AppViewDefinitionCache &
  EntityDefinitionCache &
  OfflineRecordStore &
  StateUpdateOfflineStore &
  SyncTelemetryStore &
  RecordsSyncStore &
  StateUpdateSyncStore & {
  getSubjectPresentations(scope: PresentationScope, subjects: PresentedSubject[]): Promise<PresentedSubject[]>;
  getCachedRecordBatch(input: CachedRecordBatchInput): Promise<CachedRecordBatch>;
  getAttendanceDaySnapshotHydration(input: AttendanceDaySnapshotScope): Promise<AttendanceDaySnapshotHydration | null>;
  getStateUpdateSnapshotCoverage(input: StateUpdateScope): Promise<StateUpdateSnapshotCoverage | null>;
  getOfflinePreparationCoordinatorKey(): object;
  getOfflinePreparationRunReceipt(ownerKey: string, contractId: string): Promise<OfflinePreparationRunReceipt | null>;
  setOfflinePreparationRunReceipt(ownerKey: string, contractId: string, receipt: OfflinePreparationRunReceipt): Promise<void>;
  getOfflinePreparationDiagnostics(ownerKey: string): Promise<OfflinePreparationDiagnostics | null>;
  getAttendanceContextSelection(ownerKey: string, contractId: string, appViewId: string, fieldId: string): Promise<string | null>;
  getSyncAttentionProblems(scope: { ownerKey: string; contractId: string }): Promise<SyncAttentionProblem[]>;
  getSelectedContractId(ownerKey?: string | null): Promise<string | null>;
  getPanelSnapshot(input: PanelSnapshotScope): Promise<CachedPanelSnapshot | null>;
  getCoherentPanelDefinition(input: PanelDefinitionScope): Promise<PanelAppView | null>;
  getReportSnapshot(input: ReportSnapshotScope): Promise<CachedReportSnapshot | null>;
  setAttendanceContextSelection(ownerKey: string, contractId: string, appViewId: string, fieldId: string, optionId: string | null): Promise<void>;
  markAttendanceDaySnapshotHydrated(input: AttendanceDaySnapshotScope & { refreshedAt?: string }): Promise<void>;
  markStateUpdateSnapshotCoverage(input: StateUpdateSnapshotCoverageInput): Promise<void>;
  setOfflinePreparationDiagnostics(ownerKey: string, diagnostics: OfflinePreparationDiagnostics): Promise<void>;
  setSelectedContractId(contractId: string | null, ownerKey?: string | null): Promise<void>;
  getSQLiteCoordinatorDiagnostics(): SQLiteCoordinatorDiagnostics;
  upsertPanelSnapshot(input: PanelSnapshotScope & { panel: PanelResponse; definition?: PanelAppView; syncedAt?: string; assertActive?: () => void }): Promise<void>;
  upsertReportSnapshot(input: ReportSnapshotScope & { report: ReportResponse; syncedAt?: string; assertActive?: () => void }): Promise<void>;
} & RecordsOpeningHistoryStore;

const recordsOpeningHistoryWriteQueues = new Map<string, Promise<void>>();
const recordsOpeningHistoryGenerations = new Map<string, number>();

export type ReportSnapshotScope = {
  appViewId: string;
  contractId: string;
  from?: string | null;
  ownerKey: string;
  search?: string | null;
  to?: string | null;
};

export type CachedReportSnapshot = {
  report: ReportResponse;
  syncedAt: string;
};

export type PanelSnapshotScope = {
  appViewId: string;
  configRevision?: string | null;
  contractId: string;
  datasetId: string;
  filters?: Record<string, unknown> | null;
  ownerKey: string;
  page: number;
  pageSize: number;
  search?: string | null;
};

export type CachedPanelSnapshot = {
  panel: PanelResponse;
  syncedAt: string;
};

export function getLocalDatabase(): LocalDatabase {
  return {
    getAttendanceCatalogState,
    getAttendanceCatalogDataState,
    getAttendanceCatalogLocalRevision,
    applyAttendanceCatalog,
    ...createRevisionReceiptStorage(getDatabase,{panel:panelSnapshotQueryKey,report:reportSnapshotQueryKey,attendanceDay:attendanceDaySnapshotHydrationKey,stateSnapshot:stateUpdateSnapshotCoverageKey,stateCurrent:stateUpdateCurrentCoverageKey},listCachedRecordsFromDatabase),
    clearNavigationCache,
    clearRecordsOpeningHistory,
    clearOrphanedFailedRecordNotice,
    completePendingOperation,
    completeStateUpdateOperation,
    countPendingOperations,
    createLocalRecord,
    discardFailedRecord,
    failPendingOperation,
    failStateUpdateOperation,
    getAppViews,
    getSubjectPresentations,
    getAppViewDefinition,
    getContextSnapshot,
    getCachedRecord,
    getCachedRecordBatch,
    getRecordsSyncSummary,
    getSyncAttentionProblems,
    getRecordsOpeningHistory,
    getRecordCacheStatusCounts,
    getRecordOutboxConsistency,
    getStateUpdateSummary,
    getStateUpdateOutboxDiagnostics,
    getStateUpdateSyncDiagnosticsTelemetry,
    getSyncTelemetry,
	    getEntityDefinition,
	    getAttendanceDaySnapshotHydration,
	    getStateUpdateSnapshotCoverage,
      getStateUpdateCurrentCoverage,
    getStateUpdateScheduleContext,
    getStateUpdateScheduleReviewCandidate,
    getRejectedStateUpdateCandidate,
    reviewStateUpdateSchedule,
      setStateUpdateCurrentCoverage,
	    getOfflinePreparationDiagnostics,
    getAttendanceContextSelection,
    listStateUpdateConflicts,
    getStateUpdateResolutionOutcome,
    listAppViewDefinitions,
    getSelectedContractId,
    getSQLiteCoordinatorDiagnostics,
    getPanelSnapshot,
    getCoherentPanelDefinition,
    getReportSnapshot,
    listCachedRecords,
    listFailedRecordOperations,
    listProblemRecords,
    listUniqueValidationRecords,
    listPendingOperations,
    listPendingStateUpdateOperations,
    listStateUpdateLatest,
    markPendingOperationSyncing,
    markStateUpdateOperationSyncing,
    recordStateUpdateSessionTermination,
    recordStateUpdateVisibleErrorEvent,
    markPendingOperationConflict,
    markStateUpdateOperationConflict,
    preparePendingUpdateCommand,
    readRecordRemoteUpdatedAt,
    markSyncError,
    markSyncPhase,
    markSyncPhaseCompleted,
    reconcileAppViewDefinitions,
    captureRecordsRefreshFence,
    reconcileRemoteRecordsSnapshot,
    resolveRecordConflictWithLocal,
    resolveRecordConflictWithRemote,
    retryFailedRecord,
    getIntegerResolutionSnapshot,
    resolveIntegerReplacement,
    retryFailedStateUpdateOperations,
    retryPendingOperation,
    retryStateUpdateOperation,
	    resolveStateUpdateVisibleErrorEvent,
	    markAttendanceDaySnapshotHydrated,
	    markStateUpdateSnapshotCoverage,
	    discardStateUpdateLocalChange,
    resolveStateUpdateConflictWithLocal,
    getAttendanceDailyRecords,
    saveStateUpdateLocally,
    queueIndependentResolution,
    restoreIndependentOperations,
    hasIndependentPolicyFence,
    completeIndependentResolution,
    getStateUpdateLocalCancellation,
    cancelNeverDispatchedStateUpdate,
    searchStateUpdateSubjects,
    setSelectedContractId,
    setAttendanceContextSelection,
    getOfflinePreparationCoordinatorKey: () => getLocalDatabaseGlobalState(),
    getOfflinePreparationRunReceipt,
    setOfflinePreparationRunReceipt,
    setOfflinePreparationDiagnostics,
    setStateUpdateSyncDiagnosticsTelemetry,
    updateLocalRecord,
    upsertPanelSnapshot,
    upsertAppViews,
    upsertAppViewDefinition,
    upsertReportSnapshot,
    upsertContextSnapshot,
    upsertStateUpdateSnapshot,
    upsertRemoteRecords,
    upsertRecordsOpeningMeasurement,
    upsertEntityDefinition,
  };
}

async function getDatabase() {
  const state = getLocalDatabaseGlobalState();

  if (state.lastUnavailableError?.causeCode === "CLOSE_FAILED") {
    throw state.lastUnavailableError;
  }
  if (state.closePromise) {
    await state.closePromise.catch(error => { throw state.lastUnavailableError ?? error; });
    return getDatabase();
  }

  if (state.storageState.status === "unavailable" && !state.databasePromise) {
    throw state.lastUnavailableError ?? new LocalDatabaseUnavailableError("UNKNOWN");
  }

  if (!state.databasePromise) {
    setLocalDatabaseStorageState(state, {
      destructiveRecoveryAvailable: false,
      errorCode: null,
      retryable: false,
      status: "initializing",
    });
    const nextDatabasePromise = openAndMigrate().catch((error) => {
      if (state.databasePromise === nextDatabasePromise) {
        state.database = null;
        state.databasePromise = null;
        state.migratedSchemaVersion = null;
        state.migrationPromise = null;
      }

      const unavailableError = toLocalDatabaseUnavailableError(error, "UNKNOWN");

      markLocalDatabaseUnavailable(state, unavailableError);
      throw unavailableError;
    });

    state.databasePromise = nextDatabasePromise;
  }

  return state.databasePromise;
}

async function openAndMigrate() {
  const state = getLocalDatabaseGlobalState();
  let db: SQLite.SQLiteDatabase;

  try {
    db = state.database ?? preserveSQLiteStatementErrors(await SQLite.openDatabaseAsync(DATABASE_NAME));
    registerWebDatabaseLifecycleClose(state);
  } catch (error) {
    const unavailable = toLocalDatabaseUnavailableError(error, "OPEN_FAILED");
    if (state.hasReachedReady === false && isAccessHandleBusyError(error) &&
      typeof window !== "undefined" && typeof window.location?.reload === "function") {
      unavailable.retryRequiresReload = true;
    }
    throw unavailable;
  }

  state.database = db;
  try {
    await migrateDatabaseOnce(db, state);
  } catch (error) {
    await closeDatabaseQuietly(db);
    state.database = null;
    state.migrationPromise = null;
    state.migratedSchemaVersion = null;
    throw toLocalDatabaseUnavailableError(error, "MIGRATION_FAILED");
  }

  state.lastUnavailableError = null;
  state.hasReachedReady = true;
  setLocalDatabaseStorageState(state, {
    destructiveRecoveryAvailable: false,
    errorCode: null,
    retryable: false,
    status: "ready",
  });

  state.coordinatedDatabase ??= createCoordinatedDatabase(db, state);
  return state.coordinatedDatabase;
}

async function migrateDatabaseOnce(db: SQLite.SQLiteDatabase, state = getLocalDatabaseGlobalState()) {
  if (state.migratedSchemaVersion === SCHEMA_VERSION) {
    return;
  }

  if (!state.migrationPromise) {
    state.migrationPromise = runMigrations(db)
      .then(() => {
        state.migratedSchemaVersion = SCHEMA_VERSION;
      })
      .finally(() => {
        state.migrationPromise = null;
      });
  }

  await state.migrationPromise;
}

async function runMigrations(db: SQLite.SQLiteDatabase) {
  // journal_mode must be selected outside a transaction. No facade is published
  // until this single-flight initialization commits on the same physical connection.
  await db.execAsync("PRAGMA journal_mode = WAL;");
  await db.withTransactionAsync(() => migrateSchema(db));
}

async function migrateSchema(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS app_metadata (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS entity_definitions (
      entity_type_id TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      definition_json TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      PRIMARY KEY (entity_type_id, contract_id)
    );
    CREATE TABLE IF NOT EXISTS context_snapshot (
      id TEXT PRIMARY KEY NOT NULL,
      owner_key TEXT,
      me_json TEXT NOT NULL,
      context_json TEXT NOT NULL,
      synced_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_views (
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      views_json TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      PRIMARY KEY (owner_key, contract_id)
    );
    CREATE TABLE IF NOT EXISTS app_view_definitions (
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      app_view_id TEXT NOT NULL,
      app_view_type TEXT NOT NULL,
      workflow_key TEXT,
      definition_json TEXT NOT NULL,
      last_prepared_at TEXT NOT NULL,
      status TEXT NOT NULL,
      PRIMARY KEY (owner_key, contract_id, app_view_id)
    );
    CREATE TABLE IF NOT EXISTS report_snapshots (
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      app_view_id TEXT NOT NULL,
      query_key TEXT NOT NULL,
      report_json TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      PRIMARY KEY (owner_key, contract_id, app_view_id, query_key)
    );
    CREATE TABLE IF NOT EXISTS panel_snapshots (
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      app_view_id TEXT NOT NULL,
      dataset_id TEXT NOT NULL,
      query_key TEXT NOT NULL,
      config_revision TEXT NOT NULL,
      panel_json TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      PRIMARY KEY (owner_key, contract_id, app_view_id, dataset_id, query_key, config_revision)
    );
    CREATE TABLE IF NOT EXISTS entity_records (
      local_id TEXT PRIMARY KEY NOT NULL,
      server_id TEXT,
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      entity_type_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      values_json TEXT NOT NULL,
      remote_updated_at TEXT,
      cached_at TEXT NOT NULL,
      sync_status TEXT NOT NULL,
      sync_error_code TEXT,
      sync_error_message TEXT,
      conflict_remote_values_json TEXT,
      conflict_remote_display_name TEXT,
      conflict_remote_updated_at TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS entity_records_server_identity
      ON entity_records(owner_key, contract_id, entity_type_id, server_id)
      WHERE server_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS entity_records_scope
      ON entity_records(owner_key, contract_id, entity_type_id, cached_at);
    CREATE TABLE IF NOT EXISTS pending_operations (
      id TEXT PRIMARY KEY NOT NULL,
      client_request_id TEXT NOT NULL,
      operation TEXT NOT NULL,
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      entity_type_id TEXT NOT NULL,
      local_record_id TEXT NOT NULL,
      server_record_id TEXT,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error_code TEXT,
      last_error_message TEXT,
      FOREIGN KEY(local_record_id) REFERENCES entity_records(local_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS pending_operations_create_once
      ON pending_operations(owner_key, local_record_id, operation)
      WHERE operation = 'CREATE';
    CREATE UNIQUE INDEX IF NOT EXISTS pending_operations_update_once
      ON pending_operations(owner_key, local_record_id, operation)
      WHERE operation = 'UPDATE';
    CREATE INDEX IF NOT EXISTS pending_operations_queue
      ON pending_operations(owner_key, created_at);
    CREATE TABLE IF NOT EXISTS sync_telemetry (
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      entity_type_id TEXT NOT NULL,
      sync_phase TEXT NOT NULL,
      last_sync_attempt_at TEXT,
      last_push_completed_at TEXT,
      last_full_refresh_completed_at TEXT,
      last_reconcile_completed_at TEXT,
      last_successful_sync_at TEXT,
      last_sync_error_at TEXT,
      last_sync_error_code TEXT,
      last_sync_error_phase TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner_key, contract_id, entity_type_id)
    );
  `);

  await migrateEntityRecordsTable(db);
  await migrateNavigationCacheTables(db);
  await migrateAppViewDefinitionsTable(db);
  await migrateReportSnapshotsTable(db);
  await migratePanelSnapshotsTable(db);
  await migrateSyncTelemetryTable(db);

  await db.runAsync(
    `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
    SCHEMA_VERSION_KEY,
    SCHEMA_VERSION,
  );
}

function getLocalDatabaseGlobalState() {
  const globalState = globalThis as LocalDatabaseGlobal;

  if (!globalState[GLOBAL_DATABASE_STATE_KEY]) {
    globalState[GLOBAL_DATABASE_STATE_KEY] = {
      database: null,
      databasePromise: null,
      cacheChangeListeners: new Set(),
      coordinatedDatabase: null,
      coordinatorActive: null,
      coordinatorRecent: [],
      coordinatorSequence: 0,
      coordinatorWaiting: [],
      connectionOperationPromise: null,
      closePromise: null,
      lifecycleCloseRegistered: false,
      hasReachedReady: false,
      lastUnavailableError: null,
      listeners: new Set(),
      migratedSchemaVersion: null,
      migrationPromise: null,
      storageState: {
        destructiveRecoveryAvailable: false,
        errorCode: null,
        retryable: false,
        status: "initializing",
      },
    };
  }

  return globalState[GLOBAL_DATABASE_STATE_KEY];
}

function setLocalDatabaseStorageState(state: LocalDatabaseGlobalState, storageState: LocalDatabaseStorageState) {
  if (isSameLocalDatabaseStorageState(state.storageState, storageState)) {
    return;
  }

  state.storageState = storageState;
  notifyLocalDatabaseStorageListeners(state);
}

const projectionConnections = new WeakMap<object, number>();
let projectionConnectionSequence = 0;
/** Same-connection write token, including metadata and rolled-back writes (safe over-invalidation).
 * No-op requests may reuse a projection; a new connection always starts a new identity.
 */
export async function getLocalDatabaseProjectionVersion(): Promise<string | undefined> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ changes: number }>("SELECT total_changes() AS changes");
  if (!row || !Number.isSafeInteger(row.changes) || row.changes < 0) return undefined;
  let identity = projectionConnections.get(db);
  if (identity === undefined) { identity = ++projectionConnectionSequence; projectionConnections.set(db, identity); }
  return JSON.stringify([identity, row.changes]);
}

function createCoordinatedDatabase(
  database: SQLite.SQLiteDatabase,
  state: LocalDatabaseGlobalState,
): CoordinatedDatabase {
  const coordinatedMethods = new Set(["execAsync", "getAllAsync", "getFirstAsync", "runAsync"]);

  return new Proxy(database, {
    get(target, property) {
      if (property === "withTransactionAsync") {
        return (
          task: (transaction: SQLite.SQLiteDatabase) => Promise<void>,
          diagnosticName: SQLiteCoordinatorOperationName = "transaction:unlabeled",
        ) => {
          // A caller may retain this facade across a close between two SQL calls.
          if (state.closePromise || state.lastUnavailableError?.causeCode === "CLOSE_FAILED" || state.database !== target) {
            return getDatabase().then((db) => db.withTransactionAsync(task, diagnosticName));
          }
          return enqueueDatabaseOperation(state, diagnosticName,
            () => target.withTransactionAsync(() => task(target)));
        };
      }

      const value = Reflect.get(target, property, target);

      if (typeof property === "string" && coordinatedMethods.has(property) && typeof value === "function") {
        return (...args: unknown[]) => {
          if (state.closePromise || state.lastUnavailableError?.causeCode === "CLOSE_FAILED" || state.database !== target) {
            return getDatabase().then((db) => Reflect.apply(Reflect.get(db, property), db, args));
          }
          return enqueueDatabaseOperation(state, sqliteOperationName(property, args[0], args.slice(1)),
            () => Promise.resolve(Reflect.apply(value, target, args)));
        };
      }

      return typeof value === "function" ? value.bind(target) : value;
    },
  }) as CoordinatedDatabase;
}

function enqueueDatabaseOperation<T>(
  state: LocalDatabaseGlobalState,
  name: SQLiteCoordinatorOperationName,
  operation: () => Promise<T>,
) {
  state.coordinatorSequence += 1;
  const queuedAtMs = Date.now();
  const diagnostic: SQLiteCoordinatorOperationDiagnostics = {
    completedAt: null,
    durationMs: 0,
    enqueuedAt: new Date(queuedAtMs).toISOString(),
    id: `sqlite-${state.coordinatorSequence}`,
    name,
    startedAt: null,
    status: "waiting",
  };

  state.coordinatorWaiting.push(diagnostic);
  if (!state.workQueue) {
    const previous = state.connectionOperationPromise;
    state.workQueue = createSQLiteWorkQueue();
    // A retained global may still own work from the previous module/coordinator.
    if (previous) state.workQueue.schedule(() => previous.catch(() => undefined), "barrier");
  }
  const queue = state.workQueue;
  const {result,drained} = queue.schedule(async () => {
    const startedAtMs = Date.now();

    diagnostic.startedAt = new Date(startedAtMs).toISOString();
    diagnostic.status = "running";
    state.coordinatorWaiting = state.coordinatorWaiting.filter((item) => item.id !== diagnostic.id);
    state.coordinatorActive = diagnostic;

    try {
      const value = await operation();

      completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs, "completed");
      return value;
    } catch (error) {
      const statementError = getSQLiteStatementErrorDiagnostic(error);
      if (statementError) diagnostic.statementError = statementError;
      completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs, "error");
      throw error;
    }
  },sqliteWorkPriority(name));

  state.connectionOperationPromise = drained;

  void drained.finally(() => {
    if (state.connectionOperationPromise === drained) {
      state.connectionOperationPromise = null;
      // Drain completion is outside the SQL critical section. A subsequent
      // admission supersedes this drain and must prevent a premature idle signal.
      if (!state.coordinatorActive && state.coordinatorWaiting.length === 0) {
        for (const listener of [...(state.coordinatorIdleListeners ?? [])]) {
          try { listener(); } catch { /* observers cannot break SQLite progress */ }
        }
      }
    }
  });
  return result;
}

function completeSQLiteCoordinatorOperation(
  state: LocalDatabaseGlobalState,
  diagnostic: SQLiteCoordinatorOperationDiagnostics,
  startedAtMs: number,
  status: "completed" | "error",
) {
  const completedAtMs = Date.now();

  diagnostic.completedAt = new Date(completedAtMs).toISOString();
  diagnostic.durationMs = Math.max(0, completedAtMs - startedAtMs);
  diagnostic.status = status;
  if (state.coordinatorActive?.id === diagnostic.id) state.coordinatorActive = null;
  state.coordinatorRecent = [...state.coordinatorRecent, { ...diagnostic }].slice(-20);
}

function sqliteOperationName(method: string, sql: unknown, bindings: readonly unknown[] = []): SQLiteCoordinatorOperationName {
  if (method.startsWith("get") && isIndependentSQLiteCacheRead(sql, bindings)) return "read:cache_projection";
  const verb = method === "execAsync" ? "exec" : method.startsWith("get") ? "read" : "write";

  return `${verb}:${sqliteStatementTarget(sql)}`;
}

function sqliteStatementTarget(sql: unknown) {
  if (typeof sql !== "string") return "unknown";
  const normalized = sql.replace(/\s+/g, " ").trim().toLowerCase();
  const match = normalized.match(/(?:from|into|update|table(?: if not exists)?)\s+([a-z_]+)/);

  if (match?.[1]) return match[1];
  if (normalized.startsWith("pragma ")) return "pragma";
  return "schema";
}

function getSQLiteCoordinatorDiagnostics(): SQLiteCoordinatorDiagnostics {
  const state = getLocalDatabaseGlobalState();
  const now = Date.now();
  const waitingSampleSize = 10;
  const current = (item: SQLiteCoordinatorOperationDiagnostics) => ({
    ...item,
    durationMs: item.startedAt ? Math.max(0, now - Date.parse(item.startedAt)) : Math.max(0, now - Date.parse(item.enqueuedAt)),
  });

  return {
    active: state.coordinatorActive ? current(state.coordinatorActive) : null,
    hasDatabasePromise: Boolean(state.databasePromise),
    hasMigrationPromise: Boolean(state.migrationPromise),
    recent: state.coordinatorRecent.map((item) => ({ ...item, ...(item.statementError ? {
      statementError: { primary: { ...item.statementError.primary }, secondary: item.statementError.secondary.map((error) => ({ ...error })) },
    } : {}) })),
    storageStatus: state.storageState.status,
    waiting: state.coordinatorWaiting.slice(0, waitingSampleSize).map(current),
    waitingByName: state.coordinatorWaiting.reduce<Partial<Record<SQLiteCoordinatorOperationName, number>>>((counts, item) => {
      counts[item.name] = (counts[item.name] ?? 0) + 1;
      return counts;
    }, {}),
    waitingOmitted: Math.max(0, state.coordinatorWaiting.length - waitingSampleSize),
    waitingTotal: state.coordinatorWaiting.length,
  };
}

function isSameLocalDatabaseStorageState(current: LocalDatabaseStorageState, next: LocalDatabaseStorageState) {
  return current.status === next.status && current.errorCode === next.errorCode && current.retryable === next.retryable &&
    current.destructiveRecoveryAvailable === next.destructiveRecoveryAvailable &&
    ("retryRequiresReload" in current ? current.retryRequiresReload : false) === ("retryRequiresReload" in next ? next.retryRequiresReload : false) &&
    ("cause" in current ? current.cause : null) === ("cause" in next ? next.cause : null) &&
    ("technicalMessage" in current ? current.technicalMessage : null) === ("technicalMessage" in next ? next.technicalMessage : null);
}

function notifyLocalDatabaseStorageListeners(state = getLocalDatabaseGlobalState()) {
  for (const listener of state.listeners) {
    listener();
  }
}

export type LocalDatabaseCacheChange = {
  kind: "navigation" | "definition" | "coverage" | "records" | "sync" | "reset";
  ownerKey?: string;
  contractId?: string;
};
type CacheChangeScope = { ownerKey: string; contractId: string; kinds?: readonly LocalDatabaseCacheChange["kind"][] };

function notifyLocalDatabaseCacheChangeListeners(change: LocalDatabaseCacheChange) {
  for (const listener of getLocalDatabaseGlobalState().cacheChangeListeners) {
    listener(change);
  }
}

function markLocalDatabaseUnavailable(state: LocalDatabaseGlobalState, error: LocalDatabaseUnavailableError) {
  state.lastUnavailableError = error;
  setLocalDatabaseStorageState(state, {
    cause: error.causeCode,
    destructiveRecoveryAvailable: error.destructiveRecoveryAvailable && error.causeCode !== "ACCESS_HANDLE_BUSY" && error.causeCode !== "CLOSE_FAILED",
    errorCode: "SQLITE_UNAVAILABLE",
    technicalMessage: error.causeCode === "CLOSE_FAILED" ? "SQLITE_CLOSE_OUTCOME_UNCONFIRMED" : sanitizeLocalDatabaseErrorMessage(error.originalError),
    ...(error.retryRequiresReload && (state.hasReachedReady === false || error.causeCode === "CLOSE_FAILED")
      ? { retryRequiresReload: true as const } : {}),
    retryable: true,
    status: "unavailable",
  });
}

async function closeDatabaseQuietly(db: SQLite.SQLiteDatabase) {
  try {
    await db.closeAsync();
  } catch {
    // Recovery must keep moving even when the underlying handle is already gone.
  }
}

function toLocalDatabaseUnavailableError(
  error: unknown,
  fallbackCause: LocalDatabaseUnavailableCause,
): LocalDatabaseUnavailableError {
  if (error instanceof LocalDatabaseUnavailableError) {
    return error;
  }

  return new LocalDatabaseUnavailableError(classifyLocalDatabaseFailureCause(error, fallbackCause), error);
}

function classifyLocalDatabaseFailureCause(
  error: unknown,
  fallbackCause: LocalDatabaseUnavailableCause,
): LocalDatabaseUnavailableCause {
  if (isAccessHandleBusyError(error)) {
    return "ACCESS_HANDLE_BUSY";
  }

  const message = error instanceof Error ? error.message.toLocaleLowerCase("en-US") : "";

  if (message.includes("corrupt") || message.includes("malformed") || message.includes("not a database")) {
    return "CORRUPTION_SUSPECTED";
  }

  if (
    message.includes("opfs") ||
    message.includes("access handle") ||
    message.includes("quota") ||
    message.includes("storage") ||
    message.includes("sharedarraybuffer") ||
    message.includes("cross-origin")
  ) {
    return "STORAGE_UNAVAILABLE";
  }

  return fallbackCause;
}

/** Non-destructive close. Only work already admitted to the coordinator drains here. */
export function closeLocalDatabase(): Promise<void> {
  return closeDatabaseConnection();
}

/** Explicit version reload only: the existing close fence drains admitted work and
 * stays installed until navigation. No reset, write replay or second connection. */
export function reloadApplicationAfterLocalWrites(reload: () => void): Promise<void> {
  return closeDatabaseConnection(async () => { reload(); });
}

function closeDatabaseConnection(afterClose?: () => Promise<void>): Promise<void> {
  const state = getLocalDatabaseGlobalState();
  if (state.lastUnavailableError?.causeCode === "CLOSE_FAILED") {
    return Promise.reject(state.lastUnavailableError);
  }
  if (state.closePromise) {
    return afterClose ? state.closePromise.then(() => closeDatabaseConnection(afterClose)) : state.closePromise;
  }
  const opening = state.databasePromise;
  // Install the fence before waiting for initialization or admitting the close.
  const closing = Promise.resolve().then(async () => {
    // Initialization owns disposal of a handle whose migration failed.
    if (opening) await opening.catch(() => undefined);
    const database = state.database;
    if (database) {
      await enqueueDatabaseOperation(state, "exec:close", async () => {
        try {
          await database.closeAsync();
        } catch (error) {
          // A rejection does not prove whether the physical handle was released.
          // Quarantine it until a new runtime, instead of probing/replaying SQL or
          // opening a competing connection in this worker.
          const unavailable = new LocalDatabaseUnavailableError("CLOSE_FAILED", error);
          unavailable.destructiveRecoveryAvailable = false;
          if (typeof window !== "undefined" && typeof window.location?.reload === "function") {
            unavailable.retryRequiresReload = true;
          }
          markLocalDatabaseUnavailable(state, unavailable);
          throw error;
        }
        state.database = null;
        state.databasePromise = null;
        state.coordinatedDatabase = null;
        state.migrationPromise = null;
        state.migratedSchemaVersion = null;
      });
    }
    // Explicitly confirmed recovery keeps the same fence until deletion finishes.
    await afterClose?.();
  });
  const completed = closing.finally(() => {
    if (state.closePromise === completed) state.closePromise = null;
  });
  state.closePromise = completed;
  return completed;
}

function registerWebDatabaseLifecycleClose(state: LocalDatabaseGlobalState) {
  if (state.lifecycleCloseRegistered || typeof window === "undefined") return;
  window.addEventListener("pagehide", (event: PageTransitionEvent) => {
    // BFCache suspends this runtime; it must retain its connection and queue.
    if (event.persisted) return;
    // Best effort only. Browser termination may prevent this promise from completing.
    void closeLocalDatabase().catch(() => undefined);
  });
  // beforeunload is cancelable: it must never dispose the live database.
  state.lifecycleCloseRegistered = true;
}

export function __resetLocalDatabaseForTests() {
  const globalState = globalThis as LocalDatabaseGlobal;

  delete globalState[GLOBAL_DATABASE_STATE_KEY];
}

export function __getLocalDatabaseDebugStateForTests() {
  const state = getLocalDatabaseGlobalState();

  return {
    hasDatabase: Boolean(state.database),
    hasDatabasePromise: Boolean(state.databasePromise),
    hasClosePromise: Boolean(state.closePromise),
    hasMigrationPromise: Boolean(state.migrationPromise),
    lastUnavailableCause: state.lastUnavailableError?.causeCode ?? null,
    migratedSchemaVersion: state.migratedSchemaVersion,
    storageState: state.storageState,
  };
}

export function getLocalDatabaseStorageState() {
  return getLocalDatabaseGlobalState().storageState;
}

/** One notification per completed drain, including failed SQL. No polling and
 * no callback inside a transaction. Retained singleton state supports Fast Refresh. */
export function subscribeSQLiteCoordinatorIdle(listener: () => void) {
  const state = getLocalDatabaseGlobalState();
  const listeners = state.coordinatorIdleListeners ??= new Set();
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function subscribeLocalDatabaseStorageState(listener: () => void) {
  const state = getLocalDatabaseGlobalState();

  state.listeners.add(listener);

  return () => {
    state.listeners.delete(listener);
  };
}

export function subscribeLocalDatabaseCacheChanges(listener: () => void, scope?: CacheChangeScope) {
  const state = getLocalDatabaseGlobalState();
  // Keep the existing channel and legacy unfiltered subscribers. A notification
  // never certifies coverage; it only invalidates readers of the committed data.
  const scoped = (change?: LocalDatabaseCacheChange) => {
    if (!scope || !change || change.kind === "reset" ||
      ((!change.ownerKey || change.ownerKey === scope.ownerKey) &&
       (!change.contractId || change.contractId === scope.contractId) &&
       (!scope.kinds || scope.kinds.includes(change.kind)))) listener();
  };
  state.cacheChangeListeners.add(scoped);
  return () => { state.cacheChangeListeners.delete(scoped); };
}

export async function retryLocalDatabaseInitialization() {
  const state = getLocalDatabaseGlobalState();
  if (state.lastUnavailableError?.causeCode === "CLOSE_FAILED") throw state.lastUnavailableError;
  if (state.closePromise) await state.closePromise.catch(error => { throw state.lastUnavailableError ?? error; });
  // Another explicit retry (or a normal caller) may already be opening the singleton.
  // Never discard that promise or its operation queue while it is in use.
  if (state.storageState.status !== "unavailable" && state.databasePromise) {
    await state.databasePromise;
    return state.database!;
  }

  state.databasePromise = null;
  state.coordinatedDatabase = null;
  state.connectionOperationPromise = null;
  state.migrationPromise = null;
  state.migratedSchemaVersion = null;
  state.lastUnavailableError = null;
  setLocalDatabaseStorageState(state, {
    destructiveRecoveryAvailable: false,
    errorCode: null,
    retryable: false,
    status: "initializing",
  });

  await getDatabase();
  return state.database!;
}

export async function getLocalDatabaseRecoverySummary(): Promise<LocalDatabaseRecoverySummary> {
  let db: SQLite.SQLiteDatabase | null = null;
  let shouldClose = false;

  try {
    const state = getLocalDatabaseGlobalState();

    if (state.closePromise) await state.closePromise;
    if (state.lastUnavailableError?.causeCode === "CLOSE_FAILED") return emptyLocalDatabaseRecoverySummary(false);
    if (state.storageState.status !== "unavailable" || state.databasePromise) {
      db = await getDatabase();
    } else {
      // Only failed initialization requires the private, read-only recovery handle.
      db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      shouldClose = true;
    }

    const rows = await db.getAllAsync<{ sync_status: RecordSyncStatus; total: number }>(
      `
        SELECT sync_status, COUNT(*) AS total
        FROM entity_records
        WHERE sync_status IN ('pending_create', 'pending_update', 'failed', 'conflict')
        GROUP BY sync_status
      `,
    );
    const count = (status: RecordSyncStatus) =>
      rows.filter((row) => row.sync_status === status).reduce((total, row) => total + row.total, 0);
    const summary = {
      canCount: true,
      conflictCount: count("conflict"),
      failedCount: count("failed"),
      pendingCreateCount: count("pending_create"),
      pendingUpdateCount: count("pending_update"),
      totalAtRiskCount: 0,
    };

    return {
      ...summary,
      totalAtRiskCount: summary.pendingCreateCount + summary.pendingUpdateCount + summary.failedCount + summary.conflictCount,
    };
  } catch {
    return emptyLocalDatabaseRecoverySummary(false);
  } finally {
    if (shouldClose && db) {
      await closeDatabaseQuietly(db);
    }
  }
}

export async function resetLocalDatabaseAfterConfirmation({ confirmed }: { confirmed: boolean }) {
  if (!confirmed) {
    throw new Error("Local database reset requires explicit confirmation.");
  }

  const state = getLocalDatabaseGlobalState();

  try {
    await closeDatabaseConnection(async () => {
      await SQLite.deleteDatabaseAsync(DATABASE_NAME);
      state.lastUnavailableError = null;
      setLocalDatabaseStorageState(state, {
        destructiveRecoveryAvailable: false,
        errorCode: null,
        retryable: false,
        status: "initializing",
      });
    });

    return await getDatabase();
  } catch (error) {
    const unavailableError = toLocalDatabaseUnavailableError(error, "STORAGE_UNAVAILABLE");

    markLocalDatabaseUnavailable(state, unavailableError);
    throw unavailableError;
  }
}

function emptyLocalDatabaseRecoverySummary(canCount: boolean): LocalDatabaseRecoverySummary {
  return {
    canCount,
    conflictCount: 0,
    failedCount: 0,
    pendingCreateCount: 0,
    pendingUpdateCount: 0,
    totalAtRiskCount: 0,
  };
}

async function migrateEntityRecordsTable(db: SQLite.SQLiteDatabase) {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(entity_records)`);
  const columnNames = new Set(columns.map((column) => column.name));

  if (!columnNames.has("remote_updated_at")) {
    await db.execAsync(`ALTER TABLE entity_records ADD COLUMN remote_updated_at TEXT`);
  }

  if (!columnNames.has("conflict_remote_values_json")) {
    await db.execAsync(`ALTER TABLE entity_records ADD COLUMN conflict_remote_values_json TEXT`);
  }

  if (!columnNames.has("conflict_remote_display_name")) {
    await db.execAsync(`ALTER TABLE entity_records ADD COLUMN conflict_remote_display_name TEXT`);
  }

  if (!columnNames.has("conflict_remote_updated_at")) {
    await db.execAsync(`ALTER TABLE entity_records ADD COLUMN conflict_remote_updated_at TEXT`);
  }

  if (columnNames.has("updated_at_remote")) {
    await db.execAsync(`
      UPDATE entity_records
      SET remote_updated_at = COALESCE(remote_updated_at, updated_at_remote)
      WHERE remote_updated_at IS NULL AND updated_at_remote IS NOT NULL
    `);
  }
}

async function migrateNavigationCacheTables(db: SQLite.SQLiteDatabase) {
  const contextColumns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(context_snapshot)`);
  const contextColumnNames = new Set(contextColumns.map((column) => column.name));

  if (!contextColumnNames.has("owner_key")) {
    await db.execAsync(`ALTER TABLE context_snapshot ADD COLUMN owner_key TEXT`);
  }

  await migrateLegacyAppViewsTable(db);
}

async function migrateAppViewDefinitionsTable(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS app_view_definitions (
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      app_view_id TEXT NOT NULL,
      app_view_type TEXT NOT NULL,
      workflow_key TEXT,
      definition_json TEXT NOT NULL,
      last_prepared_at TEXT NOT NULL,
      status TEXT NOT NULL,
      PRIMARY KEY (owner_key, contract_id, app_view_id)
    );
  `);
}

async function migrateReportSnapshotsTable(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS report_snapshots (
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      app_view_id TEXT NOT NULL,
      query_key TEXT NOT NULL,
      report_json TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      PRIMARY KEY (owner_key, contract_id, app_view_id, query_key)
    );
  `);
}

async function migratePanelSnapshotsTable(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS panel_snapshots (
      owner_key TEXT NOT NULL,
      contract_id TEXT NOT NULL,
      app_view_id TEXT NOT NULL,
      dataset_id TEXT NOT NULL,
      query_key TEXT NOT NULL,
      config_revision TEXT NOT NULL,
      panel_json TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      PRIMARY KEY (owner_key, contract_id, app_view_id, dataset_id, query_key, config_revision)
    );
  `);
}

async function migrateSyncTelemetryTable(db: SQLite.SQLiteDatabase) {
  await migrateLegacySyncTelemetryTable(db);
}

async function upsertContextSnapshot(
  ownerKey: string,
  me: MeResponse,
  context: ContextResponse,
  syncedAt: string,
) {
  const db = await getDatabase();

  await db.runAsync(
    `
      INSERT OR REPLACE INTO context_snapshot (id, owner_key, me_json, context_json, synced_at)
      VALUES (?, ?, ?, ?, ?)
    `,
    ownerKey,
    ownerKey,
    JSON.stringify(me),
    JSON.stringify(context),
    syncedAt,
  );
}

async function getContextSnapshot(ownerKey: string): Promise<CachedContextSnapshot | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    context_json: string;
    me_json: string;
    owner_key: string | null;
    synced_at: string;
  }>(
    `
      SELECT owner_key, me_json, context_json, synced_at
      FROM context_snapshot
      WHERE id = ?
      LIMIT 1
    `,
    ownerKey,
  );

  if (!row) {
    return null;
  }

  return {
    context: JSON.parse(row.context_json) as ContextResponse,
    me: JSON.parse(row.me_json) as MeResponse,
    ownerKey: row.owner_key ?? ownerKey,
    syncedAt: row.synced_at,
  };
}

async function upsertAppViews(ownerKey: string, contractId: string, views: AppView[], syncedAt: string) {
  const db = await getDatabase();

  await db.runAsync(
    `
      INSERT INTO app_views (owner_key, contract_id, views_json, synced_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(owner_key, contract_id)
      DO UPDATE SET views_json = excluded.views_json, synced_at = excluded.synced_at
    `,
    ownerKey,
    contractId,
    JSON.stringify(views),
    syncedAt,
  );
  notifyLocalDatabaseCacheChangeListeners({ kind: "navigation", ownerKey, contractId });
}

async function getAppViews(ownerKey: string, contractId: string): Promise<CachedAppViewsSnapshot | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ synced_at: string; views_json: string }>(
    `
      SELECT views_json, synced_at
      FROM app_views
      WHERE owner_key = ? AND contract_id = ?
      LIMIT 1
    `,
    ownerKey,
    contractId,
  );

  if (!row) {
    return null;
  }

  const views=JSON.parse(row.views_json) as AppView[];
  const prefix="independent_policy_fence:"+JSON.stringify([ownerKey,contractId]).slice(0,-1)+",";
  const fences=await db.getAllAsync<{value:string}>("SELECT value FROM app_metadata WHERE substr(key,1,?)=?",prefix.length,prefix);
  const known=fences.map(fence=>JSON.parse(fence.value) as AppView);
  return {syncedAt:row.synced_at,views:views.map(view=>preserveKnownFact(view,known.find(prior=>prior.id===view.id)))};
}

async function upsertReportSnapshot({
  appViewId,
  assertActive,
  contractId,
  from,
  ownerKey,
  report,
  search,
  syncedAt = new Date().toISOString(),
  to,
}: ReportSnapshotScope & { report: ReportResponse; syncedAt?: string; assertActive?: () => void }) {
  const db = await getDatabase();

  await db.withTransactionAsync(async transaction => {
  assertActive?.();
  await transaction.runAsync(
    `
      INSERT INTO report_snapshots (owner_key, contract_id, app_view_id, query_key, report_json, synced_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(owner_key, contract_id, app_view_id, query_key)
      DO UPDATE SET report_json = excluded.report_json, synced_at = excluded.synced_at
    `,
    ownerKey,
    contractId,
    appViewId,
    reportSnapshotQueryKey({ from, search, to }),
    JSON.stringify(report),
    syncedAt,
  );

  assertActive?.();
  }, "transaction:report-snapshot");

  notifyLocalDatabaseCacheChangeListeners({ kind: "coverage", ownerKey, contractId });
}

async function getReportSnapshot({
  appViewId,
  contractId,
  from,
  ownerKey,
  search,
  to,
}: ReportSnapshotScope): Promise<CachedReportSnapshot | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ report_json: string; synced_at: string }>(
    `
      SELECT report_json, synced_at
      FROM report_snapshots
      WHERE owner_key = ? AND contract_id = ? AND app_view_id = ? AND query_key = ?
      LIMIT 1
    `,
    ownerKey,
    contractId,
    appViewId,
    reportSnapshotQueryKey({ from, search, to }),
  );

  if (!row) {
    return null;
  }

  return {
    report: JSON.parse(row.report_json) as ReportResponse,
    syncedAt: row.synced_at,
  };
}

async function upsertPanelSnapshot({
  appViewId,
  assertActive,
  configRevision,
  contractId,
  datasetId,
  definition,
  filters,
  ownerKey,
  page,
  pageSize,
  panel,
  search,
  syncedAt = new Date().toISOString(),
}: PanelSnapshotScope & { panel: PanelResponse; definition?: PanelAppView; syncedAt?: string; assertActive?: () => void }) {
  const db = await getDatabase();
  const revision = configRevision || panel.configRevision;
  if (definition && (definition.id !== appViewId || definition.type !== "PANEL" || definition.configRevision !== revision)) {
    throw new Error("PANEL_DEFINITION_INVALID");
  }

  // Check inside the shared coordinator, not before waiting for its queue. A retired
  // read that loses its scope while INSERT is pending rolls back before another writer.
  await db.withTransactionAsync(async (transaction) => {
    assertActive?.();
    await transaction.runAsync(
      `
        INSERT INTO panel_snapshots (owner_key, contract_id, app_view_id, dataset_id, query_key, config_revision, panel_json, synced_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(owner_key, contract_id, app_view_id, dataset_id, query_key, config_revision)
        DO UPDATE SET panel_json = excluded.panel_json, synced_at = excluded.synced_at
      `,
      ownerKey,
      contractId,
      appViewId,
      datasetId,
      panelSnapshotQueryKey({ filters, page, pageSize, search }),
      revision,
      JSON.stringify(panel),
      syncedAt,
    );
    if (definition) {
      await transaction.runAsync("INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)",
        panelDefinitionKey({ ownerKey, contractId, appViewId }), JSON.stringify({ version: 1, appView: definition }));
    }
    assertActive?.();
  }, "transaction:panel-snapshot");

  notifyLocalDatabaseCacheChangeListeners({ kind: "definition", ownerKey, contractId });
}

async function getCoherentPanelDefinition(scope: PanelDefinitionScope): Promise<PanelAppView | null> {
  const db = await getDatabase();
  const receipt = await db.getFirstAsync<{ value: string }>("SELECT value FROM app_metadata WHERE key = ?", panelDefinitionKey(scope));
  if (!receipt) return null;
  const definition = parseCoherentPanelDefinition(receipt.value, scope.appViewId);
  if (!definition) return null;
  const persisted = await db.getFirstAsync("SELECT 1 FROM panel_snapshots WHERE owner_key = ? AND contract_id = ? AND app_view_id = ? AND config_revision = ? LIMIT 1",
    scope.ownerKey, scope.contractId, scope.appViewId, definition.configRevision!);
  return persisted ? definition : null;
}

async function getPanelSnapshot({
  appViewId,
  configRevision,
  contractId,
  datasetId,
  filters,
  ownerKey,
  page,
  pageSize,
  search,
}: PanelSnapshotScope): Promise<CachedPanelSnapshot | null> {
  const db = await getDatabase();
  const params = [
    ownerKey,
    contractId,
    appViewId,
    datasetId,
    panelSnapshotQueryKey({ filters, page, pageSize, search }),
  ];
  const revisionClause = configRevision?.trim() ? "AND config_revision = ?" : "";

  if (configRevision?.trim()) {
    params.push(configRevision.trim());
  }

  const row = await db.getFirstAsync<{ panel_json: string; synced_at: string }>(
    `
      SELECT panel_json, synced_at
      FROM panel_snapshots
      WHERE owner_key = ? AND contract_id = ? AND app_view_id = ? AND dataset_id = ? AND query_key = ?
      ${revisionClause}
      ORDER BY synced_at DESC
      LIMIT 1
    `,
    ...params,
  );

  if (!row) {
    return null;
  }

  return {
    panel: JSON.parse(row.panel_json) as PanelResponse,
    syncedAt: row.synced_at,
  };
}

function reportSnapshotQueryKey({ from, search, to }: Pick<ReportSnapshotScope, "from" | "search" | "to">) {
  return JSON.stringify({
    from: from || "",
    search: search?.trim() || "",
    to: to || "",
  });
}

function panelSnapshotQueryKey({
  filters,
  page,
  pageSize,
  search,
}: Pick<PanelSnapshotScope, "filters" | "page" | "pageSize" | "search">) {
  return JSON.stringify({
    filters: stableSnapshotValue(filters ?? {}),
    page,
    pageSize,
    search: search?.trim() || "",
  });
}

function stableSnapshotValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stableSnapshotValue);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, stableSnapshotValue(item)]),
    );
  }

  return value ?? null;
}

async function clearNavigationCache() {
  const db = await getDatabase();

  await db.runAsync(`DELETE FROM context_snapshot`);
  await db.runAsync(`DELETE FROM app_views`);
  await db.runAsync(`DELETE FROM app_view_definitions`);
  await db.runAsync(`DELETE FROM panel_snapshots`);
  await db.runAsync(`DELETE FROM report_snapshots`);
  notifyLocalDatabaseCacheChangeListeners({ kind: "reset" });
}

async function upsertAppViewDefinition({
  appViewId,
  appViewType,
  contractId,
  definition,
  lastPreparedAt,
  ownerKey,
  status,
  workflowKey = null,
}: UpsertAppViewDefinitionInput) {
  const db = await getDatabase();
  let normalizedDefinition = normalizePreparedAppViewDefinition(definition);

  if(normalizedDefinition.kind==="state-update"){
    const key=independentPolicyFenceKey(ownerKey,contractId,appViewId);
    const prior=await db.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",key);
    if(prior){const view=JSON.parse(prior.value) as AppView;normalizedDefinition={...normalizedDefinition,appView:preserveKnownFact(normalizedDefinition.appView,view)};}
    if(isOperationalFact(normalizedDefinition.appView.config))await db.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",key,JSON.stringify(normalizedDefinition.appView));
    else if(normalizedDefinition.appView.type==="WORKFLOW"&&(normalizedDefinition.appView.config.operationIntegrity as OperationIntegrity|undefined)?.semantics==="STATE")await db.runAsync("DELETE FROM app_metadata WHERE key=?",key);
  }
  await db.runAsync(
    `
      INSERT INTO app_view_definitions (
        owner_key,
        contract_id,
        app_view_id,
        app_view_type,
        workflow_key,
        definition_json,
        last_prepared_at,
        status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(owner_key, contract_id, app_view_id)
      DO UPDATE SET
        app_view_type = excluded.app_view_type,
        workflow_key = excluded.workflow_key,
        definition_json = excluded.definition_json,
        last_prepared_at = excluded.last_prepared_at,
        status = excluded.status
    `,
    ownerKey,
    contractId,
    appViewId,
    appViewType,
    workflowKey,
    JSON.stringify(normalizedDefinition),
    lastPreparedAt,
    normalizedDefinition.kind === "error" ? "error" : status,
  );
  notifyLocalDatabaseCacheChangeListeners({ kind: "definition", ownerKey, contractId });
}

async function getAppViewDefinition(
  ownerKey: string,
  contractId: string,
  appViewId: string,
  transaction?: SQLite.SQLiteDatabase,
): Promise<CachedAppViewDefinition | null> {
  const db = transaction ?? await getDatabase();
  const row = await db.getFirstAsync<AppViewDefinitionRow>(
    `
      SELECT *
      FROM app_view_definitions
      WHERE owner_key = ? AND contract_id = ? AND app_view_id = ?
      LIMIT 1
    `,
    ownerKey,
    contractId,
    appViewId,
  );

  return row ? mapAppViewDefinitionRow(row) : null;
}

async function listAppViewDefinitions(ownerKey: string, contractId: string): Promise<CachedAppViewDefinition[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AppViewDefinitionRow>(
    `
      SELECT *
      FROM app_view_definitions
      WHERE owner_key = ? AND contract_id = ?
      ORDER BY last_prepared_at DESC
    `,
    ownerKey,
    contractId,
  );

  return rows.map(mapAppViewDefinitionRow);
}

async function reconcileAppViewDefinitions(ownerKey: string, contractId: string, assignedAppViewIds: string[]) {
  const db = await getDatabase();

  if (assignedAppViewIds.length === 0) {
    await db.runAsync(
      `DELETE FROM app_view_definitions WHERE owner_key = ? AND contract_id = ?`,
      ownerKey,
      contractId,
    );
    notifyLocalDatabaseCacheChangeListeners({ kind: "definition", ownerKey, contractId });
    return;
  }

  const placeholders = assignedAppViewIds.map(() => "?").join(", ");

  await db.runAsync(
    `
      DELETE FROM app_view_definitions
      WHERE owner_key = ?
        AND contract_id = ?
        AND app_view_id NOT IN (${placeholders})
    `,
    ownerKey,
    contractId,
    ...assignedAppViewIds,
  );
  notifyLocalDatabaseCacheChangeListeners({ kind: "definition", ownerKey, contractId });
}

function recordRefreshFingerprint(row: EntityRecordRow) {
  return JSON.stringify([row.server_id, row.remote_updated_at, row.cached_at, row.sync_status, row.values_json, row.display_name]);
}
function recordsRefreshGenerationKey(input: {ownerKey:string;contractId:string;entityTypeId:string}) {
  return "records_refresh_generation:v1:" + JSON.stringify([input.ownerKey,input.contractId,input.entityTypeId]);
}
async function captureRecordsRefreshFence(input: {ownerKey:string;contractId:string;entityTypeId:string;isActive?:()=>boolean}): Promise<RecordsRefreshFence> {
  const db = await getDatabase();
  let fence!: RecordsRefreshFence;
  await db.withTransactionAsync(async tx => {
    assertRecordsReadActive(input.isActive);
    const rows = await tx.getAllAsync<EntityRecordRow>("SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=?",input.ownerKey,input.contractId,input.entityTypeId);
    fence = {generation:createLocalRecordId(),rows:Object.fromEntries(rows.map(row => [row.local_id,recordRefreshFingerprint(row)]))};
    await tx.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",recordsRefreshGenerationKey(input),fence.generation);
    assertRecordsReadActive(input.isActive);
  },"transaction:records-refresh-fence");
  return fence;
}

type PreparedRemoteRecord = {record:EntityRecord;valuesJson:string};
function prepareRemoteRecordsForUpsert(records: readonly EntityRecord[]): PreparedRemoteRecord[] {
  return records.map(record => {
    const valuesJson = JSON.stringify(record.values);
    return {record:{...record,values:JSON.parse(valuesJson)},valuesJson};
  });
}
type RecordsUpsertReadWindow = {
  byServerId:Map<string,EntityRecordRow>;
  visited:Set<string>;
  pendingLocalIds:Set<string>;
};
async function upsertRemoteRecords(input: UpsertRemoteRecordsInput) {
  const prepared = prepareRemoteRecordsForUpsert(input.records);
  const frozenInput = {...input,records:prepared.map(item=>item.record)};
  const db = await getDatabase();
  await db.withTransactionAsync(tx => upsertRemoteRecordsInTransaction(tx,frozenInput,undefined,prepared), "transaction:records-upsert-remote");
}
async function upsertRemoteRecordsInTransaction(db: SQLite.SQLiteDatabase, {
  cachedAt = new Date().toISOString(), contractId,entityTypeId,ownerKey,
}: UpsertRemoteRecordsInput, fence: RecordsRefreshFence|undefined, prepared: readonly PreparedRemoteRecord[], readWindow?: RecordsUpsertReadWindow) {
  const transaction = db;
  for (const {record,valuesJson} of prepared) {
      // This proof belongs only to the current transaction and is consumed once.
      // Repeated IDs must observe preceding writes/conflicts and version guards.
      const fromWindow = readWindow !== undefined && !readWindow.visited.has(record.id);
      const existing = fromWindow ? readWindow!.byServerId.get(record.id) ?? null : await transaction.getFirstAsync<EntityRecordRow>(
        `SELECT * FROM entity_records WHERE owner_key = ? AND contract_id = ? AND entity_type_id = ? AND server_id = ? LIMIT 1`,
        ownerKey,contractId,entityTypeId,record.id,
      );
      readWindow?.visited.add(record.id);

      if (existing && fence && fence.rows[existing.local_id] !== recordRefreshFingerprint(existing)) continue;
      if (existing?.remote_updated_at && Date.parse(existing.remote_updated_at) > Date.parse(record.updatedAt)) continue;

      if (
        existing?.sync_status === "pending_update" &&
        hasRemoteVersionChanged(existing.remote_updated_at, record.updatedAt)
      ) {
        const pendingUpdate = await transaction.getFirstAsync<{
          payload_json: string;
        }>(
          `
            SELECT payload_json
            FROM pending_operations
            WHERE owner_key = ?
              AND contract_id = ?
              AND entity_type_id = ?
              AND local_record_id = ?
              AND operation = 'UPDATE'
            LIMIT 1
          `,
          ownerKey,
          contractId,
          entityTypeId,
          existing.local_id,
        );
        const sentCommand = pendingUpdate
          ? readRecordUpdateCommand(
              JSON.parse(pendingUpdate.payload_json) as OfflineRecordPayload,
            )
          : null;

        if (sentCommand) continue;

        await markRecordConflict(transaction, {
          localRecordId: existing.local_id,
          remoteRecord: record,
          syncErrorCode: "REMOTE_VERSION_CHANGED",
          syncErrorMessage:
            "Este registro cambio en Opco mientras tenias modificaciones locales pendientes.",
        });
        continue;
      }

      if (existing && existing.sync_status !== "synced") continue;
      if (existing && (fromWindow ? readWindow!.pendingLocalIds.has(existing.local_id) :
        await transaction.getFirstAsync("SELECT 1 FROM pending_operations WHERE local_record_id=? LIMIT 1",existing.local_id))) continue;



      const write = await transaction.runAsync(
        `
        INSERT INTO entity_records (
          local_id,
          server_id,
          owner_key,
          contract_id,
          entity_type_id,
          display_name,
          values_json,
          remote_updated_at,
          cached_at,
          sync_status,
          sync_error_code,
          sync_error_message,
          conflict_remote_values_json,
          conflict_remote_display_name,
          conflict_remote_updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', NULL, NULL, NULL, NULL, NULL)
        ON CONFLICT(local_id)
        DO UPDATE SET
          server_id = excluded.server_id,
          display_name = excluded.display_name,
          values_json = excluded.values_json,
          remote_updated_at = excluded.remote_updated_at,
          cached_at = excluded.cached_at,
          sync_status = CASE
            WHEN entity_records.sync_status = 'synced' THEN 'synced'
            ELSE entity_records.sync_status
          END,
          sync_error_code = CASE
            WHEN entity_records.sync_status = 'synced' THEN NULL
            ELSE entity_records.sync_error_code
          END,
          sync_error_message = CASE
            WHEN entity_records.sync_status = 'synced' THEN NULL
            ELSE entity_records.sync_error_message
          END,
          conflict_remote_values_json = CASE
            WHEN entity_records.sync_status = 'synced' THEN NULL
            ELSE entity_records.conflict_remote_values_json
          END,
          conflict_remote_display_name = CASE
            WHEN entity_records.sync_status = 'synced' THEN NULL
            ELSE entity_records.conflict_remote_display_name
          END,
          conflict_remote_updated_at = CASE
            WHEN entity_records.sync_status = 'synced' THEN NULL
            ELSE entity_records.conflict_remote_updated_at
      END
        WHERE entity_records.owner_key = excluded.owner_key
          AND entity_records.contract_id = excluded.contract_id
          AND entity_records.entity_type_id = excluded.entity_type_id
      `,
        existing?.local_id ??
          createRemoteRecordLocalId({
            contractId,
            entityTypeId,
            ownerKey,
            serverId: record.id,
          }),
        record.id,
        ownerKey,
        contractId,
        entityTypeId,
        record.displayName,
        valuesJson,
        record.updatedAt,
        cachedAt,
      );
      assertScopedRecordWrite(write);
  }
}

function assertScopedRecordWrite(write: SQLite.SQLiteRunResult) {
  if (write.changes === 0) {
    throw new Error("LOCAL_RECORD_SCOPE_CONFLICT: No se modificó el registro porque su identidad local pertenece a otro ámbito.");
  }
}

function createRemoteRecordLocalId({
  contractId,
  entityTypeId,
  ownerKey,
  serverId,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
  serverId: string;
}) {
  return localScopeKey("remote-record", [ownerKey, contractId, entityTypeId, serverId]);
}

async function reconcileRemoteRecordsSnapshot(input: ReconcileRemoteRecordsSnapshotInput) {
  const {ownerKey,contractId,entityTypeId,proof,fence,isActive} = input;
  assertRecordsReadActive(isActive);
  const prepared = prepareRemoteRecordsForUpsert(input.records);
  const records = prepared.map(item=>item.record);
  const frozenInput = {...input,records};
  const db = await getDatabase();
  let diagnostics!: RecordsReconcileDiagnostics;
  await db.withTransactionAsync(async tx => {
    assertRecordsReadActive(isActive);
    if (proof) assertRecordsSnapshotProof(proof,{ownerKey,contractId,entityTypeId},records);
    if (fence) {
      const active = await tx.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",recordsRefreshGenerationKey(frozenInput));
      if (active?.value !== fence.generation) throw new RecordsReadCancelledError();
    }
    const before = await tx.getAllAsync<EntityRecordRow>("SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=?",ownerKey,contractId,entityTypeId);
    // Capture pending protection in the same transaction, including inconsistent
    // cross-scope pending references: the original per-row guard matched local ID alone.
    const pending = await tx.getAllAsync<{local_record_id:string}>(`SELECT p.local_record_id
      FROM pending_operations p INNER JOIN entity_records r ON r.local_id=p.local_record_id
      WHERE r.owner_key=? AND r.contract_id=? AND r.entity_type_id=?`,ownerKey,contractId,entityTypeId);
    const readWindow:RecordsUpsertReadWindow = {byServerId:new Map(before.filter(row=>row.server_id).map(row=>[row.server_id!,row])),
      visited:new Set(),pendingLocalIds:new Set(pending.map(row=>row.local_record_id))};
    await upsertRemoteRecordsInTransaction(tx,frozenInput,fence,prepared,readWindow);
    const afterUpsert = await getRecordCacheStatusCountsFromDatabase(tx,frozenInput);
    const seen = new Set(records.map(record => record.id));
    // Unverified and partial callers may hydrate, but never authorize deletion.
    if (proof && fence) for (const row of before) {
      if (row.sync_status !== "synced" || (row.server_id && seen.has(row.server_id)) || fence.rows[row.local_id] !== recordRefreshFingerprint(row)) continue;
      // Pending work is protected even if its projection status is inconsistent.
      await tx.runAsync(`DELETE FROM entity_records WHERE local_id=? AND sync_status='synced'
        AND NOT EXISTS (SELECT 1 FROM pending_operations WHERE local_record_id=entity_records.local_id)`,row.local_id);
    }
    assertRecordsReadActive(isActive);
    const afterReconcile = await getRecordCacheStatusCountsFromDatabase(tx,frozenInput);
    assertRecordsReadActive(isActive);
    const scope = fingerprintRecordsScope(frozenInput);
    diagnostics = {afterUpsert,afterReconcile,reconcileScope:scope,writeScope:scope};
  }, "transaction:records-reconcile-snapshot");
  return diagnostics;
}

async function listCachedRecords(input:Parameters<typeof listCachedRecordsFromDatabase>[1]) {
  return listCachedRecordsFromDatabase(await getDatabase(),input);
}

/** Same query/projection, also usable by the receipt inspector under its existing transaction. */
async function listCachedRecordsFromDatabase(db:SQLite.SQLiteDatabase,{
  contractId,
  direction,
  entityTypeId,
  fieldIdHasValue,
  fields = [],
  ownerKey,
  page = 1,
  pageSize = 25,
  search,
  searchFieldKey,
  workflowComparison,
  workflowSearchFieldId,
  sort,
}: {
  contractId: string;
  direction?: "asc" | "desc";
  entityTypeId: string;
  fieldIdHasValue?: string;
  fields?: EntityField[];
  ownerKey: string;
  page?: number;
  pageSize?: number;
  search?: string;
  searchFieldKey?: string;
  workflowComparison?: WorkflowSearchComparison;
  workflowSearchFieldId?: string;
  sort?: `field:${string}` | `fieldId:${string}` | "displayName" | "updatedAt";
}) {
  const rows = await db.getAllAsync<EntityRecordRow>(
    `
      SELECT *
      FROM entity_records
      WHERE owner_key = ? AND contract_id = ? AND entity_type_id = ?
      ORDER BY cached_at DESC, display_name ASC
    `,
    ownerKey,
    contractId,
    entityTypeId,
  );
  const normalizedSearch = search?.trim().toLocaleLowerCase("es-CL") ?? "";
  const fieldById = new Map(fields.map((field) => [field.id, field]));
  const fieldKeyHasValue = fieldIdHasValue ? fieldById.get(fieldIdHasValue)?.key : undefined;
  const filtered = rows.filter(row => !JSON.parse(row.values_json).__opcoStateUpdateIntent).map(mapRecordRow).filter((record) => {
    if (fieldIdHasValue && !fieldKeyHasValue) {
      return false;
    }

    if (fieldKeyHasValue && !hasCachedRecordValue(record.values[fieldKeyHasValue])) {
      return false;
    }

    if(workflowComparison && search?.trim())return workflowRecordMatches(record,search,workflowComparison,workflowSearchFieldId);

    if (searchFieldKey) {
      if (!Object.prototype.hasOwnProperty.call(record.values, searchFieldKey)) throw new CodeSearchCacheError();
      return codeSearchTextMatches(record.values[searchFieldKey], search ?? "");
    }

    if (!normalizedSearch) {
      return true;
    }

    return (
      record.displayName.toLocaleLowerCase("es-CL").includes(normalizedSearch) ||
      JSON.stringify(record.values).toLocaleLowerCase("es-CL").includes(normalizedSearch)
    );
  });
  const sorted = sortCachedRecords({
    direction,
    fieldById,
    records: filtered,
    sort,
  });
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const offset = (page - 1) * pageSize;

  return {
    fromCache: true,
    offline: false,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
    },
    records: sorted.slice(offset, offset + pageSize),
  };
}

async function listUniqueValidationRecords({
  contractId,
  entityTypeId,
  ownerKey,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
}) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<EntityRecordRow>(
    `
      SELECT *
      FROM entity_records
      WHERE owner_key = ?
        AND contract_id = ?
        AND entity_type_id = ?
        AND sync_status IN ('synced', 'pending_create', 'pending_update', 'syncing', 'failed', 'conflict')
      ORDER BY cached_at DESC, display_name ASC
    `,
    ownerKey,
    contractId,
    entityTypeId,
  );

  return rows.filter(row => !JSON.parse(row.values_json).__opcoStateUpdateIntent).map(mapRecordRow);
}

function hasCachedRecordValue(value: EntityRecordValue | undefined) {
  if (value === undefined || value === null) {
    return false;
  }

  if (typeof value === "string") {
    return value.trim().length > 0;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return true;
}

function sortCachedRecords({
  direction = "desc",
  fieldById,
  records,
  sort,
}: {
  direction?: "asc" | "desc";
  fieldById: Map<string, EntityField>;
  records: CachedEntityRecord[];
  sort?: `field:${string}` | `fieldId:${string}` | "displayName" | "updatedAt";
}) {
  const multiplier = direction === "asc" ? 1 : -1;

  if (sort === "displayName") {
    return [...records].sort((left, right) =>
      multiplier * left.displayName.localeCompare(right.displayName, "es-CL") || left.id.localeCompare(right.id),
    );
  }

  if (sort === "updatedAt") {
    return [...records].sort((left, right) =>
      multiplier * left.updatedAt.localeCompare(right.updatedAt) ||
      left.displayName.localeCompare(right.displayName, "es-CL") ||
      left.id.localeCompare(right.id),
    );
  }

  const fieldId = sort?.startsWith("fieldId:")
    ? sort.slice("fieldId:".length)
    : sort?.startsWith("field:")
      ? sort.slice("field:".length)
      : "";
  const fieldKey = fieldById.get(fieldId)?.key;

  if (!fieldKey) {
    return records;
  }

  return [...records].sort((left, right) => {
    const leftValue = sortableCachedValue(left.values[fieldKey]);
    const rightValue = sortableCachedValue(right.values[fieldKey]);

    if (leftValue === "" && rightValue !== "") return 1;
    if (leftValue !== "" && rightValue === "") return -1;

    return multiplier * leftValue.localeCompare(rightValue, "es-CL", { numeric: true }) ||
      left.displayName.localeCompare(right.displayName, "es-CL") ||
      left.id.localeCompare(right.id);
  });
}

function sortableCachedValue(value: EntityRecordValue | undefined) {
  if (!hasCachedRecordValue(value)) {
    return "";
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
}

export type CachedRecordBatchInput = { ownerKey: string; contractId: string; entityTypeId: string; appViewId: string; date?: string; identity?: import("./opco-api").CompositeStateIdentity; recordIds: readonly string[] };
export type CachedRecordBatch = { scoped: Map<string, Awaited<ReturnType<typeof getCachedRecord>>>; physical: Map<string, Awaited<ReturnType<typeof getCachedRecord>>> };
type CachedRecordReadView = {
  db: SQLite.SQLiteDatabase;
  input: CachedRecordBatchInput;
  scope: Awaited<ReturnType<typeof stateUpdateV10Scope>>;
  physical: EntityRecordRow[];
  pending: EntityRecordRow[];
  projections: Awaited<ReturnType<typeof stateUpdateSnapshots>>;
  physicalById: Map<string, EntityRecordRow[]>;
  pendingById: Map<string, EntityRecordRow[]>;
  projectionsById: Map<string, Awaited<ReturnType<typeof stateUpdateSnapshots>>[number]>;
  virtual?: Map<string, EntityRecordRow | null>;
};
/** One read-only transaction view, never a cache shared with another transaction,
 * write, ACK or render. Reuse the ordinary resolver and all of its scope guards. */
async function getCachedRecordBatch(input: CachedRecordBatchInput): Promise<CachedRecordBatch> {
  const db = await getDatabase();
  const result: CachedRecordBatch = { scoped: new Map(), physical: new Map() };
  if (!input.recordIds.length) return result;
  await db.withTransactionAsync(async tx => {
    const scope = await stateUpdateV10Scope(tx, { ...input, targetEntityTypeId: input.entityTypeId });
    const physical = await tx.getAllAsync<EntityRecordRow>(
      "SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=?", input.ownerKey, input.contractId, input.entityTypeId);
    const pending = (await stateUpdateRows(tx, scope)).filter(row => row.sync_status !== "synced");
    const projections = await stateUpdateSnapshots(tx, scope);
    const physicalById = new Map<string, EntityRecordRow[]>(), pendingById = new Map<string, EntityRecordRow[]>();
    const projectionsById = new Map<string, typeof projections[number]>();
    for (const row of physical) for (const id of new Set([row.local_id, row.server_id])) {
      if (id !== null) { const found = physicalById.get(id) ?? []; found.push(row); physicalById.set(id, found); }
    }
    for (const row of pending) for (const id of new Set([row.local_id, stateUpdateLogicalRemoteId(row)])) {
      if (id !== null) { const found = pendingById.get(id) ?? []; found.push(row); pendingById.set(id, found); }
    }
    // First matching alias wins, exactly as the ordinary reader's Array.find.
    for (const projection of projections) for (const id of new Set([projection.row.local_id, stateUpdateLogicalRemoteId(projection.row)])) {
      if (id !== null && !projectionsById.has(id)) projectionsById.set(id, projection);
    }
    const view: CachedRecordReadView = { db: tx, input, scope, physical, pending, projections, physicalById, pendingById, projectionsById };
    for (const recordId of new Set(input.recordIds)) {
      const record = await getCachedRecordFromDatabase(tx, { ...input, recordId }, view);
      result.scoped.set(recordId, record);
    }
    const physicalIds = [...new Set([...result.scoped].map(([id, record]) => record?.localId ?? id))];
    view.virtual = await stateUpdateVirtualRecords(tx, { ...input, recordIds: physicalIds.filter(id => !physicalById.has(id)) });
    for (const recordId of physicalIds) result.physical.set(recordId,
      await getCachedRecordFromDatabase(tx, {ownerKey: input.ownerKey, contractId: input.contractId, entityTypeId: input.entityTypeId, recordId}, view));
  }, "transaction:attendance-presentation");
  return result;
}

async function getCachedRecord(input: { contractId: string; entityTypeId: string; ownerKey: string; recordId: string; appViewId?: string; date?: string; identity?: import("./opco-api").CompositeStateIdentity }) {
  const db = await getDatabase();
  return getCachedRecordFromDatabase(db, input);
}
async function getCachedRecordFromDatabase(db: SQLite.SQLiteDatabase, input: {
  contractId: string; entityTypeId: string; ownerKey: string; recordId: string; appViewId?: string; date?: string; identity?: import("./opco-api").CompositeStateIdentity;
}, readView?: CachedRecordReadView) {
  const { ownerKey, contractId, entityTypeId, recordId } = input;
  const view = readView?.db === db && readView.input.ownerKey === ownerKey && readView.input.contractId === contractId && readView.input.entityTypeId === entityTypeId ? readView : undefined;
  const matches = view ? (view.physicalById.get(recordId) ?? []) : undefined;
  // Preserve the original SQL selection for an ambiguous physical alias.
  const row = matches?.length === 1 ? matches[0] : matches?.length === 0 ? null : await db.getFirstAsync<EntityRecordRow>(`SELECT * FROM entity_records
    WHERE owner_key = ? AND contract_id = ? AND entity_type_id = ? AND (local_id = ? OR server_id = ?) LIMIT 1`,
    ownerKey, contractId, entityTypeId, recordId, recordId);
  if (input.appViewId) {
    const scopedView = view && view.input.appViewId === input.appViewId && normalizeStateUpdateLogicalDate(view.input.date) === normalizeStateUpdateLogicalDate(input.date) && compositeIdentityKey(view.input.identity) === compositeIdentityKey(input.identity) ? view : undefined;
    const scope = scopedView?.scope ?? await stateUpdateV10Scope(db, { ...input, appViewId: input.appViewId, targetEntityTypeId: entityTypeId });
    const matchesDate = (values: OfflineStateUpdateValues) =>
      ((scope.uniqueness !== "subject-date" && scope.uniqueness !== "subject-date-fields" && !values.identity) || !input.date ||
        normalizeStateUpdateLogicalDate(values.date) === normalizeStateUpdateLogicalDate(input.date));
    const matchesIdentity = (values: OfflineStateUpdateValues) =>
      scope.uniqueness !== "subject-date-fields" && !values.identity && !scope.identity ||
      !!scope.identity && compositeIdentityKey(values.identity) === compositeIdentityKey(scope.identity);
    const pending = (scopedView ? (scopedView.pendingById.get(recordId) ?? []) : await stateUpdateRows(db, scope)).find(r => r.sync_status !== "synced" &&
      (r.local_id === recordId || stateUpdateLogicalRemoteId(r) === recordId) &&
      matchesDate(JSON.parse(r.values_json)) && matchesIdentity(JSON.parse(r.values_json)));
    if (pending) return mapStateUpdateStorageRow(pending);
    const v = row ? JSON.parse(row.values_json) : null;
    const owns = v?.appViewId === input.appViewId && matchesDate(v) && matchesIdentity(v) &&
      (row?.local_id === recordId || (row && stateUpdateLogicalRemoteId(row) === recordId));
    if (row && owns && row.sync_status !== "synced") return mapStateUpdateStorageRow(row);
    const projection = scopedView ? scopedView.projectionsById.get(recordId) : (await stateUpdateSnapshots(db, scope)).find(p => p.row.local_id === recordId || stateUpdateLogicalRemoteId(p.row) === recordId);
    if (projection && matchesDate(JSON.parse(projection.row.values_json))) return mapStateUpdateStorageRow(projection.row);
    return row && owns ? mapStateUpdateStorageRow(row) : null;
  }
  if (row) return JSON.parse(row.values_json).__opcoStateUpdateRemote ? mapStateUpdateStorageRow(row) : mapRecordRow(row);
  const projection = view?.virtual?.has(recordId) ? view.virtual.get(recordId) : await stateUpdateVirtualRecord(db, input);
  return projection ? mapStateUpdateStorageRow(projection) : null;
}

async function createLocalRecord({
  clientRequestId = createLocalRecordId(),
  contractId,
  entityTypeId,
  fields = [],
  localId = createLocalRecordId(),
  ownerKey,
  values,
}: {
  clientRequestId?: string;
  contractId: string;
  entityTypeId: string;
  fields?: EntityField[];
  localId?: string;
  ownerKey: string;
  values: Record<string, EntityRecordValue>;
}) {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const displayName = buildLocalDisplayName(values);
  const payloadValues = normalizeRecordValuesForPersistence(fields, values);

  await db.withTransactionAsync(async (transaction) => {
    await transaction.runAsync(
      `
        INSERT INTO entity_records (
          local_id,
          server_id,
          owner_key,
          contract_id,
          entity_type_id,
          display_name,
          values_json,
          cached_at,
          sync_status
        )
        VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 'pending_create')
      `,
      localId,
      ownerKey,
      contractId,
      entityTypeId,
      displayName,
      JSON.stringify(values),
      now,
    );

    await upsertPendingOperationInTransaction(transaction, {
      clientRequestId,
      contractId,
      entityTypeId,
      localRecordId: localId,
      operation: "CREATE",
      ownerKey,
      payload: {
        clientRequestId,
        intentId: createLocalRecordId(),
        values: payloadValues,
      },
      serverRecordId: null,
      timestamp: now,
    });
  }, "transaction:records-create");

  const record = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId: localId });

  if (!record) {
    throw new Error("No fue posible leer el registro local creado.");
  }

  return record;
}

async function getIntegerResolutionSnapshot(input: {ownerKey:string;contractId:string;entityTypeId:string;recordId:string}): Promise<IntegerResolutionSnapshot|null> {
  const db = await getDatabase();
  const record = await getCachedRecordFromDatabase(db,input);
  if (!record) return null;
  const row = await db.getFirstAsync<PendingOperationRow>(
    "SELECT * FROM pending_operations WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND local_record_id=? AND operation IN ('CREATE','UPDATE') LIMIT 1",
    input.ownerKey,input.contractId,input.entityTypeId,record.localId);
  return row ? {operation:mapPendingOperationRow(row),record} : null;
}

async function resolveIntegerReplacement(input: {ownerKey:string;contractId:string;entityTypeId:string;recordId:string;
  snapshot:IntegerResolutionSnapshot;definition:EntityDefinition;choices:Record<string,string>;isActive():boolean}) {
  const db=await getDatabase();
  const original=input.snapshot.operation;
  const originalCommand=originalIntegerResolutionCommand(input.snapshot);
  const values=resolvedIntegerValues(input.snapshot,input.definition,input.choices);
  const resolvedFields=requireIntegerResolution(input.snapshot,input.definition);
  if(original.ownerKey!==input.ownerKey || original.contractId!==input.contractId || original.entityTypeId!==input.entityTypeId)throw new Error("La operación no corresponde a este contexto.");
  await db.withTransactionAsync(async tx=>{
    const current=await readPendingOperationInTransaction(tx,original.id);
    const record=await getCachedRecordFromDatabase(tx,input);
    if(!input.isActive() || !current || !record || integerResolutionFingerprint(current)!==integerResolutionFingerprint(original) ||
      integerResolutionFingerprint(record)!==integerResolutionFingerprint(input.snapshot.record))throw new Error("La operación cambió. Vuelve a revisarla; no se modificó el pendiente.");
    const newRequestId=createClientRequestId(),now=new Date().toISOString();
    const trace={version:1,at:now,originalOperation:original,originalCommand,replacementClientRequestId:newRequestId,
      decisions:resolvedFields.map(p=>({sourceFieldId:p.source.id,targetFieldId:p.target.id,value:values[p.target.key]}))};
    await tx.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?)",localScopeKey("integer-replacement-resolution",[input.ownerKey,input.contractId,input.entityTypeId,originalCommand.clientRequestId,newRequestId]),JSON.stringify(trace));
    await tx.runAsync("UPDATE pending_operations SET client_request_id=?,payload_json=?,attempts=0,last_error_code=NULL,last_error_message=NULL,updated_at=? WHERE id=? AND client_request_id=?",
      newRequestId,JSON.stringify({values,intentId:newRequestId,replacementOf:originalCommand.clientRequestId}),now,original.id,original.clientRequestId);
    await tx.runAsync("UPDATE entity_records SET values_json=?,sync_status=?,sync_error_code=NULL,sync_error_message=NULL,remote_updated_at=COALESCE(conflict_remote_updated_at,remote_updated_at),conflict_remote_values_json=NULL,conflict_remote_display_name=NULL,conflict_remote_updated_at=NULL WHERE local_id=? AND owner_key=?",
      JSON.stringify({...record.values,...values,...Object.fromEntries(resolvedFields.map(p=>[p.source.key,undefined]))}), original.operation==='CREATE'?'pending_create':'pending_update',record.localId,input.ownerKey);
    if(!input.isActive())throw new Error("El contexto cambió. Se conservó el pendiente original.");
  },"transaction:records-integer-replacement-resolution");
  return (await getCachedRecord(input))!;
}

async function updateLocalRecord({
  contractId,
  entityTypeId,
  fields = [],
  ownerKey,
  recordId,
  values,
}: {
  contractId: string;
  entityTypeId: string;
  fields?: EntityField[];
  ownerKey: string;
  recordId: string;
  values: Record<string, EntityRecordValue>;
}) {
  const db = await getDatabase();
  await db.withTransactionAsync(async (transaction) => {
    const existing = await getCachedRecordFromDatabase(transaction, { contractId, entityTypeId, ownerKey, recordId });

    if (!existing) {
      throw new Error("No se encontro el registro local para editar.");
    }

    const now = new Date().toISOString();
    const nextValues = {
      ...existing.values,
      ...values,
    };
    const payloadValues = normalizeRecordValuesForPersistence(fields, nextValues);
    const createOperation = await transaction.getFirstAsync<PendingOperationRow>(
      `
        SELECT *
        FROM pending_operations
        WHERE owner_key = ? AND local_record_id = ? AND operation = 'CREATE'
        AND contract_id = ? AND entity_type_id = ?
        LIMIT 1
      `,
      ownerKey,
      existing.localId,
      contractId,
      entityTypeId,
    );
    const replacements = integerReplacementFields({id:entityTypeId,fields} as EntityDefinition);
    const rejectedPayload = createOperation ? JSON.parse(createOperation.payload_json) as OfflineRecordPayload : null;
    const ordinaryValidationRejected = createOperation?.last_error_code === "INVALID_FIELD_VALUE" && rejectedPayload?.lastErrorHttpStatus === 400 &&
      !replacements.some(p=>Object.hasOwn(rejectedPayload.values,p.source.key));
    if (createOperation && (replacements.length || rejectedPayload?.replacementOf) && createOperation.attempts>0 && !ordinaryValidationRejected) {
      throw new Error("Esta cantidad requiere revisar el resultado del envío original antes de cambiarla. Usa la revisión de cantidades; el pendiente se conserva.");
    }
    const currentCreate = createOperation ? mapPendingOperationRow(createOperation) : null;
    const createPayload = currentCreate?.payload as OfflineRecordPayload | undefined;
    if (currentCreate && createPayload && Object.hasOwn(createPayload, "sentCreateCommand")) recordCreateCommand(currentCreate);
    if (currentCreate && currentCreate.attempts > 0 && !createPayload?.sentCreateCommand && !isRejectedCreateInput(currentCreate)) {
      throw new Error("No se conserva el contenido del envío anterior. Revisa su sincronización antes de modificarlo; el pendiente no cambió.");
    }
    const nextStatus: RecordSyncStatus = createOperation ? "pending_create" : "pending_update";

    await transaction.runAsync(
      `
        UPDATE entity_records
        SET display_name = ?,
            values_json = ?,
            cached_at = ?,
            sync_status = ?,
            sync_error_code = NULL,
            sync_error_message = NULL,
            conflict_remote_values_json = NULL,
            conflict_remote_display_name = NULL,
            conflict_remote_updated_at = NULL
        WHERE local_id = ?
      `,
      buildLocalDisplayName(nextValues),
      JSON.stringify(nextValues),
      now,
      nextStatus,
      existing.localId,
    );

    if (createOperation) {
      const nextPayload: OfflineRecordPayload = {
        ...createPayload,
        clientRequestId: createOperation.client_request_id,
        intentId: createLocalRecordId(),
        values: payloadValues,
      };
      delete nextPayload.lastErrorDetails;
      delete nextPayload.lastErrorHttpStatus;
      delete nextPayload.integerReplacementRejected;
      if (currentCreate && isRejectedCreateInput(currentCreate)) delete nextPayload.sentCreateCommand;
      await transaction.runAsync(
        `
          UPDATE pending_operations
          SET payload_json = ?,
              updated_at = ?,
              attempts = ?,
              last_error_code = NULL,
              last_error_message = NULL
          WHERE id = ?
        `,
        JSON.stringify(nextPayload),
        now,
        currentCreate && isRejectedCreateInput(currentCreate) ? 0 : createOperation.attempts,
        createOperation.id,
      );
      return;
    }

    if (!existing.serverId) {
      throw new Error("No se puede sincronizar UPDATE sin server_id.");
    }

    await upsertPendingOperationInTransaction(transaction, {
      clientRequestId: createLocalRecordId(),
      contractId,
      entityTypeId,
      localRecordId: existing.localId,
      operation: "UPDATE",
      ownerKey,
      payload: {
        intentId: createLocalRecordId(),
        values: payloadValues,
      },
      serverRecordId: existing.serverId,
      timestamp: now,
    });
  }, "transaction:records-update");

  const record = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId });

  if (!record) {
    throw new Error("No fue posible leer el registro local actualizado.");
  }

  return record;
}

async function listPendingOperations(ownerKey: string) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PendingOperationRow>(
    `
      SELECT pending_operations.*
      FROM pending_operations
      INNER JOIN entity_records ON entity_records.local_id = pending_operations.local_record_id
      WHERE pending_operations.owner_key = ?
        AND entity_records.sync_status IN ('pending_create', 'pending_update', 'syncing')
        AND pending_operations.operation IN ('CREATE', 'UPDATE')
      ORDER BY
        pending_operations.local_record_id ASC,
        CASE pending_operations.operation WHEN 'CREATE' THEN 0 ELSE 1 END ASC,
        pending_operations.created_at ASC
    `,
    ownerKey,
  );

  return rows.map(mapPendingOperationRow);
}

async function countPendingOperations(ownerKey: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ total: number }>(
    `
      SELECT COUNT(*) AS total
      FROM pending_operations
      INNER JOIN entity_records ON entity_records.local_id = pending_operations.local_record_id
      WHERE pending_operations.owner_key = ?
        AND (
          entity_records.sync_status IN ('pending_create', 'pending_update')
          OR (pending_operations.operation IN ('CREATE', 'UPDATE') AND entity_records.sync_status = 'syncing')
        )
    `,
    ownerKey,
  );

  return row?.total ?? 0;
}

async function getSyncAttentionProblems(scope: { ownerKey: string; contractId: string }) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<AttentionRow>(`
    SELECT r.owner_key, r.contract_id, r.entity_type_id, r.local_id, r.display_name,
      r.values_json, r.sync_status, p.payload_json, p.operation
    FROM entity_records r
    LEFT JOIN pending_operations p ON p.owner_key = r.owner_key AND p.contract_id = r.contract_id
      AND p.entity_type_id = r.entity_type_id AND p.local_record_id = r.local_id
    WHERE r.owner_key = ? AND r.contract_id = ? AND r.sync_status != 'synced'
    UNION ALL
    SELECT p.owner_key, p.contract_id, p.entity_type_id, p.local_record_id AS local_id, NULL AS display_name,
      NULL AS values_json, CASE WHEN p.last_error_code = 'CONFLICT' THEN 'conflict'
        WHEN p.last_error_code IS NOT NULL THEN 'failed' ELSE 'pending_create' END AS sync_status,
      p.payload_json, p.operation
    FROM pending_operations p
    WHERE p.owner_key = ? AND p.contract_id = ? AND NOT EXISTS (
      SELECT 1 FROM entity_records r WHERE r.owner_key = p.owner_key AND r.contract_id = p.contract_id
        AND r.entity_type_id = p.entity_type_id AND r.local_id = p.local_record_id)
  `, scope.ownerKey, scope.contractId, scope.ownerKey, scope.contractId);
  const cached = await db.getAllAsync<{ definition_json: string }>(
    `SELECT definition_json FROM app_view_definitions WHERE owner_key = ? AND contract_id = ? AND status != 'error'`,
    scope.ownerKey, scope.contractId);
  const definitions = cached.flatMap(row => {
    try { const definition = JSON.parse(row.definition_json); return definition.appView ? [definition.appView] : []; }
    catch { return []; }
  });
  return buildSyncAttentionProblems(rows, definitions, scope);
}

async function getRecordsSyncSummary({
  contractId,
  ownerKey,
}: {
  contractId: string;
  ownerKey: string;
}): Promise<RecordsSyncSummary> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ sync_status: RecordSyncStatus; total: number }>(
    `
      SELECT sync_status, COUNT(*) AS total
      FROM entity_records
      WHERE owner_key = ?
        AND contract_id = ?
        AND sync_status IN ('pending_create', 'pending_update', 'syncing', 'failed', 'conflict')
      GROUP BY sync_status
    `,
    ownerKey,
    contractId,
  );
  const count = (statuses: RecordSyncStatus[]) =>
    rows
      .filter((row) => statuses.includes(row.sync_status))
      .reduce((total, row) => total + row.total, 0);

  return {
    conflictCount: count(["conflict"]),
    failedCount: count(["failed"]),
    pendingCount: count(["pending_create", "pending_update"]),
    syncingCount: count(["syncing"]),
  };
}

async function listFailedRecordOperations({
  contractId,
  limit = 5,
  ownerKey,
}: {
  contractId: string;
  limit?: number;
  ownerKey: string;
}) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<FailedRecordOperationDiagnosticsRow>(
    `
      SELECT
        pending_operations.operation AS operation,
        pending_operations.entity_type_id AS entity_type_id,
        pending_operations.local_record_id AS local_record_id,
        pending_operations.server_record_id AS server_record_id,
        pending_operations.attempts AS attempts,
        pending_operations.last_error_code AS last_error_code,
        pending_operations.last_error_message AS last_error_message,
        pending_operations.payload_json AS payload_json,
        pending_operations.updated_at AS updated_at,
        entity_records.sync_status AS record_sync_status,
        entity_records.sync_error_code AS record_sync_error_code,
        entity_records.sync_error_message AS record_sync_error_message
      FROM pending_operations
      INNER JOIN entity_records ON entity_records.owner_key = pending_operations.owner_key
        AND entity_records.contract_id = pending_operations.contract_id
        AND entity_records.entity_type_id = pending_operations.entity_type_id
        AND entity_records.local_id = pending_operations.local_record_id
      WHERE pending_operations.owner_key = ?
        AND pending_operations.contract_id = ?
        AND pending_operations.operation IN ('CREATE', 'UPDATE')
        AND entity_records.sync_status = 'failed'
      ORDER BY pending_operations.updated_at DESC
      LIMIT ?
    `,
    ownerKey,
    contractId,
    limit,
  );

  return rows.map(mapFailedRecordOperationDiagnosticsRow);
}

async function getRecordOutboxConsistency({
  contractId,
  entityTypeId,
  ownerKey,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
}): Promise<RecordOutboxConsistency> {
  const db = await getDatabase();
  const scope = fingerprintRecordsScope({ contractId, entityTypeId, ownerKey });
  const rows = await db.getAllAsync<{
    code: RecordOutboxConsistencyIssueCode;
    local_record_id: string | null;
    operation: "CREATE" | "UPDATE" | null;
    operation_id: string | null;
    sync_status: RecordSyncStatus | null;
  }>(
    `
      SELECT
        'ORPHANED_LOCAL_INTENT' AS code,
        entity_records.local_id AS local_record_id,
        NULL AS operation,
        NULL AS operation_id,
        entity_records.sync_status AS sync_status
      FROM entity_records
      LEFT JOIN pending_operations ON pending_operations.owner_key = entity_records.owner_key
        AND pending_operations.contract_id = entity_records.contract_id
        AND pending_operations.entity_type_id = entity_records.entity_type_id
        AND pending_operations.local_record_id = entity_records.local_id
        AND pending_operations.operation IN ('CREATE', 'UPDATE')
      WHERE entity_records.owner_key = ?
        AND entity_records.contract_id = ?
        AND entity_records.entity_type_id = ?
        AND entity_records.sync_status IN ('pending_create', 'pending_update', 'syncing')
        AND pending_operations.id IS NULL
      UNION ALL
      SELECT
        'ORPHANED_OUTBOX' AS code,
        pending_operations.local_record_id AS local_record_id,
        pending_operations.operation AS operation,
        pending_operations.id AS operation_id,
        NULL AS sync_status
      FROM pending_operations
      LEFT JOIN entity_records ON entity_records.owner_key = pending_operations.owner_key
        AND entity_records.contract_id = pending_operations.contract_id
        AND entity_records.entity_type_id = pending_operations.entity_type_id
        AND entity_records.local_id = pending_operations.local_record_id
      WHERE pending_operations.owner_key = ?
        AND pending_operations.contract_id = ?
        AND pending_operations.entity_type_id = ?
        AND pending_operations.operation IN ('CREATE', 'UPDATE')
        AND entity_records.local_id IS NULL
      UNION ALL
      SELECT
        'INCONSISTENT_COMPLETION' AS code,
        entity_records.local_id AS local_record_id,
        pending_operations.operation AS operation,
        pending_operations.id AS operation_id,
        entity_records.sync_status AS sync_status
      FROM entity_records
      INNER JOIN pending_operations ON pending_operations.owner_key = entity_records.owner_key
        AND pending_operations.contract_id = entity_records.contract_id
        AND pending_operations.entity_type_id = entity_records.entity_type_id
        AND pending_operations.local_record_id = entity_records.local_id
        AND pending_operations.operation IN ('CREATE', 'UPDATE')
      WHERE entity_records.owner_key = ?
        AND entity_records.contract_id = ?
        AND entity_records.entity_type_id = ?
        AND entity_records.sync_status = 'synced'
    `,
    ownerKey,
    contractId,
    entityTypeId,
    ownerKey,
    contractId,
    entityTypeId,
    ownerKey,
    contractId,
    entityTypeId,
  );
  const issueCounts: Record<RecordOutboxConsistencyIssueCode, number> = {
    INCONSISTENT_COMPLETION: 0,
    ORPHANED_LOCAL_INTENT: 0,
    ORPHANED_OUTBOX: 0,
  };
  const issues: RecordOutboxConsistency["issues"] = rows.map((row) => {
    issueCounts[row.code] += 1;

    return {
      code: row.code,
      contract: scope.contract,
      entity: scope.entity,
      localRecord: fingerprintDiagnosticValue(row.local_record_id ?? "missing"),
      operation: row.operation ?? "none",
      operationId: row.operation_id ? fingerprintDiagnosticValue(row.operation_id) : null,
      owner: scope.owner,
      syncStatus: row.sync_status ?? "missing-record",
    };
  });

  return {
    issueCounts,
    issues,
    ok: issues.length === 0,
    scope,
  };
}

async function getRecordCacheStatusCounts({
  contractId,
  entityTypeId,
  ownerKey,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
}) {
  return getRecordCacheStatusCountsFromDatabase(await getDatabase(), {contractId,entityTypeId,ownerKey});
}


async function getRecordCacheStatusCountsFromDatabase(db: SQLite.SQLiteDatabase, {
  contractId,
  entityTypeId,
  ownerKey,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
}) {

  const rows = await db.getAllAsync<{ sync_status: RecordSyncStatus; total: number }>(
    `
      SELECT sync_status, COUNT(*) AS total
      FROM entity_records
      WHERE owner_key = ?
        AND contract_id = ?
        AND entity_type_id = ?
      GROUP BY sync_status
    `,
    ownerKey,
    contractId,
    entityTypeId,
  );
  const count = (status: RecordSyncStatus) =>
    rows.filter((row) => row.sync_status === status).reduce((total, row) => total + row.total, 0);

  return {
    conflict: count("conflict"),
    failed: count("failed"),
    pendingCreate: count("pending_create"),
    pendingUpdate: count("pending_update"),
    synced: count("synced"),
    total: rows.reduce((total, row) => total + row.total, 0),
  };
}

async function getSyncTelemetry({
  contractId,
  entityTypeId,
  ownerKey,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
}): Promise<SyncTelemetry | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<SyncTelemetryRow>(
    `
      SELECT *
      FROM sync_telemetry
      WHERE owner_key = ? AND contract_id = ? AND entity_type_id = ?
      LIMIT 1
    `,
    ownerKey,
    contractId,
    entityTypeId,
  );

  return row ? mapSyncTelemetryRow(row) : null;
}

async function markSyncPhase({
  attemptedAt,
  contractId,
  entityTypeId,
  ownerKey,
  phase,
}: {
  attemptedAt?: string;
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
  phase: SyncPhase;
}) {
  const db = await getDatabase();
  const now = attemptedAt ?? new Date().toISOString();

  await ensureSyncTelemetryRow(db, ownerKey, contractId, entityTypeId, now);
  await db.runAsync(
    `
      UPDATE sync_telemetry
      SET sync_phase = ?,
          last_sync_attempt_at = COALESCE(?, last_sync_attempt_at),
          last_sync_error_at = NULL,
          last_sync_error_code = NULL,
          last_sync_error_phase = NULL,
          updated_at = ?
      WHERE owner_key = ? AND contract_id = ? AND entity_type_id = ?
    `,
    phase,
    attemptedAt ?? null,
    now,
    ownerKey,
    contractId,
    entityTypeId,
  );
}

async function markSyncPhaseCompleted({
  completedAt,
  contractId,
  entityTypeId,
  ownerKey,
  phase,
}: {
  completedAt?: string;
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
  phase: SyncErrorPhase;
}) {
  const db = await getDatabase();
  const now = completedAt ?? new Date().toISOString();
  const completedColumn = getSyncCompletedColumn(phase);
  const lastSuccessfulSyncAt = phase === "reconciling" ? now : null;

  await ensureSyncTelemetryRow(db, ownerKey, contractId, entityTypeId, now);
  await db.runAsync(
    `
      UPDATE sync_telemetry
      SET ${completedColumn} = ?,
          last_successful_sync_at = COALESCE(?, last_successful_sync_at),
          sync_phase = 'idle',
          last_sync_error_at = NULL,
          last_sync_error_code = NULL,
          last_sync_error_phase = NULL,
          updated_at = ?
      WHERE owner_key = ? AND contract_id = ? AND entity_type_id = ?
    `,
    now,
    lastSuccessfulSyncAt,
    now,
    ownerKey,
    contractId,
    entityTypeId,
  );
  notifyLocalDatabaseCacheChangeListeners({ kind: "sync", ownerKey, contractId });
}

async function markSyncError({
  code,
  contractId,
  entityTypeId,
  occurredAt,
  ownerKey,
  phase,
}: {
  code: SyncErrorCode;
  contractId: string;
  entityTypeId: string;
  occurredAt?: string;
  ownerKey: string;
  phase: SyncErrorPhase;
}) {
  const db = await getDatabase();
  const now = occurredAt ?? new Date().toISOString();

  await ensureSyncTelemetryRow(db, ownerKey, contractId, entityTypeId, now);
  await db.runAsync(
    `
      UPDATE sync_telemetry
      SET sync_phase = 'error',
          last_sync_error_at = ?,
          last_sync_error_code = ?,
          last_sync_error_phase = ?,
          updated_at = ?
      WHERE owner_key = ? AND contract_id = ? AND entity_type_id = ?
    `,
    now,
    code,
    phase,
    now,
    ownerKey,
    contractId,
    entityTypeId,
  );
}

async function listProblemRecords({
  contractId,
  entityTypeId,
  ownerKey,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
}) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<EntityRecordRow>(
    `
      SELECT *
      FROM entity_records
      WHERE owner_key = ?
        AND contract_id = ?
        AND entity_type_id = ?
        AND sync_status IN ('failed', 'conflict')
      ORDER BY sync_status ASC, cached_at DESC, display_name ASC
    `,
    ownerKey,
    contractId,
    entityTypeId,
  );

  return rows.map(mapRecordRow);
}

async function clearOrphanedFailedRecordNotice({
  contractId,
  entityTypeId,
  ownerKey,
  recordId,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
  recordId: string;
}) {
  const db = await getDatabase();
  const existing = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId });

  if (!existing || existing.syncStatus !== "failed") {
    throw new Error("No se encontro un aviso fallido para cerrar.");
  }

  if (!existing.serverId) {
    throw new Error("No se puede cerrar un aviso huerfano sin identidad remota.");
  }

  const operation = await db.getFirstAsync<PendingOperationRow>(
    `
      SELECT *
      FROM pending_operations
      WHERE owner_key = ?
        AND contract_id = ?
        AND entity_type_id = ?
        AND local_record_id = ?
        AND operation IN ('CREATE', 'UPDATE')
      LIMIT 1
    `,
    ownerKey,
    contractId,
    entityTypeId,
    existing.localId,
  );

  if (operation) {
    throw new Error("El registro todavia tiene una operacion local pendiente.");
  }

  await db.runAsync(
    `
      UPDATE entity_records
      SET sync_status = 'synced',
          sync_error_code = NULL,
          sync_error_message = NULL
      WHERE owner_key = ?
        AND contract_id = ?
        AND entity_type_id = ?
        AND local_id = ?
        AND server_id IS NOT NULL
    `,
    ownerKey,
    contractId,
    entityTypeId,
    existing.localId,
  );

  const record = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId: existing.localId });

  if (!record) {
    throw new Error("No fue posible leer el aviso cerrado.");
  }

  return record;
}

// A durable proof, atomically removed before dispatch, is required in addition to attempts=0.
// Old intentions without proof are deliberately ineligible, including uncertain sends.
async function readNeverDispatchedStateUpdate(db: SQLite.SQLiteDatabase, input: StateUpdateScope & { localRecordId: string; subjectRecordId: string; clientRequestId?: string }) {
  const row = await db.getFirstAsync<EntityRecordRow>("SELECT * FROM entity_records WHERE local_id=? AND owner_key=? AND contract_id=? AND entity_type_id=?", input.localRecordId, input.ownerKey, input.contractId, input.targetEntityTypeId);
  const operation = await getStateUpdatePendingOperation(db, input.ownerKey, input.localRecordId);
  if (!row || row.sync_status !== "pending_create" || stateUpdateLogicalRemoteId(row) || !operation || operation.serverRecordId || operation.attempts !== 0 ||
      operation.contractId !== input.contractId || operation.entityTypeId !== input.targetEntityTypeId ||
      (input.clientRequestId && operation.clientRequestId !== input.clientRequestId)) return null;
  const values = JSON.parse(row.values_json) as OfflineStateUpdateValues;
  const payload = operation.payload as OfflineStateUpdatePayload & { localDelivery?: string };
  if (payload.localDelivery !== "never-dispatched" || values.remoteRecordId || values.expectedUpdatedAt || payload.expectedUpdatedAt || payload.expectedRecordId || payload.clientRequestId !== operation.clientRequestId ||
      values.appViewId !== input.appViewId || payload.appViewId !== input.appViewId ||
      payload.subjectRecordId !== input.subjectRecordId || values.subjectRecordId !== input.subjectRecordId ||
      normalizeStateUpdateLogicalDate(payload.date) !== normalizeStateUpdateLogicalDate(input.date) ||
      normalizeStateUpdateLogicalDate(values.date) !== normalizeStateUpdateLogicalDate(input.date) ||
      compositeIdentityKey(values.identity) !== compositeIdentityKey(input.identity) ||
      compositeIdentityKey(payload.identity) !== compositeIdentityKey(input.identity)) return null;
  return operation;
}

async function getStateUpdateLocalCancellation(input: StateUpdateScope & { localRecordId: string; subjectRecordId: string }) {
  const db = await getDatabase();
  const operation = await readNeverDispatchedStateUpdate(db, input);
  return operation ? { clientRequestId: operation.clientRequestId } : null;
}

async function cancelNeverDispatchedStateUpdate(input: StateUpdateScope & { localRecordId: string; subjectRecordId: string; clientRequestId: string }) {
  const db = await getDatabase();
  await db.withTransactionAsync(async transaction => {
    const operation = await readNeverDispatchedStateUpdate(transaction, input);
    if (!operation) throw new Error("El reporte ya fue enviado, cambió o no permite cancelación local segura. No se eliminó nada.");
    await transaction.runAsync("DELETE FROM pending_operations WHERE id=? AND client_request_id=?", operation.id, input.clientRequestId);
    await transaction.runAsync("DELETE FROM entity_records WHERE local_id=? AND owner_key=?", input.localRecordId, input.ownerKey);
  }, "transaction:state-update-cancel-never-dispatched");
  notifyLocalDatabaseCacheChangeListeners({ kind: "records", ownerKey: input.ownerKey, contractId: input.contractId });
}

async function saveStateUpdateLocally(rawInput: SaveStateUpdateLocallyInput) {
  return saveStateUpdateLocallyWithRecordId(rawInput);
}

async function resolveStateUpdateConflictWithLocal(input: ResolveStateUpdateConflictWithLocalInput) {
  return saveStateUpdateLocallyWithRecordId(input, input.localRecordId, input.conflictIdentity);
}

async function readSelectedStateUpdateConflict(db: SQLite.SQLiteDatabase, input: DiscardStateUpdateConflictInput) {
  const existing = await getCachedRecordFromDatabase(db, {
    contractId: input.contractId, entityTypeId: input.targetEntityTypeId,
    ownerKey: input.ownerKey, recordId: input.localRecordId,
  });
  const operation = await getStateUpdatePendingOperation(db, input.ownerKey, input.localRecordId);
  const values = existing?.values as OfflineStateUpdateValues | undefined;
  if (!existing || existing.localId !== input.localRecordId || existing.syncStatus !== "conflict" ||
      values?.appViewId !== input.appViewId || values?.subjectRecordId !== input.subjectRecordId ||
      ((input.identity || values?.identity) && compositeIdentityKey(values?.identity) !== compositeIdentityKey(input.identity)) ||
      normalizeStateUpdateLogicalDate(values?.date) !== normalizeStateUpdateLogicalDate(input.date) ||
      !operation || operation.contractId !== input.contractId || operation.entityTypeId !== input.targetEntityTypeId ||
      !input.conflictIdentity || normalizeStateUpdateRecord(existing, operation.clientRequestId).conflictIdentity !== input.conflictIdentity) {
    throw new Error("El conflicto seleccionado cambio. Actualiza y vuelve a elegir la intencion.");
  }
  return { existing, operation };
}

async function saveStateUpdateLocallyWithRecordId(
  rawInput: SaveStateUpdateLocallyInput,
  resolvedLocalRecordId?: string,
  conflictIdentity?: string,
) {
  if(rawInput.targetRecordId && !rawInput.targetLocalRecordId && !resolvedLocalRecordId) throw Error("Selecciona primero la copia local del registro que se va a editar.");
  if(rawInput.targetLocalRecordId && (!rawInput.repetitionPolicy || rawInput.repetitionPolicy==="ONE_PER_DAY") && !rawInput.editLocalIntent && !rawInput.correctRejectedRequestId) throw Error("La edición por registro requiere una política compatible.");
  if (rawInput.uniqueness === "subject-date-fields" && (!rawInput.identity || !rawInput.date)) throw new Error("COMPOSITE_CONTEXT_REQUIRED");
  const input = {
    ...rawInput,
    date: normalizeStateUpdateLogicalDate(rawInput.date),
  };
  const db = await getDatabase();
  const now = new Date().toISOString();
  let localRecordId = resolvedLocalRecordId ?? input.targetLocalRecordId ?? (input.repetitionPolicy && input.repetitionPolicy!=="ONE_PER_DAY" ? `state_update_${encodeURIComponent(input.appViewId)}_${createClientRequestId()}` : createStateUpdateLocalRecordId(input));
  let saved: ReturnType<typeof normalizeStateUpdateRecord> | undefined;
  await db.withTransactionAsync(async (transaction) => {
    const projectionScope = await stateUpdateV10Scope(transaction, input);
    const independent=input.independentOperation??projectionScope.independentOperation;
    if(independent&&!projectionScope.independentFenceKnown){
      projectionScope.independentOperation=independent;
      if(JSON.parse(projectionScope.configuration).at(-2)!=="independent-operation-v1")projectionScope.configuration=JSON.stringify([...JSON.parse(projectionScope.configuration),"independent-operation-v1",independent.policyKey]);
      await transaction.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING",independentPolicyFenceKey(input.ownerKey,input.contractId,input.appViewId),JSON.stringify({id:input.appViewId,type:"WORKFLOW",config:{targetEntityTypeId:input.targetEntityTypeId,operationIntegrity:{version:1,semantics:"FACT"}},independentOperation:{...independent,kind:"CREATE"}}));
    }

    if(input.editLocalIntent&&!independent)throw Error("La edición local requiere una intención FACT preparada.");
    if(independent){input.independentOperation={...independent,kind:input.targetLocalRecordId||input.expectedUpdatedAt?"UPDATE":"CREATE"};
      if(input.independentOperation.kind==="CREATE"&&!resolvedLocalRecordId&&!input.targetLocalRecordId){input.eventOccurredAt??=now;localRecordId=`state_update_${encodeURIComponent(input.appViewId)}_${createClientRequestId()}`;}}
    if (!resolvedLocalRecordId && !input.targetLocalRecordId) {
      const isolated = `state_update_intent_${JSON.stringify([input.ownerKey, input.contractId, input.targetEntityTypeId,
        input.appViewId, input.uniqueness, input.uniqueness === "subject-date" || input.uniqueness === "subject-date-fields" ? input.date ?? null : null,
        ...(input.identity ? [compositeIdentityKey(input.identity)] : []), input.subjectRecordId, input.historyMode === "append" || input.independentOperation?.kind==="CREATE" ? localRecordId : null])}`;
      const readIdentity = (id: string) => transaction.getFirstAsync<EntityRecordRow>("SELECT * FROM entity_records WHERE local_id=?", id);
      const belongs = (r: EntityRecordRow) => {
        const v = JSON.parse(r.values_json);
        return r.owner_key === input.ownerKey && r.contract_id === input.contractId && r.entity_type_id === input.targetEntityTypeId &&
          v.appViewId === input.appViewId && v.subjectRecordId === input.subjectRecordId;
      };
      const isolatedRow = await readIdentity(isolated), original = await readIdentity(localRecordId);
      if (isolatedRow && belongs(isolatedRow)) localRecordId = isolated;
      else if (original && !belongs(original)) localRecordId = isolated;
    }
    if (resolvedLocalRecordId) {
      const selectedConflict=await readSelectedStateUpdateConflict(transaction, { ...input, localRecordId, conflictIdentity: conflictIdentity ?? "" });
      if((selectedConflict.operation.payload as OfflineStateUpdatePayload).independentOperation?.kind==="CREATE")throw new Error("Resuelve tu operación independiente confirmando una excepción o un descarte; no sobrescribas el registro original.");
    }
    const selectedLookup = {contractId:input.contractId,entityTypeId:input.targetEntityTypeId,ownerKey:input.ownerKey,recordId:localRecordId};
    let existingRecord = (input.targetLocalRecordId ? await getCachedRecordFromDatabase(transaction, {...selectedLookup,appViewId:input.appViewId,date:input.date}) : null) ?? await getCachedRecordFromDatabase(transaction, selectedLookup);
    if (input.targetLocalRecordId && (!existingRecord || existingRecord.values.appViewId!==input.appViewId || existingRecord.values.subjectRecordId!==input.subjectRecordId || existingRecord.values.date!==input.date || (existingRecord.serverId??undefined)!==input.targetRecordId)) throw Error("El registro seleccionado cambió. No se modificó otro registro.");
    if(input.repetitionPolicy && input.repetitionPolicy!=="ONE_PER_DAY" && !input.targetLocalRecordId && !resolvedLocalRecordId && existingRecord)throw Error("La identidad local ya existe; no se sobrescribió ningún registro.");

    if (input.independentOperation?.kind!=="CREATE" && !resolvedLocalRecordId && !input.targetLocalRecordId && !input.targetRecordId && input.historyMode === "update-current" && (!existingRecord || existingRecord.syncStatus === "synced")) {
      const remote = await findStateUpdateRecordForSubject({ ...input, subjectRecordId: input.subjectRecordId }, transaction);
      existingRecord = remote;
    }
    const physical = await transaction.getFirstAsync<EntityRecordRow>(
      "SELECT * FROM entity_records WHERE local_id=? AND owner_key=? AND contract_id=? AND entity_type_id=?",
      localRecordId, input.ownerKey, input.contractId, input.targetEntityTypeId);
    // Preserve the previous cached event before its durable intent slot is edited.
    // A receipt is not full snapshot proof; legacy data remains readable without certification.
    if (physical?.sync_status === "synced" && stateUpdateLogicalRemoteId(physical) &&
        JSON.parse(physical.values_json).appViewId === input.appViewId) {
      const projections = await stateUpdateSnapshots(transaction, projectionScope);
      if (!projections.some(p => stateUpdateLogicalRemoteId(p.row) === stateUpdateLogicalRemoteId(physical))) {
        await persistStateUpdateProjection(transaction, projectionScope, { ...physical, server_id: stateUpdateLogicalRemoteId(physical) }, false);
      }
    }
    const physicalServerId = physical?.server_id === existingRecord?.serverId ? physical?.server_id ?? null : null;
    const existingOperation = resolvedLocalRecordId || input.targetLocalRecordId || input.historyMode === "update-current"
      ? await transaction.getFirstAsync<PendingOperationRow>(
          `
            SELECT *
            FROM pending_operations
            WHERE owner_key = ?
              AND contract_id = ?
              AND entity_type_id = ?
              AND local_record_id = ?
              AND operation IN (?, 'STATE_UPDATE_INDEPENDENT')
            LIMIT 1
          `,
          input.ownerKey,
          input.contractId,
          input.targetEntityTypeId,
          localRecordId,
          STATE_UPDATE_OPERATION,
        )
      : null;
    if (input.correctRejectedRequestId) {
      if (!input.targetLocalRecordId || !existingRecord || !existingOperation ||
          existingOperation.client_request_id !== input.correctRejectedRequestId ||
          !isDefinitiveStateUpdateRejection(mapPendingOperationRow(existingOperation), existingRecord) ||
          !input.assertCorrectionActive?.()) throw Error("El rechazo no acredita una corrección segura. Se conserva la intención original.");
      const original = parsePendingStateUpdatePayload(existingOperation.payload_json)!;
      if (original.appViewId !== input.appViewId || original.subjectRecordId !== input.subjectRecordId ||
          normalizeStateUpdateLogicalDate(original.date) !== input.date || compositeIdentityKey(original.identity) !== compositeIdentityKey(input.identity)) throw Error("La corrección no corresponde a esta intención.");
      input.independentOperation = original.independentOperation;
      input.overwrite = false;
    }
    if (!input.correctRejectedRequestId && input.targetLocalRecordId && !existingRecord?.serverId && existingOperation && existingOperation.attempts>0 && !(existingOperation.last_error_code==="ATTENDANCE_REPEAT_CONFIRMATION_REQUIRED" && input.repetitionAcknowledged===true)) throw Error("El envío de este registro debe resolverse antes de editarlo; se conserva la intención.");
    const pinnedPayload = existingOperation ? parsePendingStateUpdatePayload(existingOperation.payload_json) : null;
    if(input.editLocalIntent){
      if(input.expectedUpdatedAt!=null||!input.targetLocalRecordId||!existingRecord||existingRecord.serverId||existingRecord.syncStatus!=="pending_create"||!existingOperation||existingOperation.attempts!==0||(pinnedPayload as Record<string,unknown>|null)?.localDelivery!=="never-dispatched"||pinnedPayload?.independentOperation?.kind!=="CREATE")throw Error("Esta intención ya pudo enviarse. Se conserva sin convertir la edición en otra entrega.");
      input.independentOperation=pinnedPayload.independentOperation;input.overwrite=false;
    }

    if(input.targetLocalRecordId && input.targetRecordId && pinnedPayload && (input.expectedUpdatedAt??null)!==(pinnedPayload.expectedUpdatedAt??null)) throw Error("La versión base de la edición seleccionada requiere una resolución explícita.");
    const writeMetadata = pinnedWorkflowWriteMetadata(input,pinnedPayload,!!pinnedPayload);
    if (pinnedPayload?.writeCommand && !resolvedLocalRecordId && input.expectedUpdatedAt !== undefined && (input.expectedUpdatedAt ?? null) !== (pinnedPayload.expectedUpdatedAt ?? null)) throw new Error("La versión base de la intención requiere revisión explícita.");
    const durableSchedule = pinnedStateUpdateScheduleMetadata(existingRecord?.values, pinnedPayload);
    const requestedSchedule = stateUpdateScheduleMetadata(input);
    if (Object.keys(durableSchedule).length && Object.keys(requestedSchedule).length && !stateUpdateSchedulesEqual(durableSchedule, requestedSchedule)) {
      // This compatibility delivery has no revision-selection command. Never reinterpret a pinned intention.
      throw new StateUpdateScheduleReviewError();
    }
    const schedule = Object.keys(durableSchedule).length ? durableSchedule : requestedSchedule;
    if (schedule.schedule && !schedule.scheduleApplication) throw new StateUpdateScheduleReviewError();
    if (schedule.scheduleApplication && "operationalDate" in schedule.scheduleApplication && schedule.scheduleApplication.operationalDate !== input.date) {
      throw new StateUpdateScheduleReviewError();
    }
    if (Object.keys(schedule).length && pinnedPayload && !resolvedLocalRecordId && input.expectedUpdatedAt !== undefined && input.expectedUpdatedAt !== pinnedPayload.expectedUpdatedAt) {
      throw new StateUpdateScheduleReviewError();
    }
    const expectedUpdatedAt = (Object.keys(schedule).length || writeMetadata.writeCommand) && pinnedPayload && !resolvedLocalRecordId
      ? pinnedPayload.expectedUpdatedAt ?? null : input.expectedUpdatedAt ?? existingRecord?.remoteUpdatedAt ?? null;
    const stateValues = buildOfflineStateValues(input.stateFields, input.stateValues);
    const capture = pinnedPayload?.captureTime ?? input.captureTime;
    if (pinnedPayload && input.captureTime && !pinnedPayload.captureTime) throw new OpcoApiError("El pendiente anterior no tiene una captura acreditada. Se conserva para revisión.","CAPTURE_TIME_REVIEW_REQUIRED",409);
    if (pinnedPayload?.captureTime && input.captureTime && JSON.stringify(asCaptureCommand(pinnedPayload.captureTime))!==JSON.stringify(asCaptureCommand(input.captureTime))) throw new OpcoApiError("La configuración de captura del pendiente cambió.","CAPTURE_TIME_CONFIG_CHANGED",409);
    const operationalDay = pinnedPayload?.operationalDay ?? input.operationalDay;
    if(pinnedPayload && (!!pinnedPayload.operationalDay !== !!input.operationalDay || pinnedPayload.operationalDay && input.operationalDay && pinnedPayload.operationalDay.calendarKey!==input.operationalDay.calendarKey))throw new OperationalCalendarError("OPERATIONAL_DAY_REVIEW_REQUIRED","El pendiente anterior conserva su fecha e instante. Revisa su calendario antes de editarlo.");
    const storedCapture = existingRecord?.values.captureTime as CaptureTimeRead | undefined;
    const originalInstant = existingOperation ? pinnedPayload?.eventOccurredAt : existingRecord ? storedCapture?.source === "DEVICE_CONFIRMATION" ? storedCapture.value ?? undefined : typeof existingRecord.values.eventOccurredAt === "string" ? existingRecord.values.eventOccurredAt : undefined : input.eventOccurredAt;
    if(operationalDay) {
      const definitionRow=await transaction.getFirstAsync<AppViewDefinitionRow>("SELECT * FROM app_view_definitions WHERE owner_key=? AND contract_id=? AND app_view_id=? LIMIT 1",input.ownerKey,input.contractId,input.appViewId);
      const prepared=definitionRow?mapAppViewDefinitionRow(definitionRow):null;
      const view=prepared?.definition.appView;
      const calendar=view?.type==="WORKFLOW" && view.config.workflowKey==="attendance" ? view.config.operationalCalendar : undefined;
      assertOperationalCommand(parseOperationalCalendar(calendar),{...input,operationalDay,eventOccurredAt:originalInstant});
    }
    const values: OfflineStateUpdateValues = {
      ...(input.independentOperation?{independentOperation:input.independentOperation,eventOccurredAt:originalInstant}:{}),
      ...(typeof existingRecord?.values.eventOccurredAt==="string"?{eventOccurredAt:existingRecord.values.eventOccurredAt}:{}),
      ...attendanceRepetitionMetadata(input),
      ...(operationalDay?{operationalDay,eventOccurredAt:originalInstant}:{}),
      ...(capture?{captureTime:captureRead(capture,originalInstant),eventOccurredAt:originalInstant}:{}),
      ...writeMetadata,
      ...schedule,
      identity: input.identity,
      appViewId: input.appViewId,
      date: input.date,
      snapshotConfiguration: projectionScope.configuration,
      __opcoStateUpdateIntent: 1,
      ...(existingRecord?.serverId ? { __opcoStateUpdateRemote: stateUpdateRemoteBinding(existingRecord.serverId) } : {}),
      expectedUpdatedAt,
      extraValues: input.extraValues,
      extraValuesFormat: "field-value",
      stateValues,
      subjectDisplayName: input.subjectDisplayName,
      subjectRecordId: input.subjectRecordId,
    };
    const nextPayload: OfflineStateUpdatePayload = {
      ...(input.independentOperation?{independentOperation:input.independentOperation,eventOccurredAt:originalInstant}:{}),
      ...attendanceRepetitionMetadata(input),
      ...(operationalDay?{operationalDay,eventOccurredAt:originalInstant}:{}),
      ...(capture?{captureTime:asCaptureCommand(capture),eventOccurredAt:originalInstant}:{}),
      ...writeMetadata,
      ...schedule,
      expectedRecordId: input.targetRecordId ?? (resolvedLocalRecordId
        ? (existingRecord?.conflictRemoteValues as OfflineStateUpdateValues | null)?.remoteRecordId ?? existingRecord?.serverId ?? undefined
        : undefined),
      identity: input.identity,
      appViewId: input.appViewId,
      snapshotConfiguration: projectionScope.configuration,
      snapshotDateFieldId: projectionScope.dateFieldId,
      clientRequestId: existingOperation?.client_request_id ?? "",
      date: input.date,
      expectedUpdatedAt,
      extraValues: input.extraValues,
      historyMode: input.historyMode,
      overwrite: input.overwrite,
      stateValues,
      subjectDisplayName: input.subjectDisplayName,
      subjectRecordId: input.subjectRecordId,
      uniqueness: input.uniqueness,
    };
    const existingPayload = existingOperation
      ? parsePendingStateUpdatePayload(existingOperation.payload_json)
      : null;

    if (!resolvedLocalRecordId && input.preserveIdenticalConfirmedIntent &&
        input.historyMode === "update-current" && (input.uniqueness === "subject-date" || input.uniqueness === "subject-date-fields") &&
        existingRecord?.serverId && existingOperation?.server_record_id === existingRecord.serverId &&
        existingPayload?.overwrite === true && existingPayload.expectedUpdatedAt &&
        stateUpdateIntentsEqual(existingPayload, { ...nextPayload, overwrite: true })) {
      // No UPDATE/upsert: preserve authorization, base, attempts, errors and delivery state.
      saved = normalizeStateUpdateRecord(existingRecord, existingOperation.client_request_id);
      return;
    }

    if (resolvedLocalRecordId && !existingOperation) {
      throw new Error("La operacion del conflicto ya no esta disponible.");
    }
    const clientRequestId = input.correctRejectedRequestId ? createClientRequestId() : input.editLocalIntent && existingOperation ? existingOperation.client_request_id : resolveStateUpdateClientRequestId({
      existingClientRequestId: resolvedLocalRecordId ? undefined : existingOperation?.client_request_id,
      existingPayload: resolvedLocalRecordId ? null : existingPayload,
      nextPayload,
    });
    const payload: OfflineStateUpdatePayload = {
      ...nextPayload,
      clientRequestId,
      ...(input.correctRejectedRequestId || !existingOperation || (existingOperation.attempts === 0 && (existingPayload as Record<string, unknown> | null)?.localDelivery === "never-dispatched")
        ? { localDelivery: "never-dispatched" } : {}),
    };
    const syncStatus: RecordSyncStatus = existingRecord?.serverId || expectedUpdatedAt ? "pending_update" : "pending_create";

    if (input.correctRejectedRequestId && existingOperation && existingRecord) {
      if (!input.assertCorrectionActive?.()) throw Error("El contexto cambió; se conserva la intención original.");
      await transaction.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?)",
        localScopeKey("state-update-validation-correction", [input.ownerKey, input.contractId, input.targetEntityTypeId, input.correctRejectedRequestId, clientRequestId]),
        JSON.stringify({ version: 1, at: now, originalOperation: mapPendingOperationRow(existingOperation), originalRecord: existingRecord, successorClientRequestId: clientRequestId }));
      await transaction.runAsync("DELETE FROM pending_operations WHERE id=? AND client_request_id=?", existingOperation.id, input.correctRejectedRequestId);
    }

    // Persist request identity in the existing JSON snapshot, without a schema change.
    values.clientRequestId = clientRequestId;
    const write = await transaction.runAsync(
      `
        INSERT INTO entity_records (
          local_id,
          server_id,
          owner_key,
          contract_id,
          entity_type_id,
          display_name,
          values_json,
          remote_updated_at,
          cached_at,
          sync_status,
          sync_error_code,
          sync_error_message,
          conflict_remote_values_json,
          conflict_remote_display_name,
          conflict_remote_updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, NULL)
        ON CONFLICT(local_id)
        DO UPDATE SET
          server_id = excluded.server_id,
          display_name = excluded.display_name,
          values_json = excluded.values_json,
          remote_updated_at = COALESCE(entity_records.remote_updated_at, excluded.remote_updated_at),
          cached_at = excluded.cached_at,
          sync_status = excluded.sync_status,
          sync_error_code = NULL,
          sync_error_message = NULL,
          conflict_remote_values_json = NULL,
          conflict_remote_display_name = NULL,
          conflict_remote_updated_at = NULL
        WHERE entity_records.owner_key = excluded.owner_key
          AND entity_records.contract_id = excluded.contract_id
          AND entity_records.entity_type_id = excluded.entity_type_id
      `,
      localRecordId,
      physicalServerId,
      input.ownerKey,
      input.contractId,
      input.targetEntityTypeId,
      input.subjectDisplayName,
      JSON.stringify(values),
      expectedUpdatedAt,
      now,
      syncStatus,
    );
    assertScopedRecordWrite(write);

    await upsertStateUpdatePendingOperation(transaction, {
      clientRequestId,
      input,
      localRecordId,
      payload,
      serverRecordId: existingRecord?.serverId ?? null,
      timestamp: now,
    });
    const record = await getCachedRecordFromDatabase(transaction, {
      contractId: input.contractId,
      entityTypeId: input.targetEntityTypeId,
      ownerKey: input.ownerKey,
      recordId: localRecordId,
    });

    if (!record) throw new Error("No fue posible leer el cambio de estado local guardado.");
    if (input.correctRejectedRequestId && !input.assertCorrectionActive?.()) throw Error("El contexto cambió; se conserva la intención original.");
    saved = normalizeStateUpdateRecord(record, clientRequestId);
    invalidateStateUpdateReads(input.contractId,input.appViewId,normalizeStateUpdateLogicalDate(input.date));
  }, "transaction:state-update-save");
  return saved!;
}

/** Read-only display projection. Never changes workflow values, identities or outbox. */
async function getSubjectPresentations(scope: PresentationScope, subjects: PresentedSubject[]): Promise<PresentedSubject[]> {
  const prepared = await getAppViewDefinition(scope.ownerKey, scope.contractId, scope.appViewId);
  if (!prepared || prepared.ownerKey !== scope.ownerKey || prepared.contractId !== scope.contractId || prepared.appViewId !== scope.appViewId) return subjects;
  const view = prepared.definition.appView;
  if (view.id !== scope.appViewId || view.type !== "WORKFLOW" || view.config.sourceEntityTypeId !== scope.sourceEntityTypeId) return subjects;
  return hydrateSubjectPresentations(await getDatabase(), scope, prepared.definition, subjects);
}

async function searchStateUpdateSubjects({
  scheduleBindingId,
  appViewId,
  contractId,
  date,
  dateFieldId,
  historyMode,
  uniqueness,
  identity,
  ownerKey,
  search,
  searchFieldId,
  sourceEntityTypeId,
  targetEntityTypeId,
}: SearchStateUpdateSubjectsInput) {
  const prepared = await getAppViewDefinition(ownerKey, contractId, appViewId);
  const workflowComparison=cachedWorkflowComparison(prepared?.definition,sourceEntityTypeId);
  if(!workflowComparison&&search?.trim()){const definition=await getEntityDefinition(contractId,sourceEntityTypeId);if(definition?.definition.fields.some(f=>fieldSearchComparison(f.config)))throw new SearchComparisonError("La comparación actual no está preparada para esta experiencia.","SEARCH_COMPARISON_CACHE_UNAVAILABLE");}
  const searchField = searchFieldId !== undefined ? cachedWorkflowCodeSearchField(prepared?.definition, searchFieldId, sourceEntityTypeId) : undefined;
  const currentCoverage = (usesDatedSubjectHistory({ dateFieldId, historyMode, uniqueness }) || uniqueness === "subject-date-fields")
    ? await getStateUpdateCurrentCoverage({ scheduleBindingId, appViewId, contractId, date, dateFieldId, historyMode,
        uniqueness, identity, ownerKey, sourceEntityTypeId, targetEntityTypeId })
    : null;
  const subjects = await listCachedRecords({
    contractId,
    entityTypeId: sourceEntityTypeId,
    ownerKey,
    page: 1,
    pageSize: 25,
    search,
    searchFieldKey: searchField?.key,
    workflowComparison,
    workflowSearchFieldId:searchFieldId,
  });
  const results = await Promise.all(
    subjects.records.map(async (record) => {
      const localState = await findStateUpdateRecordForSubject({
        appViewId,
        contractId,
        date,
        dateFieldId,
        historyMode,
        uniqueness,
        identity,
        ownerKey,
        subjectRecordId: record.serverId ?? record.id,
        targetEntityTypeId,
        currentAuthority: currentCoverage?.subjects[record.serverId ?? record.id],
      });

      return localState
        ? stateUpdateRecordToItem(normalizeStateUpdateRecord(localState))
        : {
            current: null,
            subject: {
              displayName: record.displayName,
              id: record.serverId ?? record.id,
            },
          };
    }),
  );

  const db=await getDatabase();
  const presented=await hydrateSubjectPresentations(db,{ownerKey,contractId,appViewId,sourceEntityTypeId},prepared?.definition,results.map(item=>item.subject));
  return results.map((item,index)=>({...item,subject:presented[index]}));
}

async function upsertStateUpdateSnapshot(input: UpsertStateUpdateSnapshotInput): Promise<StateUpdateSnapshotReconcileResult> {
  const db = await getDatabase();
  const cachedAt = new Date().toISOString();
  let staleSyncedRemoved = 0, contentVerified = true, reconciledFromSnapshot = false, superseded = false;
  const ids = new Set<string>(), missingSchedule = new Set<string>();
  await db.withTransactionAsync(async transaction => {
    if (input.readFence && !input.readFence.isCurrent()) {superseded=true;contentVerified=false;return;}
    const scope = await stateUpdateV10Scope(transaction, input, input.projectionDefinition);
    if (input.schedulePolicy) {
      const resolution=validateScheduleResolution(input.schedulePolicy,input.scheduleResolution,input);
      await transaction.runAsync("INSERT INTO app_metadata(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        stateUpdateScheduleContextKey({...input,policy:input.schedulePolicy}),JSON.stringify({resolution,refreshedAt:cachedAt}));
    }
    const dated = usesDatedSubjectHistory(input);
    const physical = await transaction.getAllAsync<EntityRecordRow>(
      "SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND json_extract(values_json,'$.appViewId')=?",
      input.ownerKey, input.contractId, input.targetEntityTypeId, input.appViewId);
    const incomingIds = [...(input.latest ?? []).map(event => event.recordId), ...input.items.flatMap(item => item.current ? [item.current.recordId] : [])];
    // Append hydration cannot reconcile/complete another command inside this
    // transaction. Its selected raw values may safely serve that same write once.
    const readWindow = scope.historyMode === "append" ? await readStateUpdateSnapshotWindow(transaction, scope, incomingIds) : undefined;
    const previous = readWindow?.snapshots ?? await stateUpdateSnapshots(transaction, scope, incomingIds);
    // The compatible reader already resolves one envelope per remote ID. Reuse
    // its immutable result inside this transaction, keeping first-match semantics.
    const previousById = new Map<string, typeof previous[number]>();
    for (const projection of previous) {
      const id = stateUpdateLogicalRemoteId(projection.row);
      if (id && !previousById.has(id)) previousById.set(id, projection);
    }
    const events = new Map<string, { item: StateUpdateItem; eventDate?: string }>();
    for (const event of input.latest ?? []) events.set(event.recordId, {
      item: { subject: event.subject, current: { ...attendanceRepetitionMetadata(event), captureTime:event.captureTime, ...stateUpdateScheduleMetadata(event), recordId: event.recordId, updatedAt: event.updatedAt,
        stateValues: event.stateValues ?? [], extraValues: event.extraValues, extraValuesFormat: event.extraValuesFormat } },
      eventDate: normalizeStateUpdateLogicalDate(event.date),
    });
    for (const item of input.items) if (item.current) {
      const rawDate = item.current.stateValues.find(v => v.fieldId === input.dateFieldId)?.value;
      const fromLatest = events.get(item.current.recordId);
      const candidate = previousById.get(item.current.recordId);
      const cached = candidate?.verified && candidate.row.remote_updated_at === item.current.updatedAt ? candidate : undefined;
      const inherited = fromLatest?.item.current?.updatedAt === item.current.updatedAt ? fromLatest.item.current :
        cached ? { ...stateUpdateScheduleMetadata(JSON.parse(cached.row.values_json)), stateValues: JSON.parse(cached.row.values_json).stateValues, extraValues: JSON.parse(cached.row.values_json).extraValues, extraValuesFormat: JSON.parse(cached.row.values_json).extraValuesFormat } : null;
      const states = new Map<string, import("./opco-api").StateUpdateCurrentFieldValue>((inherited?.stateValues ?? []).map((v: import("./opco-api").StateUpdateCurrentFieldValue) => [v.fieldId, v]));
      for (const value of item.current.stateValues) states.set(value.fieldId, value);
      const full = { ...item, current: { ...stateUpdateScheduleMetadata(inherited), ...item.current, stateValues: [...states.values()],
        extraValues: item.current.extraValues ?? inherited?.extraValues,
        extraValuesFormat: item.current.extraValues !== undefined ? item.current.extraValuesFormat : inherited?.extraValuesFormat } };
      events.set(item.current.recordId, { item: full, eventDate:
        normalizeStateUpdateLogicalDate(typeof rawDate === "string" ? rawDate : undefined) ?? fromLatest?.eventDate ??
        (cached ? stateUpdateEventDate(cached.row, scope) : undefined) });
    }
    for (const [id, { item, eventDate }] of events) {
      const current = item.current!;
      if (input.schedulePolicy && (!current.scheduleApplication || (!('kind' in current.scheduleApplication) && current.scheduleApplication.bindingId !== input.schedulePolicy.bindingId))) {
        contentVerified=false;missingSchedule.add(id);ids.add(id);continue;
      }
      const knownSchedule = previousById.get(id)?.row ??
        physical.find(r => r.sync_status === "synced" && stateUpdateLogicalRemoteId(r) === id);
      if (knownSchedule && Object.keys(stateUpdateScheduleMetadata(JSON.parse(knownSchedule.values_json))).length &&
          !Object.keys(stateUpdateScheduleMetadata(current)).length) {
        // An older/incomplete response cannot erase an applied schedule or certify this refresh.
        contentVerified = false; missingSchedule.add(id); ids.add(id); continue;
      }
      const receivedDate = eventDate ?? (dated ? undefined : normalizeStateUpdateLogicalDate(input.date));
      // Preserve existing exact snapshot recovery, but never infer an append ACK or resolve a conflict.
      if (!scope.independentOperation && (scope.historyMode ?? "update-current") === "update-current" && scope.uniqueness !== "none" &&
          input.items.some(subject => subject.subject.id === item.subject.id && subject.current?.recordId === id)) {
        for (const local of physical.filter(r => ["pending_create", "pending_update", "failed"].includes(r.sync_status))) {
          const values = JSON.parse(local.values_json) as OfflineStateUpdateValues;
          if (values.independentOperation || (values.snapshotConfiguration && values.snapshotConfiguration !== scope.configuration) ||
              values.subjectRecordId !== item.subject.id ||
              normalizeStateUpdateLogicalDate(values.date) !== receivedDate ||
              !stateUpdateRemoteItemMatchesPayload(item, { ...values, clientRequestId: values.clientRequestId ?? "", historyMode: "update-current", uniqueness: scope.uniqueness ?? (receivedDate ? "subject-date" : "subject") })) continue;
          const pending = await getStateUpdatePendingOperation(transaction, input.ownerKey, local.local_id);
          if (pending) {
            const payload = pending.payload as OfflineStateUpdatePayload;
            if (pending.operation===INDEPENDENT_STATE_UPDATE_OPERATION || payload.independentOperation || payload.historyMode !== "update-current" || payload.uniqueness === "none" ||
                normalizeStateUpdateLogicalDate(payload.date) !== receivedDate ||
                (payload.expectedRecordId && payload.expectedRecordId !== id) ||
                (pending.serverRecordId && pending.serverRecordId !== id) ||
                !stateUpdateRemoteItemMatchesPayload(item, payload) ||
                !await isCurrentStateUpdateOperation(transaction, pending)) continue;
            await completeStateUpdateOperationInTransaction(transaction, pending, {
              result: "UNCHANGED", recordId: id, subjectRecordId: item.subject.id, updatedAt: current.updatedAt, ...(current.captureTime?{captureTime:current.captureTime}:{}),
            });
            reconciledFromSnapshot = true;
          } else {
            // No outbox exists: repair only the matching scoped orphan, retaining its durable local identity.
            const recovered: OfflineStateUpdateValues = { ...values, ...stateUpdateScheduleMetadata(current), expectedUpdatedAt: current.updatedAt,
              stateValues: current.stateValues, extraValues: current.extraValues, extraValuesFormat: current.extraValuesFormat,
              __opcoStateUpdateIntent: 1, __opcoStateUpdateRemote: stateUpdateRemoteBinding(id) };
            await transaction.runAsync(`UPDATE entity_records SET values_json=?,server_id=?,remote_updated_at=?,
              cached_at=?,sync_status='synced',sync_error_code=NULL,sync_error_message=NULL WHERE local_id=?`,
              JSON.stringify(recovered), local.server_id === id ? id : null, current.updatedAt, cachedAt, local.local_id);
          }
        }
      }
      const receipt = physical.find(r => r.sync_status === "synced" && stateUpdateLogicalRemoteId(r) === id &&
        JSON.parse(r.values_json).subjectRecordId === item.subject.id);
      const before = previousById.get(id);
      const localId = receipt?.local_id ?? before?.row.local_id ??
        `state_update_snapshot_${JSON.stringify([input.ownerKey, input.contractId, input.targetEntityTypeId, input.appViewId, scope.configuration, id])}`;
      const inheritedEventTime=knownSchedule ? JSON.parse(knownSchedule.values_json).eventOccurredAt : undefined;
      const values: OfflineStateUpdateValues = { ...(typeof inheritedEventTime==="string"?{eventOccurredAt:inheritedEventTime}:{}), ...attendanceRepetitionMetadata(current), ...stateUpdateScheduleMetadata(current),
        ...(current.attendanceCreationCommand ? {attendanceCreationCommand:current.attendanceCreationCommand} : {}), appViewId: input.appViewId, date: receivedDate,
        identity: input.identity, snapshotConfiguration: scope.configuration, snapshotDateFieldId: input.dateFieldId, snapshotEventDate: eventDate ?? null,
        expectedUpdatedAt: current.updatedAt, extraValues: current.extraValues, extraValuesFormat: current.extraValuesFormat, stateValues: current.stateValues,
        subjectDisplayName: item.subject.displayName, subjectRecordId: item.subject.id };
      const oldValues = receipt ? JSON.parse(receipt.values_json) : null;
      if (oldValues?.clientRequestId && receipt?.remote_updated_at === current.updatedAt &&
          stateUpdateRemoteItemMatchesPayload(item, oldValues)) values.clientRequestId = oldValues.clientRequestId;
      const configured = JSON.parse(scope.configuration)[3];
      const fields: [string, boolean][] = configured?.[3] ?? [];
      const extras: [string, boolean][] = configured?.[4] ?? [];
      const verified = (!dated || !!eventDate) &&
        fields.every(([field]) => current.stateValues.some(v => v.fieldId === field) || (field === input.dateFieldId && !!eventDate)) &&
        extras.every(([field]) => Object.hasOwn(current.extraValues ?? {}, field));
      contentVerified &&= verified;
      const row: EntityRecordRow = { local_id: localId, server_id: id, owner_key: input.ownerKey,
        contract_id: input.contractId, entity_type_id: input.targetEntityTypeId, display_name: item.subject.displayName,
        values_json: JSON.stringify(values), remote_updated_at: current.updatedAt, cached_at: cachedAt, sync_status: "synced",
        sync_error_code: null, sync_error_message: null, conflict_remote_values_json: null,
        conflict_remote_display_name: null, conflict_remote_updated_at: null };
      await persistStateUpdateProjection(transaction, scope, row, verified, readWindow);
      ids.add(id);
    }
    const persisted = await stateUpdateSnapshots(transaction, scope, [...ids]);
    const available = new Set(persisted.filter(p => p.verified && (!dated || !!stateUpdateEventDate(p.row, scope))).map(p => stateUpdateLogicalRemoteId(p.row)));
    contentVerified &&= [...ids].every(id => available.has(id));
    for (const item of input.items) {
      await persistStateUpdateAuthority(transaction, scope, item.subject.id, item.current?.recordId ?? null,
        !item.current || (available.has(item.current.recordId) && !missingSchedule.has(item.current.recordId)), input.sourceEntityTypeId !== undefined);
    }
    if (input.expectedRemoteEventCount !== undefined && ids.size !== input.expectedRemoteEventCount) contentVerified = false;
    if (input.complete && contentVerified) staleSyncedRemoved = await reconcileStateUpdateProjections(transaction, scope, [...ids]);
  }, "transaction:attendance-snapshot");
  if (superseded) return {staleSyncedRemoved:0,contentVerified:false,persistedRemoteEventCount:0};
  if (reconciledFromSnapshot) await markStateUpdateSyncDiagnosticsReconciledFromSnapshot({ completedAt: cachedAt, ownerKey: input.ownerKey });
  let presentationWrite:import("./state-update-offline").StateUpdateSnapshotReconcileResult["presentationWrite"];
  const presentationSourceId=input.sourceEntityTypeId??input.projectionDefinition?.sourceEntityTypeId;
  if(input.subjectPresentation&&presentationSourceId){
    try{await db.withTransactionAsync(async transaction=>{presentationWrite={status:"stored",...await persistSubjectPresentations(transaction,{ownerKey:input.ownerKey,contractId:input.contractId,appViewId:input.appViewId,sourceEntityTypeId:presentationSourceId},input.subjectPresentation!,[...input.items.map(item=>item.subject),...(input.latest??[]).map(item=>item.subject)])};},"transaction:subject-presentation");}catch{presentationWrite={status:"failed",complete:false,persistedSubjects:0,requestedSubjects:new Set(input.items.map(item=>item.subject.id)).size};}
  }
  return { staleSyncedRemoved, contentVerified, persistedRemoteEventCount: ids.size,...(presentationWrite?{presentationWrite}:{}) };
}

async function getStateUpdateSummary(input: StateUpdateScope & { pendingOnly?: boolean }): Promise<import("./state-update-offline").StateUpdateSummary> {
  const db = await getDatabase();
  const date = normalizeStateUpdateLogicalDate(input.date);
  // Operational indicators must not materialize synced visual history. Composite
  // scopes retain their existing resolver; Attendance uses subject/date scopes.
  if (input.pendingOnly && !input.identity) {
    const counts = await db.getAllAsync<{sync_status: string; n: number}>(`SELECT sync_status, count(*) AS n FROM entity_records
      WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND sync_status<>'synced'
      AND json_extract(values_json,'$.appViewId')=? AND (? IS NULL OR substr(json_extract(values_json,'$.date'),1,10)=?)
      GROUP BY sync_status`, input.ownerKey,input.contractId,input.targetEntityTypeId,input.appViewId,date??null,date??null);
    const count=(status:string)=>counts.find(row=>row.sync_status===status)?.n??0;
    return {conflictCount:count("conflict"),failedCount:count("failed"),pendingCount:count("pending_create")+count("pending_update"),syncingCount:count("syncing"),totalRegistered:counts.reduce((n,row)=>n+row.n,0)};
  }
  const rows = (await stateUpdateRows(db, input)).filter(row => !date ||
    normalizeStateUpdateLogicalDate(JSON.parse(row.values_json).date) === date);
  const count = (statuses: RecordSyncStatus[]) => rows.filter(row => statuses.includes(row.sync_status)).length;
  return { conflictCount: count(["conflict"]), failedCount: count(["failed"]),
    pendingCount: count(["pending_create", "pending_update"]), syncingCount: count(["syncing"]), totalRegistered: rows.length };
}

async function getAttendanceDailyRecords(input: StateUpdateScope & {
    subjectRecordId: string;
}) {
    input = { historyMode: "append", uniqueness: "subject-date", ...input };
    const db = await getDatabase();
    let result: Awaited<ReturnType<StateUpdateOfflineStore["getAttendanceDailyRecords"]>> = [];
    // One coherent, scoped read: do not rejoin the secondary queue for each SQL.
    await db.withTransactionAsync(async transaction => {
    const date = normalizeStateUpdateLogicalDate(input.date);
    const prepared=await getAppViewDefinition(input.ownerKey,input.contractId,input.appViewId,transaction),view=prepared?.definition.appView;
    const rows=(await stateUpdateRows(transaction, input, { subjectRecordId: input.subjectRecordId })).filter(row => { const v = JSON.parse(row.values_json); return v.subjectRecordId === input.subjectRecordId && normalizeStateUpdateLogicalDate(v.date) === date; });
    if(view?.type==="WORKFLOW" && view.config.workflowKey==="attendance" && view.config.captureTime) rows.sort((a,b)=>{const x=JSON.parse(a.values_json).captureTime?.value??"",y=JSON.parse(b.values_json).captureTime?.value??"";return x<y?1:x>y?-1:a.local_id.localeCompare(b.local_id);});
    result = rows.map(row => ({
        ...normalizeStateUpdateRecord(mapStateUpdateStorageRow(row)), serverRecordId: stateUpdateLogicalRemoteId(row) ?? undefined,
    }));
    }, "transaction:state-update-subject-read");
    return result;
}

async function listStateUpdateLatest(input: StateUpdateScope & { page?: number; pageSize?: number; search?: string; searchFieldId?: string }) {
  let matchingSubjects: Set<string> | undefined;
  const prepared = await getAppViewDefinition(input.ownerKey, input.contractId, input.appViewId);
  const view=prepared?.definition.appView;
  const sourceId=view?.type==="WORKFLOW"?view.config.sourceEntityTypeId:undefined;
  const comparison=typeof sourceId==="string"?cachedWorkflowComparison(prepared?.definition,sourceId):undefined;
  if(!comparison&&input.search?.trim()&&typeof sourceId==="string"){const definition=await getEntityDefinition(input.contractId,sourceId);if(definition?.definition.fields.some(f=>fieldSearchComparison(f.config)))throw new SearchComparisonError("La comparación actual no está preparada para esta experiencia.","SEARCH_COMPARISON_CACHE_UNAVAILABLE");}
  if (input.searchFieldId !== undefined || (input.search?.trim() && comparison?.fields.some(f=>f.policy))) {
    const view = prepared?.definition.appView;
    const sourceEntityTypeId = view?.type === "WORKFLOW" ? view.config.sourceEntityTypeId : undefined;
    if (typeof sourceEntityTypeId !== "string") throw new CodeSearchCacheError();
    const field = input.searchFieldId!==undefined?cachedWorkflowCodeSearchField(prepared?.definition, input.searchFieldId, sourceEntityTypeId):undefined;
    const found = await listCachedRecords({ ownerKey: input.ownerKey, contractId: input.contractId, entityTypeId: sourceEntityTypeId, pageSize: Number.MAX_SAFE_INTEGER, search: input.search, searchFieldKey: field?.key, workflowComparison:comparison,workflowSearchFieldId:input.searchFieldId });
    matchingSubjects = new Set(found.records.map(record => record.serverId ?? record.id));
  }
  const db = await getDatabase();
  const date = normalizeStateUpdateLogicalDate(input.date), dated = usesDatedSubjectHistory(input);
  const page = input.page && input.page > 0 ? input.page : 1, pageSize = input.pageSize && input.pageSize > 0 ? input.pageSize : 20;
  const rows = (await stateUpdateRows(db, input)).filter(row => {
    const v = JSON.parse(row.values_json);
    return (dated && row.sync_status === "synced" ? !!stateUpdateEventDate(row, input) : (!date || normalizeStateUpdateLogicalDate(v.date) === date)) &&
      (matchingSubjects ? matchingSubjects.has(v.subjectRecordId) : (!input.search?.trim() || v.subjectDisplayName.toLowerCase().includes(input.search.trim().toLowerCase())));
  });
  const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
  const captureOrder=view?.type==="WORKFLOW" && view.config.workflowKey==="attendance" && !!view.config.captureTime;
  rows.sort((a, b) => captureOrder ? compare(JSON.parse(b.values_json).captureTime?.value??"",JSON.parse(a.values_json).captureTime?.value??"") || compare(stateUpdateLogicalRemoteId(a)??a.local_id,stateUpdateLogicalRemoteId(b)??b.local_id) : dated
    ? compare(stateUpdateEventDate(b, input) ?? "", stateUpdateEventDate(a, input) ?? "") ||
      compare(stateUpdateLogicalRemoteId(a) ?? "", stateUpdateLogicalRemoteId(b) ?? "") || compare(a.local_id, b.local_id)
    : compare(b.cached_at, a.cached_at) || compare(a.local_id, b.local_id));
  return { items: rows.slice((page - 1) * pageSize, page * pageSize).map(row => {
    const record = normalizeStateUpdateRecord(mapStateUpdateStorageRow(row));
    return { ...(record.captureTime?{captureTime:record.captureTime as CaptureTimeRead}:{}), ...(record.eventOccurredAt?{eventOccurredAt:record.eventOccurredAt}:{}), ...stateUpdateScheduleMetadata(record), date: record.date ?? null, extraValues: record.extraValues, extraValuesFormat: record.extraValuesFormat, recordId: record.localRecordId,
      stateValues: record.stateValues.map(value => ({ ...value, label: record.syncStatus === "pending" && value.label ? `${value.label} (por sincronizar)` : value.label })),
      subject: record.subject, updatedAt: record.updatedAt ?? row.cached_at };
  }), pagination: { page, pageSize, total: rows.length, hasMore: page * pageSize < rows.length } };
}

async function listStateUpdateConflicts(input: StateUpdateScope) {
  const db = await getDatabase();
  const date = normalizeStateUpdateLogicalDate(input.date);
  const rows = await db.getAllAsync<EntityRecordRow & { selected_client_request_id: string }>(
    `
      SELECT entity_records.*, (SELECT client_request_id FROM pending_operations
        WHERE pending_operations.owner_key = entity_records.owner_key
          AND pending_operations.contract_id = entity_records.contract_id
          AND pending_operations.entity_type_id = entity_records.entity_type_id
          AND pending_operations.local_record_id = entity_records.local_id
          AND operation IN ('STATE_UPDATE', 'STATE_UPDATE_INDEPENDENT') LIMIT 1) AS selected_client_request_id
      FROM entity_records
      WHERE owner_key = ?
        AND contract_id = ?
        AND entity_type_id = ?
        AND sync_status = 'conflict'
        AND json_extract(values_json, '$.appViewId') = ?
        AND (? IS NULL OR substr(json_extract(values_json, '$.date'), 1, 10) = ?)
      ORDER BY cached_at DESC, display_name ASC
    `,
    input.ownerKey,
    input.contractId,
    input.targetEntityTypeId,
    input.appViewId,
    date ?? null,
    date ?? null,
  );

  return rows.filter(row => !input.identity || compositeIdentityKey(JSON.parse(row.values_json).identity) === compositeIdentityKey(input.identity))
    .map((row) => normalizeStateUpdateRecord(mapStateUpdateStorageRow(row), row.selected_client_request_id));
}

async function getStateUpdateResolutionOutcome(input: StateUpdateScope & { localRecordId: string; clientRequestId: string }) {
  const db = await getDatabase();
  let outcome: "confirmed" | "pending" | "conflict" | "failed" | "superseded" | "discarded" = "superseded";
  await db.withTransactionAsync(async (transaction) => {
    const record = await getCachedRecordFromDatabase(transaction, {
      ownerKey: input.ownerKey, contractId: input.contractId,
      entityTypeId: input.targetEntityTypeId, recordId: input.localRecordId,
    });
    if(!record){const key="state_update_independent_resolution:"+JSON.stringify([input.ownerKey,input.contractId,input.appViewId,input.localRecordId,input.clientRequestId]);const row=await transaction.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",key);if(row){const archive=JSON.parse(row.value);if(archive.receipt?.intentRequestId===input.clientRequestId&&archive.receipt?.action==="DISCARD"&&archive.receipt?.result?.result==="DISCARDED"&&normalizeStateUpdateLogicalDate(archive.original?.date)===normalizeStateUpdateLogicalDate(input.date))outcome="discarded";}return;}
    const operation = await getStateUpdatePendingOperation(transaction, input.ownerKey, input.localRecordId);
    const values = record?.values as OfflineStateUpdateValues | undefined;
    if (!record || record.localId !== input.localRecordId || values?.appViewId !== input.appViewId ||
        ((input.identity || values.identity) && compositeIdentityKey(values.identity) !== compositeIdentityKey(input.identity)) ||
        normalizeStateUpdateLogicalDate(values.date) !== normalizeStateUpdateLogicalDate(input.date) ||
        values.clientRequestId !== input.clientRequestId ||
        (operation && (operation.clientRequestId !== input.clientRequestId || operation.contractId !== input.contractId ||
          operation.entityTypeId !== input.targetEntityTypeId))) return;
    if (!operation) {
      if (record.syncStatus === "synced" && record.serverId && record.remoteUpdatedAt) outcome = "confirmed";
      return;
    }
    outcome = record.syncStatus === "conflict" ? "conflict" : record.syncStatus === "failed" ? "failed" : "pending";
  }, "transaction:state-update-resolution-result");
  return outcome;
}

async function preparePendingUpdateCommand(
  operation: PendingOperation,
): Promise<PreparedRecordUpdate> {
  if (operation.operation !== "UPDATE") {
    throw new Error("Solo UPDATE puede preparar un comando PATCH.");
  }

  const db = await getDatabase();
  let prepared: PreparedRecordUpdate | null = null;

  await db.withTransactionAsync(async (transaction) => {
    const currentOperation = await readPendingOperationInTransaction(
      transaction,
      operation.id,
    );
    if (!currentOperation) {
      throw new Error("La operacion UPDATE ya no esta disponible.");
    }

    const existingCommand = readRecordUpdateCommand(currentOperation.payload);
    if (existingCommand) {
      prepared = {
        command: existingCommand,
        operation: operationForRecordUpdateCommand(
          currentOperation,
          existingCommand,
        ),
        recovering: true,
      };
      return;
    }

    const version = await transaction.getFirstAsync<{
      remote_updated_at: string | null;
    }>(
      `
        SELECT remote_updated_at
        FROM entity_records
        WHERE local_id = ?
          AND owner_key = ?
          AND contract_id = ?
          AND entity_type_id = ?
        LIMIT 1
      `,
      operation.localRecordId,
      operation.ownerKey,
      operation.contractId,
      operation.entityTypeId,
    );

    if (!version?.remote_updated_at) {
      prepared = { command: null, operation, recovering: false };
      return;
    }

    const intentId = recordIntentId(operation);
    const command: RecordUpdateCommand = {
      clientRequestId: intentId,
      expectedUpdatedAt: version.remote_updated_at,
      intentId,
      values: (operation.payload as OfflineRecordPayload).values,
    };
    const currentPayload = currentOperation.payload as OfflineRecordPayload;
    const nextPayload: OfflineRecordPayload = {
      ...currentPayload,
      ...(isSameRecordIntent(currentOperation, operation) ? { intentId } : {}),
      sentCommand: command,
    };

    await transaction.runAsync(
      `
        UPDATE pending_operations
        SET payload_json = ?,
            updated_at = ?
          WHERE id = ?
          AND owner_key = ?
          AND contract_id = ?
          AND entity_type_id = ?
      `,
      JSON.stringify(nextPayload),
      new Date().toISOString(),
      operation.id,
      operation.ownerKey,
      operation.contractId,
      operation.entityTypeId,
    );

    prepared = {
      command,
      operation: operationForRecordUpdateCommand(operation, command),
      recovering: false,
    };
  }, "transaction:records-prepare-update-command");

  if (!prepared) throw new Error("No fue posible preparar el comando PATCH.");
  return prepared;
}

async function markPendingOperationSyncing(operationId: string, expected?: PendingOperation) {
  const db = await getDatabase();
  const now = new Date().toISOString();

  let claimed=false;
  await db.withTransactionAsync(async (transaction) => {
    const current = await readPendingOperationInTransaction(transaction, operationId);
    if (expected && (!current || !sameRecordOperation(current, expected) || !isSameRecordIntent(current, expected))) return;
    if (current?.operation === "CREATE") {
      const command = recordCreateCommand(current);
      if (expected && !sameCreateCommand(current, expected)) return;
      if (!Object.hasOwn(current.payload, "sentCreateCommand")) {
        await transaction.runAsync("UPDATE pending_operations SET payload_json = ? WHERE id = ?",
          JSON.stringify({ ...current.payload, sentCreateCommand: command }), current.id);
      }
    }
    claimed=true;
    await transaction.runAsync(
      `
        UPDATE pending_operations
        SET attempts = attempts + 1,
            updated_at = ?,
            last_error_code = NULL,
            last_error_message = NULL
        WHERE id = ?
      `,
      now,
      operationId,
    );

    await transaction.runAsync(
      `
        UPDATE entity_records
        SET sync_status = 'syncing',
            sync_error_code = NULL,
            sync_error_message = NULL
        WHERE local_id = (
          SELECT local_record_id
          FROM pending_operations
          WHERE id = ?
        )
      `,
      operationId,
    );
  }, "transaction:records-mark-syncing");
  return claimed;
}

async function listPendingStateUpdateOperations(ownerKey: string) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PendingOperationRow>(
    `
      SELECT pending_operations.*
      FROM pending_operations
      INNER JOIN entity_records ON entity_records.local_id = pending_operations.local_record_id
      WHERE pending_operations.owner_key = ?
        AND pending_operations.operation IN (?, ?)
        AND entity_records.sync_status IN ('pending_create', 'pending_update', 'syncing')
      ORDER BY pending_operations.created_at ASC
    `,
    ownerKey,
    STATE_UPDATE_OPERATION,
    INDEPENDENT_STATE_UPDATE_OPERATION,
  );

  return rows.map(mapPendingOperationRow);
}

async function getStateUpdateOutboxDiagnostics(ownerKey: string): Promise<StateUpdateOutboxDiagnostics> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<StateUpdateOutboxDiagnosticsRow>(
    `
      SELECT
        pending_operations.*,
        entity_records.sync_status AS record_sync_status,
        entity_records.sync_error_code AS record_sync_error_code,
        entity_records.sync_error_message AS record_sync_error_message,
        entity_records.cached_at AS record_cached_at,
        app_view_definitions.definition_json AS definition_json,
        app_view_definitions.status AS definition_status,
        app_view_definitions.workflow_key AS definition_workflow_key
      FROM pending_operations
      LEFT JOIN entity_records ON entity_records.local_id = pending_operations.local_record_id
      LEFT JOIN app_view_definitions ON app_view_definitions.owner_key = pending_operations.owner_key
        AND app_view_definitions.contract_id = pending_operations.contract_id
        AND app_view_definitions.app_view_id = json_extract(pending_operations.payload_json, '$.appViewId')
      WHERE pending_operations.owner_key = ?
        AND pending_operations.operation IN (?, 'STATE_UPDATE_INDEPENDENT')
      ORDER BY pending_operations.created_at ASC
    `,
    ownerKey,
    STATE_UPDATE_OPERATION,
  );
  const operations = rows.map(mapStateUpdateOutboxDiagnosticsRow);
  const localRows = await db.getAllAsync<StateUpdateLocalRecordDiagnosticsRow>(
    `
      SELECT
        entity_records.*,
        pending_operations.id AS pending_operation_id,
        app_view_definitions.definition_json AS definition_json,
        app_view_definitions.status AS definition_status,
        app_view_definitions.workflow_key AS definition_workflow_key
      FROM entity_records
      LEFT JOIN pending_operations ON pending_operations.owner_key = entity_records.owner_key
        AND pending_operations.local_record_id = entity_records.local_id
        AND pending_operations.operation IN (?, 'STATE_UPDATE_INDEPENDENT')
      LEFT JOIN app_view_definitions ON app_view_definitions.owner_key = entity_records.owner_key
        AND app_view_definitions.contract_id = entity_records.contract_id
        AND app_view_definitions.app_view_id = json_extract(entity_records.values_json, '$.appViewId')
      WHERE entity_records.owner_key = ?
        AND json_extract(entity_records.values_json, '$.appViewId') IS NOT NULL
        AND (
          app_view_definitions.definition_json IS NULL
          OR app_view_definitions.workflow_key IN ('attendance', 'state-update')
          OR json_extract(app_view_definitions.definition_json, '$.kind') = 'state-update'
        )
      ORDER BY entity_records.cached_at DESC
    `,
    STATE_UPDATE_OPERATION,
    ownerKey,
  );
  const localRecords = localRows.map(mapStateUpdateLocalRecordDiagnosticsRow);
  const localCount = (status: RecordSyncStatus) => localRecords.filter((record) => record.syncStatus === status).length;
  const attendanceDerivedPendingCount = localRecords.filter((record) =>
    isStateUpdateCompatibleWorkflow(record.workflowKey) &&
    (record.syncStatus === "pending_create" ||
      record.syncStatus === "pending_update" ||
      record.syncStatus === "syncing" ||
      record.syncStatus === "failed" ||
      record.syncStatus === "conflict")
  ).length;
  const orphanedLocalChange = localRecords.filter((record) => record.recoveryState === "ORPHANED_LOCAL_CHANGE").length;
  const remoteSnapshotRepairable = localRecords.filter((record) => record.recoveryState === "REMOTE_SNAPSHOT_REPAIRABLE").length;

  return {
    consistency: operations.length === 0 && attendanceDerivedPendingCount > 0 ? "MISMATCH" : "OK",
    localRecords,
    operations,
    summary: {
      attendanceDerivedPendingCount,
      conflict: operations.filter((operation) => operation.syncStatus === "conflict").length,
      eligibleForAutoSync: operations.filter((operation) => operation.retryable).length,
      failed: operations.filter((operation) => operation.syncStatus === "failed").length,
      localConflict: localCount("conflict"),
      localFailed: localCount("failed"),
      localPendingCreate: localCount("pending_create"),
      localPendingUpdate: localCount("pending_update"),
      localSynced: localCount("synced"),
      localSyncing: localCount("syncing"),
      localTotal: localRecords.length,
      orphanedLocalChange,
      remoteSnapshotRepairable,
      pendingCreate: operations.filter((operation) => operation.syncStatus === "pending_create").length,
      pendingUpdate: operations.filter((operation) => operation.syncStatus === "pending_update").length,
      stateUpdateTotalLocal: operations.length,
      syncing: operations.filter((operation) => operation.syncStatus === "syncing").length,
    },
  };
}

async function getStateUpdatePendingOperation(db: SQLite.SQLiteDatabase, ownerKey: string, localRecordId: string) {
  const row = await db.getFirstAsync<PendingOperationRow>(
    `
      SELECT *
      FROM pending_operations
      WHERE owner_key = ? AND local_record_id = ? AND operation IN (?, ?)
      LIMIT 1
    `,
    ownerKey,
    localRecordId,
    STATE_UPDATE_OPERATION,
    INDEPENDENT_STATE_UPDATE_OPERATION,
  );

  return row?.id ? mapPendingOperationRow(row) : null;
}

async function markStateUpdateOperationSyncing(operationId: string, expectedRequestId?: string) {
  const db = await getDatabase();
  let claimed = false;
  await db.withTransactionAsync(async transaction => {
    const operation = await readPendingOperationInTransaction(transaction, operationId);
    if (!operation || !isStateUpdateOperation(operation.operation) ||
        (expectedRequestId && operation.clientRequestId !== expectedRequestId) ||
        !Array.isArray((operation.payload as OfflineStateUpdatePayload).stateValues) ||
        !await isCurrentStateUpdateOperation(transaction, operation)) return;
    await transaction.runAsync(`UPDATE pending_operations SET attempts=attempts+1,updated_at=?,last_error_code=NULL,last_error_message=NULL,
      payload_json=json_remove(payload_json,'$.lastErrorDetails','$.lastErrorHttpStatus','$.localDelivery') WHERE id=? AND client_request_id=?`,
      new Date().toISOString(), operation.id, operation.clientRequestId);
    await transaction.runAsync("UPDATE entity_records SET sync_status='syncing',sync_error_code=NULL,sync_error_message=NULL WHERE local_id=?", operation.localRecordId);
    claimed = true;
  }, "transaction:state-update-mark-syncing");
  return claimed;
}

async function completePendingOperation(operation: PendingOperation, record: EntityRecord, acknowledgement?: RecordCreateAcknowledgement) {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async (transaction) => {
    const currentOperation = await readPendingOperationInTransaction(transaction, operation.id);
    if (!currentOperation || !sameRecordOperation(currentOperation, operation)) {
      return;
    }
    if (operation.operation === "CREATE" && !sameCreateCommand(currentOperation, operation)) return;
    if(acknowledgement && (operation.operation!=="CREATE" || acknowledgement.version!==1 ||
       !["original","identity-only"].includes(acknowledgement.kind) || acknowledgement.clientRequestId!==operation.clientRequestId || acknowledgement.recordId!==record.id)) {
      throw new OpcoApiError("La confirmación no corresponde al comando original.","CREATE_EVIDENCE_INVALID",409);
    }
    const wasSuperseded = !isSameRecordIntent(currentOperation, operation);

    const protectedAlias = await transaction.getFirstAsync<{ local_id: string }>(
      `SELECT r.local_id FROM entity_records r
       WHERE r.owner_key = ? AND r.contract_id = ? AND r.entity_type_id = ?
         AND r.server_id = ? AND r.local_id <> ?
         AND (r.sync_status <> 'synced' OR EXISTS (
           SELECT 1 FROM pending_operations p WHERE p.local_record_id = r.local_id
         )) LIMIT 1`,
      operation.ownerKey, operation.contractId, operation.entityTypeId, record.id, operation.localRecordId,
    );
    if (protectedAlias) {
      throw new RecordLocalIdentityConflictError();
    }

    const duplicate = await transaction.getFirstAsync<EntityRecordRow>(
      `SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND server_id=? AND local_id<>? LIMIT 1`,
      operation.ownerKey, operation.contractId, operation.entityTypeId, record.id, operation.localRecordId,
    );
    if (duplicate && !Number.isFinite(Date.parse(duplicate.remote_updated_at ?? ""))) {
      throw new OpcoApiError("La copia remota duplicada no tiene una versión verificable. Se conservan los registros para revisión.", "RECORD_ACK_VERSION_UNAVAILABLE", 409);
    }
    const newerRemote = duplicate && Date.parse(duplicate.remote_updated_at ?? "") > Date.parse(record.updatedAt)
      ? mapRecordRow(duplicate) : null;

    await transaction.runAsync(
      `
        DELETE FROM entity_records
        WHERE owner_key = ?
          AND contract_id = ?
          AND entity_type_id = ?
          AND server_id = ?
          AND local_id <> ?
          AND sync_status = 'synced'
          AND NOT EXISTS (
            SELECT 1 FROM pending_operations p WHERE p.local_record_id = entity_records.local_id
          )
      `,
      operation.ownerKey,
      operation.contractId,
      operation.entityTypeId,
      record.id,
      operation.localRecordId,
    );

    if(wasSuperseded && acknowledgement?.kind==="identity-only") {
      // CREATE is accepted, but the original A version is unavailable. C is conflict
      // evidence only, never the base of B. Existing conflict storage is rollback-readable.
      await transaction.runAsync(`UPDATE pending_operations SET id=?, operation='UPDATE', server_record_id=?,
        payload_json=json_remove(payload_json,'$.sentCommand','$.sentCreateCommand'),
        last_error_code='CREATE_BASE_UNAVAILABLE',last_error_message=? WHERE id=?`,
        `update_${operation.localRecordId}`,record.id,"La creación está confirmada; falta su versión original para enviar tu edición posterior.",operation.id);
      await transaction.runAsync("UPDATE entity_records SET server_id=?,remote_updated_at=NULL WHERE local_id=?",record.id,operation.localRecordId);
      await markRecordConflict(transaction,{localRecordId:operation.localRecordId,remoteRecord:newerRemote??record,
        syncErrorCode:"CREATE_BASE_UNAVAILABLE",syncErrorMessage:"La creación está confirmada. Conservamos tu edición; confirma cómo resolverla frente a la versión actual de Opco."});
      return;
    }

    if (wasSuperseded) {
      if (operation.operation === "CREATE") {
        await transaction.runAsync(
          `
            UPDATE pending_operations
            SET id = ?,
                operation = 'UPDATE',
                server_record_id = ?,
                payload_json = json_remove(payload_json, '$.sentCommand', '$.sentCreateCommand'),
                last_error_code = NULL,
                last_error_message = NULL
            WHERE id = ?
          `,
          `update_${operation.localRecordId}`,
          record.id,
          operation.id,
        );
      } else {
        await transaction.runAsync(
          `
            UPDATE pending_operations
            SET payload_json = json_remove(payload_json, '$.sentCommand'),
                last_error_code = NULL,
                last_error_message = NULL
            WHERE id = ?
          `,
          operation.id,
        );
      }

      await transaction.runAsync(
        `
          UPDATE entity_records
          SET server_id = ?,
              remote_updated_at = ?,
              sync_status = 'pending_update',
              sync_error_code = NULL,
              sync_error_message = NULL,
              conflict_remote_values_json = NULL,
              conflict_remote_display_name = NULL,
              conflict_remote_updated_at = NULL
          WHERE local_id = ?
        `,
        record.id,
        record.updatedAt,
        operation.localRecordId,
      );
      if (newerRemote) await markRecordConflict(transaction, {
        localRecordId: operation.localRecordId, remoteRecord: newerRemote,
        syncErrorCode: "REMOTE_VERSION_CHANGED",
        syncErrorMessage: "Este registro cambió en Opco después de la escritura confirmada. Se conserva tu cambio local.",
      });
      return;
    }

    const confirmedRecord = newerRemote ?? record;
    await transaction.runAsync(`DELETE FROM pending_operations WHERE id = ?`, operation.id);

    const remaining = await transaction.getFirstAsync<{ total: number }>(
      `SELECT COUNT(*) AS total FROM pending_operations WHERE local_record_id = ?`,
      operation.localRecordId,
    );
    const nextStatus: RecordSyncStatus = remaining?.total ? "pending_update" : "synced";

    await transaction.runAsync(
      `
        UPDATE entity_records
        SET server_id = ?,
            display_name = ?,
            values_json = ?,
            remote_updated_at = ?,
            cached_at = ?,
            sync_status = ?,
            sync_error_code = NULL,
            sync_error_message = NULL,
            conflict_remote_values_json = NULL,
            conflict_remote_display_name = NULL,
            conflict_remote_updated_at = NULL
        WHERE local_id = ?
      `,
      confirmedRecord.id,
      confirmedRecord.displayName,
      JSON.stringify(confirmedRecord.values),
      confirmedRecord.updatedAt,
      now,
      nextStatus,
      operation.localRecordId,
    );
  }, "transaction:records-complete");
}

async function completeStateUpdateOperation(
  operation: PendingOperation,
  result: Extract<StateUpdateBatchResult, { result: "CREATED" | "UNCHANGED" | "UPDATED" }>,
) {
  const db = await getDatabase();

  await db.withTransactionAsync(async (transaction) => {
    await completeStateUpdateOperationInTransaction(transaction, operation, result);
  }, "transaction:state-update-complete");
  // Invalidate observers only after this individual receipt has committed. A
  // different queued operation may keep the batch/provider running indefinitely.
  // The notification is not ACK proof: readers must check their exact intention.
  notifyLocalDatabaseCacheChangeListeners({ kind: "sync", ownerKey: operation.ownerKey, contractId: operation.contractId });
}

async function completeStateUpdateOperationInTransaction(
  db: SQLite.SQLiteDatabase,
  operation: PendingOperation,
  result: Extract<StateUpdateBatchResult, { result: "CREATED" | "UNCHANGED" | "UPDATED" }>,
) {
  if (!await isCurrentStateUpdateOperation(db, operation)) return;
  const payload = operation.payload as OfflineStateUpdatePayload;
  if(payload.independentOperation && (!result.operationReceipt || result.operationReceipt.version!==1 || result.operationReceipt.clientRequestId!==operation.clientRequestId || result.operationReceipt.outcome!=="ACCEPTED" || result.operationReceipt.policyKey!==payload.independentOperation.policyKey))throw new OpcoApiError("No se pudo acreditar la confirmación de tu operación. La intención se conserva.","OPERATION_PROVENANCE_UNVERIFIED",409);
  if (result.subjectRecordId !== payload.subjectRecordId ||
      (payload.expectedRecordId && result.recordId !== payload.expectedRecordId)) {
    throw new OpcoApiError("Opco devolvio un registro distinto de la intencion seleccionada.", "STATE_UPDATE_RESULT_IDENTITY_MISMATCH", 422);
  }
  if (payload.writeCommand && JSON.stringify(workflowWriteMetadata(payload)) !== JSON.stringify(workflowWriteMetadata(result))) throw new WorkflowWriteReviewError("WORKFLOW_COMMAND_RECEIPT_INCOMPATIBLE");
  const sentSchedule = stateUpdateScheduleMetadata(payload);
  const acknowledgedSchedule = stateUpdateScheduleMetadata(result);
  if (Object.keys(acknowledgedSchedule).length && canonicalScheduleMetadata(stateUpdateScheduleRequest(sentSchedule)) !== canonicalScheduleMetadata(stateUpdateScheduleRequest(acknowledgedSchedule))) {
    throw new StateUpdateScheduleReviewError();
  }
  const values: OfflineStateUpdateValues = {
    ...(payload.independentOperation?{independentOperation:payload.independentOperation}:{}),
    ...(result.operationReceipt?{operationReceipt:result.operationReceipt}:{}),
    ...attendanceRepetitionMetadata(payload),
    ...workflowWriteMetadata(payload),
    ...sentSchedule,
    ...acknowledgedSchedule,
    clientRequestId: operation.clientRequestId,
    appViewId: payload.appViewId,
    date: payload.date,
    identity: payload.identity,
    expectedUpdatedAt: null,
    extraValues: payload.extraValues,
    stateValues: payload.stateValues.map((value) => ({
      fieldId: value.fieldId,
      label: value.label ?? null,
      optionId: value.optionId ?? null,
      value: value.value,
    })),
    subjectDisplayName: payload.subjectDisplayName,
    subjectRecordId: payload.subjectRecordId,
  };

  if (payload.captureTime) {
    assertCaptureAck(result,payload);
    if (!result.captureTime || JSON.stringify(asCaptureCommand(result.captureTime))!==JSON.stringify(asCaptureCommand(payload.captureTime))) throw new OpcoApiError("El ACK no acredita la captura original.","CAPTURE_TIME_ACK_INCOMPATIBLE",409);
    values.captureTime = result.captureTime; values.eventOccurredAt = result.captureTime.value ?? undefined;
  }
  await persistStateUpdateReceipt(db, operation, result.recordId, values, result.updatedAt, true);
}

async function persistStateUpdateReceipt(db: SQLite.SQLiteDatabase, operation: PendingOperation,
  remoteId: string, values: OfflineStateUpdateValues, updatedAt: string | null, inheritIntentExtraFormat = false) {
  const payload = operation.payload as OfflineStateUpdatePayload;
  const raw = await db.getFirstAsync<EntityRecordRow>("SELECT * FROM entity_records WHERE local_id=?", operation.localRecordId);
  if (!raw) throw new Error("La intencion seleccionada ya no existe.");
  const decoded = JSON.parse(raw.values_json) as OfflineStateUpdateValues;
  if(!values.captureTime && !values.eventOccurredAt&&decoded.eventOccurredAt)values.eventOccurredAt=decoded.eventOccurredAt;
  const scope = await stateUpdateV10Scope(db, { ownerKey: operation.ownerKey, contractId: operation.contractId,
    appViewId: payload.appViewId, targetEntityTypeId: operation.entityTypeId, date: payload.date,
    identity: payload.identity, dateFieldId: payload.snapshotDateFieldId, historyMode: payload.historyMode, uniqueness: payload.uniqueness });
  scope.configuration = decoded.snapshotConfiguration ?? payload.snapshotConfiguration ?? scope.configuration;
  if (raw.server_id) await rememberStateUpdateRemote(db, scope, raw.server_id);
  const fieldDate = values.stateValues.find(v => v.fieldId === scope.dateFieldId)?.value;
  const receiptValues: OfflineStateUpdateValues = { ...values,
    extraValuesFormat: values.extraValuesFormat ?? (inheritIntentExtraFormat ? decoded.extraValuesFormat : undefined), clientRequestId: operation.clientRequestId, __opcoStateUpdateIntent: 1,
    __opcoStateUpdateRemote: stateUpdateRemoteBinding(remoteId), snapshotConfiguration: scope.configuration,
    snapshotDateFieldId: scope.dateFieldId, snapshotEventDate: normalizeStateUpdateLogicalDate(typeof fieldDate === "string" ? fieldDate : undefined) ?? null };
  const now = new Date().toISOString();
  await db.runAsync("DELETE FROM pending_operations WHERE id=? AND client_request_id=? AND operation=?", operation.id, operation.clientRequestId, operation.operation);
  await db.runAsync(`UPDATE entity_records SET values_json=?, server_id=?, display_name=?, remote_updated_at=?,
    cached_at=?,sync_status='synced',sync_error_code=NULL,sync_error_message=NULL,
    conflict_remote_values_json=NULL,conflict_remote_display_name=NULL,conflict_remote_updated_at=NULL WHERE local_id=?`,
    JSON.stringify(receiptValues), raw.server_id === remoteId ? remoteId : null, values.subjectDisplayName, updatedAt, now, operation.localRecordId);
  // ACK/Use Opco carries an authoritative receipt, not necessarily a complete configured DTO.
  // It cannot certify coverage. A subsequent full snapshot can verify the projection.
  await persistStateUpdateProjection(db, scope, { ...raw, server_id: remoteId, values_json: JSON.stringify(receiptValues),
    display_name: values.subjectDisplayName, remote_updated_at: updatedAt, cached_at: now, sync_status: "synced",
    sync_error_code: null, sync_error_message: null, conflict_remote_values_json: null,
    conflict_remote_display_name: null, conflict_remote_updated_at: null }, false);
  await invalidateStateUpdateAuthorities(db, scope, payload.subjectRecordId);
  if (payload.date) await db.runAsync("DELETE FROM app_metadata WHERE key=?", attendanceDaySnapshotHydrationKey({ ...scope, date: payload.date }));
  invalidateStateUpdateReads(operation.contractId,payload.appViewId,normalizeStateUpdateLogicalDate(payload.date));
}

async function retryPendingOperation(operation: PendingOperation, code: string, message: string) {
  const db = await getDatabase();

  await db.withTransactionAsync(async (transaction) => {
    await setOperationError(transaction, operation, code, message, operation.operation === "CREATE" ? "pending_create" : "pending_update");
  }, "transaction:records-retry");
}

async function retryStateUpdateOperation(operation: PendingOperation, code: string, message: string) {
  const db = await getDatabase();
  const payload = operation.payload as OfflineStateUpdatePayload;

  await db.withTransactionAsync(async (transaction) => {
    await setOperationError(transaction, operation, code, message,
      payload.expectedUpdatedAt || operation.serverRecordId ? "pending_update" : "pending_create");
  }, "transaction:state-update-retry");
}

async function retryFailedStateUpdateOperations({
  manualRetryToken,
  ownerKey,
}: {
  manualRetryToken?: string | null;
  ownerKey: string;
}) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PendingOperationRow>(
    `
      SELECT pending_operations.*
      FROM pending_operations
      INNER JOIN entity_records ON entity_records.local_id = pending_operations.local_record_id
      WHERE pending_operations.owner_key = ?
        AND pending_operations.operation = ?
        AND entity_records.sync_status = 'failed'
      ORDER BY pending_operations.created_at ASC
    `,
    ownerKey,
    STATE_UPDATE_OPERATION,
  );
  const selectedRows = manualRetryToken
    ? rows.filter((row) => stateUpdateManualRetryToken(row.id) === manualRetryToken)
    : rows;
  const now = new Date().toISOString();

  for (const row of selectedRows) {
    await db.runAsync(
      `
        UPDATE pending_operations
        SET updated_at = ?,
            last_error_code = NULL,
            last_error_message = NULL,
            payload_json = json_remove(payload_json, '$.lastErrorDetails', '$.lastErrorHttpStatus')
        WHERE id = ? AND owner_key = ? AND operation = ?
      `,
      now,
      row.id,
      ownerKey,
      STATE_UPDATE_OPERATION,
    );
    await db.runAsync(
      `
        UPDATE entity_records
        SET sync_status = 'pending_update',
            sync_error_code = NULL,
            sync_error_message = NULL
        WHERE local_id = ?
      `,
      row.local_record_id,
    );
  }

  return selectedRows.length;
}

async function failPendingOperation(operation: PendingOperation, code: string, message: string, details?: unknown, httpStatus?: number | null) {
  const db = await getDatabase();

  await db.withTransactionAsync(async (transaction) => {
    let rejected = operation;
    if (operation.operation === "CREATE") {
      const current = await readPendingOperationInTransaction(transaction, operation.id);
      if (!current || !sameRecordOperation(current, operation)) return;
      const invalidCommand = code === "CREATE_COMMAND_INVALID" || code === "CREATE_COMMAND_UNAVAILABLE";
      if (invalidCommand ? !isSameRecordIntent(current, operation) : !sameCreateCommand(current, operation)) return;
      // This rejection applies to the shared original CREATE command, including later local edits.
      // Preserve the latest payload and stop automatic replay; no replacement key or inferred base.
      rejected = current;
    }
    await setOperationError(transaction, rejected, code, message, "failed", details, httpStatus);
  }, "transaction:records-fail");
}

async function failStateUpdateOperation(operation: PendingOperation, code: string, message: string, details?: unknown, httpStatus?: number | null) {
  const db = await getDatabase();

  await db.withTransactionAsync(async (transaction) => {
    await setOperationError(transaction, operation, code, message, "failed", details, httpStatus);
  }, "transaction:state-update-fail");
}

async function readRecordRemoteUpdatedAt(operation: PendingOperation) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ remote_updated_at: string | null }>(
    `
      SELECT remote_updated_at
      FROM entity_records
      WHERE local_id = ?
      LIMIT 1
    `,
    operation.localRecordId,
  );

  return row?.remote_updated_at ?? null;
}

async function markPendingOperationConflict(operation: PendingOperation, remoteRecord: EntityRecord, code: string, message: string, replacementRejected?: boolean) {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async (transaction) => {
    const currentOperation = await readPendingOperationInTransaction(
      transaction,
      operation.id,
    );
    if (!currentOperation) return;

    const currentPayload = replacementRejected ? currentOperation.payload : await clearPreparedRecordUpdateCommand(
      transaction,
      currentOperation,
      operation,
    );
    if (!isSameRecordIntent(currentOperation, operation)) {
      await markSupersededRecordIntentPending(
        transaction,
        operation.localRecordId,
      );
      return;
    }

    await transaction.runAsync(
      `
        UPDATE pending_operations
        SET updated_at = ?,
            last_error_code = ?,
            last_error_message = ?,
            payload_json = ?
        WHERE id = ?
      `,
      now,
      code,
      message,
      JSON.stringify(replacementRejected ? {...currentPayload,integerReplacementRejected:true,lastErrorHttpStatus:409} : currentPayload),
      operation.id,
    );
    await markRecordConflict(transaction, {
      localRecordId: operation.localRecordId,
      remoteRecord,
      syncErrorCode: code,
      syncErrorMessage: message,
    });
  }, "transaction:records-conflict");
}

async function markStateUpdateOperationConflict(
  operation: PendingOperation,
  result: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>,
) {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const payload = operation.payload as OfflineStateUpdatePayload;
  const remoteValues: OfflineStateUpdateValues = {
    ...(result.operationReceipt?{independentConflict:result.operationReceipt}:{}),
    ...(result.resolutionReviewRequired?{independentReviewRequired:true}:{}),
    ...(result.independentResolutionDisagreement?{independentResolutionDisagreement:result.independentResolutionDisagreement}:{}),
    ...(result.existing.captureTime?{captureTime:result.existing.captureTime}:{}),
    ...(result.existing.eventOccurredAt?{eventOccurredAt:result.existing.eventOccurredAt}:{}),
    ...stateUpdateScheduleMetadata(result.existing),
    remoteRecordId: result.existing.recordId,
    identity: payload.identity,
    appViewId: payload.appViewId,
    date: payload.date,
    expectedUpdatedAt: result.existing.updatedAt,
    extraValues: result.existing.extraValues ?? payload.extraValues,
    extraValuesFormat: result.existing.extraValues !== undefined ? result.existing.extraValuesFormat : undefined,
    stateValues: result.existing.stateValues,
    subjectDisplayName: payload.subjectDisplayName,
    subjectRecordId: result.subjectRecordId,
  };

  await db.withTransactionAsync(async (transaction) => {
    if (!await isCurrentStateUpdateOperation(transaction, operation)) return;
    await transaction.runAsync(
      `
        UPDATE pending_operations
        SET updated_at = ?,
            last_error_code = ?,
            last_error_message = ?
        WHERE id = ?
      `,
      now,
      "CONFLICT",
      "Opco tiene un estado distinto para este registro.",
      operation.id,
    );
    await transaction.runAsync(
      `
        UPDATE entity_records
        SET sync_status = 'conflict',
            sync_error_code = ?,
            sync_error_message = ?,
            conflict_remote_values_json = ?,
            conflict_remote_display_name = ?,
            conflict_remote_updated_at = ?
        WHERE local_id = ?
      `,
      "CONFLICT",
      "Opco tiene un estado distinto para este registro.",
      JSON.stringify(remoteValues),
      payload.subjectDisplayName,
      result.existing.updatedAt,
      operation.localRecordId,
    );
  }, "transaction:state-update-conflict");
}

async function discardStateUpdateLocalChange(input: DiscardStateUpdateConflictInput) {
  const db = await getDatabase();
  await db.withTransactionAsync(async (transaction) => {
    const { existing, operation } = await readSelectedStateUpdateConflict(transaction, input);
    if((operation.payload as OfflineStateUpdatePayload).independentOperation?.kind==="CREATE")throw new Error("Confirma el descarte de tu intención mediante la resolución; el registro original se conserva.");

    const conflictValues = existing.conflictRemoteValues as Record<string, EntityRecordValue> | null;
    if (Object.keys(stateUpdateScheduleMetadata(operation.payload)).length && !Object.keys(stateUpdateScheduleMetadata(conflictValues)).length) {
      throw new StateUpdateScheduleReviewError();
    }

    await transaction.runAsync(
      `DELETE FROM pending_operations WHERE id = ? AND client_request_id = ? AND operation IN (?, 'STATE_UPDATE_INDEPENDENT')`,
      operation.id, operation.clientRequestId, STATE_UPDATE_OPERATION,
    );

    if (!conflictValues) {
      await transaction.runAsync(`DELETE FROM entity_records WHERE local_id = ?`, existing.localId);
      return;
    }

    const remoteId = typeof conflictValues.remoteRecordId === "string" ? conflictValues.remoteRecordId : existing.serverId;
    if (!remoteId) throw new Error("El conflicto remoto no tiene identidad verificable.");
    await persistStateUpdateReceipt(transaction, operation, remoteId,
      conflictValues as unknown as OfflineStateUpdateValues, existing.conflictRemoteUpdatedAt ?? null);
  }, "transaction:state-update-resolve-remote");
}

async function retryFailedRecord({
  contractId,
  entityTypeId,
  ownerKey,
  recordId,
}: {
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
  recordId: string;
}) {
  const db = await getDatabase();
  const cachedDefinition = await getEntityDefinition(contractId, entityTypeId);
  if (!cachedDefinition) {
    throw new Error("No se encontro una definicion local para reintentar el registro.");
  }

  await db.withTransactionAsync(async (transaction) => {
    const existing = await getCachedRecordFromDatabase(transaction, { contractId, entityTypeId, ownerKey, recordId });
    if (!existing || existing.syncStatus !== "failed") {
      throw new Error("No se encontro un registro fallido para reintentar.");
    }
    const row = await transaction.getFirstAsync<PendingOperationRow>(
      `SELECT * FROM pending_operations WHERE owner_key = ? AND local_record_id = ?
       AND operation IN ('CREATE', 'UPDATE') AND contract_id = ? AND entity_type_id = ? LIMIT 1`,
      ownerKey, existing.localId, contractId, entityTypeId);
    if (!row) throw new Error("No se encontro una operacion pendiente para reintentar.");
    const operation = mapPendingOperationRow(row);
    const payload = operation.payload as OfflineRecordPayload;
    if (operation.operation === "CREATE" && Object.hasOwn(payload, "sentCreateCommand")) recordCreateCommand(operation);
    const preserveCreate = operation.operation === "CREATE" && operation.attempts > 0 && !isRejectedCreateInput(operation);
    const payloadValues = normalizeRecordValuesForPersistence(cachedDefinition.definition.fields, existing.values);
    const nextPayload: OfflineRecordPayload = operation.operation === "CREATE"
      ? { ...payload, clientRequestId: operation.clientRequestId, values: preserveCreate ? payload.values : payloadValues }
      : { values: payloadValues };
    if (operation.operation === "CREATE" && isRejectedCreateInput(operation)) delete nextPayload.sentCreateCommand;
    delete nextPayload.lastErrorDetails;
    delete nextPayload.lastErrorHttpStatus;
    const now = new Date().toISOString();
    await transaction.runAsync(
      `UPDATE pending_operations SET payload_json = ?, updated_at = ?, attempts = ?,
       last_error_code = NULL, last_error_message = NULL WHERE id = ?`,
      JSON.stringify(nextPayload), now, isRejectedCreateInput(operation) ? 0 : operation.attempts, operation.id);
    await transaction.runAsync(
      `UPDATE entity_records SET sync_status = ?, sync_error_code = NULL,
       sync_error_message = NULL WHERE local_id = ?`,
      operation.operation === "CREATE" ? "pending_create" : "pending_update", existing.localId);
  }, "transaction:records-retry-failed");

  const record = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId });

  if (!record) {
    throw new Error("No fue posible leer el registro reintentado.");
  }

  return record;
}

async function discardFailedRecord({
  api,
  contractId,
  entityTypeId,
  ownerKey,
  recordId,
  token,
}: {
  api: Pick<OpcoApi, "getEntityRecord">;
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
  recordId: string;
  token: string;
}) {
  const db = await getDatabase();
  const existing = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId });

  if (!existing || existing.syncStatus !== "failed") {
    throw new Error("No se encontro un registro fallido para descartar.");
  }

  const operation = await db.getFirstAsync<PendingOperationRow>(
    `
      SELECT *
      FROM pending_operations
      WHERE owner_key = ? AND local_record_id = ?
        AND contract_id = ? AND entity_type_id = ? AND operation IN ('CREATE', 'UPDATE')
      LIMIT 1
    `,
    ownerKey,
    existing.localId,
    contractId,
    entityTypeId,
  );

  if (!operation) {
    throw new Error("No se encontro una operacion pendiente para descartar.");
  }
  const selectedOperation = mapPendingOperationRow(operation);

  if (operation.operation === "CREATE") {
    if (existing.serverId || operation.server_record_id) {
      throw new Error("No se puede descartar como CREATE un registro con identidad remota.");
    }

    await db.withTransactionAsync(async (transaction) => {
      await assertRecordResolutionSelection(transaction, existing, selectedOperation, "failed");
      await transaction.runAsync(`DELETE FROM pending_operations WHERE id = ?`, operation.id);
      await transaction.runAsync(`DELETE FROM entity_records WHERE local_id = ?`, existing.localId);
    }, "transaction:records-discard-create");

    return null;
  }

  const remoteRecordId = operation.server_record_id ?? existing.serverId;

  if (!remoteRecordId) {
    throw new Error("No se puede restaurar un UPDATE sin registro remoto.");
  }

  const remote = await api.getEntityRecord(token, contractId, entityTypeId, remoteRecordId);

  if (remote.record.id !== remoteRecordId) {
    throw new Error("La respuesta remota no corresponde al registro que se intentaba restaurar.");
  }

  const now = new Date().toISOString();

  await db.withTransactionAsync(async (transaction) => {
    await assertRecordResolutionSelection(transaction, existing, selectedOperation, "failed");
    await transaction.runAsync(`DELETE FROM pending_operations WHERE id = ?`, operation.id);
    await transaction.runAsync(
      `
        UPDATE entity_records
        SET server_id = ?,
            display_name = ?,
            values_json = ?,
            remote_updated_at = ?,
            cached_at = ?,
            sync_status = 'synced',
            sync_error_code = NULL,
            sync_error_message = NULL,
            conflict_remote_values_json = NULL,
            conflict_remote_display_name = NULL,
            conflict_remote_updated_at = NULL
        WHERE local_id = ?
      `,
      remote.record.id,
      remote.record.displayName,
      JSON.stringify(remote.record.values),
      remote.record.updatedAt,
      now,
      existing.localId,
    );
  }, "transaction:records-discard-update");

  return getCachedRecord({ contractId, entityTypeId, ownerKey, recordId: existing.localId });
}

async function assertRecordResolutionSelection(
  db: SQLite.SQLiteDatabase,
  selectedRecord: CachedEntityRecord,
  selectedOperation: PendingOperation,
  expectedStatus: "failed" | "conflict",
) {
  const currentRecord = await getCachedRecordFromDatabase(db, {
    ownerKey: selectedOperation.ownerKey, contractId: selectedOperation.contractId,
    entityTypeId: selectedOperation.entityTypeId, recordId: selectedRecord.localId,
  });
  const currentOperation = await readPendingOperationInTransaction(db, selectedOperation.id);
  if (!currentRecord || currentRecord.syncStatus !== expectedStatus || !currentOperation ||
      !sameRecordOperation(currentOperation, selectedOperation) ||
      revisionCanonical(currentRecord) !== revisionCanonical(selectedRecord) ||
      revisionCanonical(currentOperation) !== revisionCanonical(selectedOperation)) {
    throw new Error("El registro o su operación cambió. Vuelve a revisarlo; no se descartó ningún cambio local.");
  }
  const linkedOperations = await db.getAllAsync<{ id: string }>(
    "SELECT id FROM pending_operations WHERE local_record_id = ?", selectedRecord.localId,
  );
  if (linkedOperations.length !== 1 || linkedOperations[0].id !== selectedOperation.id) {
    throw new Error("El registro tiene varias operaciones vinculadas. No se descartó ningún cambio local; revisa sus operaciones pendientes.");
  }
}

async function resolveRecordConflictWithLocal({
  api,
  contractId,
  entityTypeId,
  fields = [],
  ownerKey,
  recordId,
  token,
}: {
  api: Pick<OpcoApi, "getEntityRecord">;
  contractId: string;
  entityTypeId: string;
  fields?: EntityField[];
  ownerKey: string;
  recordId: string;
  token: string;
}) {
  const db = await getDatabase();
  const existing = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId });

  if (!existing || existing.syncStatus !== "conflict") {
    throw new Error("No se encontro un conflicto para resolver.");
  }

  if (!existing.serverId) {
    throw new Error("No se puede resolver con version local sin server_id.");
  }

  const remote = await api.getEntityRecord(token, contractId, entityTypeId, existing.serverId);
  const now = new Date().toISOString();
  const payloadValues = await normalizeRecordValuesForConflictSubmission(db, {
    contractId,
    fields,
    ownerKey,
    values: existing.values,
  });

  await db.withTransactionAsync(async (transaction) => {
    await transaction.runAsync(
      `
        UPDATE entity_records
        SET remote_updated_at = ?,
            sync_status = 'pending_update',
            sync_error_code = NULL,
            sync_error_message = NULL,
            conflict_remote_values_json = NULL,
            conflict_remote_display_name = NULL,
            conflict_remote_updated_at = NULL
        WHERE local_id = ?
      `,
      remote.record.updatedAt,
      existing.localId,
    );
    await transaction.runAsync(
      `
        UPDATE pending_operations
        SET payload_json = ?,
            updated_at = ?,
            last_error_code = NULL,
            last_error_message = NULL
        WHERE owner_key = ? AND local_record_id = ? AND operation = 'UPDATE'
      `,
      JSON.stringify({ values: payloadValues }),
      now,
      ownerKey,
      existing.localId,
    );
  }, "transaction:records-resolve-local");

  const record = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId: existing.localId });

  if (!record) {
    throw new Error("No fue posible leer el registro resuelto.");
  }

  return record;
}

async function normalizeRecordValuesForConflictSubmission(
  db: SQLite.SQLiteDatabase,
  {
    contractId,
    fields,
    ownerKey,
    values,
  }: {
    contractId: string;
    fields: EntityField[];
    ownerKey: string;
    values: Record<string, EntityRecordValue>;
  },
) {
  if (fields.length === 0) {
    return values;
  }

  const entries = await Promise.all(Object.entries(values).map(async ([key, value]) => {
    const field = fields.find((item) => item.key === key);

    if (!field || field.type !== "RELATION") {
      return [key, value] as const;
    }

    return [key, await normalizeConflictRelationValue(db, {
      contractId,
      field,
      ownerKey,
      value,
    })] as const;
  }));

  return Object.fromEntries(entries) as Record<string, EntityRecordValue>;
}

async function normalizeConflictRelationValue(
  db: SQLite.SQLiteDatabase,
  {
    contractId,
    field,
    ownerKey,
    value,
  }: {
    contractId: string;
    field: EntityField;
    ownerKey: string;
    value: EntityRecordValue;
  },
): Promise<EntityRecordValue> {
  const targetEntityTypeId = getRelationTargetEntityTypeId(field);

  if (!targetEntityTypeId || value === null) {
    return normalizeRecordValuesForPersistence([field], { [field.key]: value })[field.key];
  }

  if (isManyRelationField(field) || Array.isArray(value)) {
    const values = Array.isArray(value) ? value : [value];
    const ids = await Promise.all(values.map((item) => resolveRelationServerRecordId(db, {
      contractId,
      ownerKey,
      targetEntityTypeId,
      value: readRelationRecordId(item),
    })));

    return ids.filter((item): item is string => Boolean(item));
  }

  return await resolveRelationServerRecordId(db, {
    contractId,
    ownerKey,
    targetEntityTypeId,
    value: readRelationRecordId(value),
  }) ?? normalizeRecordValuesForPersistence([field], { [field.key]: value })[field.key];
}

function getRelationTargetEntityTypeId(field: EntityField) {
  if (field.type !== "RELATION") {
    return null;
  }

  const config = readLocalRecordObject(field.config);
  const relationConfig = readLocalRecordObject(config?.relation);
  const candidates = [
    relationConfig?.targetEntityTypeId,
    relationConfig?.relatedEntityTypeId,
    config?.targetEntityTypeId,
    config?.relatedEntityTypeId,
  ];

  return candidates.find((candidate): candidate is string => typeof candidate === "string" && candidate.trim().length > 0) ?? null;
}

function isManyRelationField(field: EntityField) {
  return relationKind(field.config) === "MANY";
}

function readRelationRecordId(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  if (value && typeof value === "object" && "id" in value && typeof value.id === "string") {
    return value.id;
  }

  return null;
}

function readLocalRecordObject(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

async function resolveRelationServerRecordId(
  db: SQLite.SQLiteDatabase,
  {
    contractId,
    ownerKey,
    targetEntityTypeId,
    value,
  }: {
    contractId: string;
    ownerKey: string;
    targetEntityTypeId: string;
    value: string | null;
  },
) {
  if (!value) {
    return null;
  }

  const row = await db.getFirstAsync<{ server_id: string | null; values_json: string }>(
    `
      SELECT server_id, values_json
      FROM entity_records
      WHERE owner_key = ?
        AND contract_id = ?
        AND entity_type_id = ?
        AND local_id = ?
      LIMIT 1
    `,
    ownerKey,
    contractId,
    targetEntityTypeId,
    value,
  );

  const logicalId = row?.values_json ? stateUpdateLogicalRemoteId(row) : row?.server_id;
  if (row && !logicalId) throw new Error("La referencia relacionada aun no tiene un registro remoto verificable.");
  const virtual = !row ? await stateUpdateVirtualRecord(db, { ownerKey, contractId, entityTypeId: targetEntityTypeId, recordId: value }) : null;
  return logicalId ?? (virtual ? stateUpdateLogicalRemoteId(virtual) : null) ?? value;
}

async function resolveRecordConflictWithRemote({
  api,
  contractId,
  entityTypeId,
  ownerKey,
  recordId,
  token,
}: {
  api: Pick<OpcoApi, "getEntityRecord">;
  contractId: string;
  entityTypeId: string;
  ownerKey: string;
  recordId: string;
  token: string;
}) {
  const db = await getDatabase();
  const existing = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId });

  if (!existing || existing.syncStatus !== "conflict") {
    throw new Error("No se encontro un conflicto para resolver.");
  }

  if (!existing.serverId) {
    throw new Error("No se puede resolver con Opco sin server_id.");
  }

  const operation = await db.getFirstAsync<PendingOperationRow>(
    `SELECT * FROM pending_operations
     WHERE owner_key = ? AND local_record_id = ? AND contract_id = ? AND entity_type_id = ?
       AND operation = 'UPDATE' LIMIT 1`,
    ownerKey, existing.localId, contractId, entityTypeId,
  );
  if (!operation) {
    throw new Error("No se encontró la operación del conflicto; se conservó el trabajo local.");
  }
  const selectedOperation = mapPendingOperationRow(operation);
  const remote = await api.getEntityRecord(token, contractId, entityTypeId, existing.serverId);
  if (remote.record?.id !== existing.serverId) {
    throw new Error("La respuesta remota no corresponde al registro que se intentaba resolver. Se conservó el trabajo local.");
  }
  const now = new Date().toISOString();

  await db.withTransactionAsync(async (transaction) => {
    await assertRecordResolutionSelection(transaction, existing, selectedOperation, "conflict");
    await transaction.runAsync(
      "DELETE FROM pending_operations WHERE id = ?",
      selectedOperation.id,
    );
    await transaction.runAsync(
      `
        UPDATE entity_records
        SET display_name = ?,
            values_json = ?,
            remote_updated_at = ?,
            cached_at = ?,
            sync_status = 'synced',
            sync_error_code = NULL,
            sync_error_message = NULL,
            conflict_remote_values_json = NULL,
            conflict_remote_display_name = NULL,
            conflict_remote_updated_at = NULL
        WHERE local_id = ?
      `,
      remote.record.displayName,
      JSON.stringify(remote.record.values),
      remote.record.updatedAt,
      now,
      existing.localId,
    );
  }, "transaction:records-resolve-remote");

  const record = await getCachedRecord({ contractId, entityTypeId, ownerKey, recordId: existing.localId });

  if (!record) {
    throw new Error("No fue posible leer el registro resuelto.");
  }

  return record;
}

async function upsertPendingOperationInTransaction(
  db: SQLite.SQLiteDatabase,
  {
    clientRequestId,
    contractId,
    entityTypeId,
    localRecordId,
    operation,
    ownerKey,
    payload,
    serverRecordId,
    timestamp,
  }: {
    clientRequestId: string;
    contractId: string;
    entityTypeId: string;
    localRecordId: string;
    operation: PendingOperation["operation"];
    ownerKey: string;
    payload: OfflineRecordPayload;
    serverRecordId: string | null;
    timestamp: string;
  },
) {
  const id = `${operation.toLocaleLowerCase("en-US")}_${localRecordId}`;
  let nextPayload = payload;

  if (operation === "UPDATE") {
    const existingOperation = await readPendingOperationInTransaction(db, id);
    const sentCommand = existingOperation
      ? readRecordUpdateCommand(existingOperation.payload)
      : null;

    if (sentCommand) {
      nextPayload = { ...payload, sentCommand };
    }
  }

  await db.runAsync(
    `
      INSERT INTO pending_operations (
        id,
        client_request_id,
        operation,
        owner_key,
        contract_id,
        entity_type_id,
        local_record_id,
        server_record_id,
        payload_json,
        created_at,
        updated_at,
        attempts
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT(id)
      DO UPDATE SET
        client_request_id = pending_operations.client_request_id,
        server_record_id = excluded.server_record_id,
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at,
        last_error_code = NULL,
        last_error_message = NULL
    `,
    id,
    clientRequestId,
    operation,
    ownerKey,
    contractId,
    entityTypeId,
    localRecordId,
    serverRecordId,
    JSON.stringify(nextPayload),
    timestamp,
    timestamp,
  );
}

async function upsertStateUpdatePendingOperation(db: SQLite.SQLiteDatabase, {
  clientRequestId,
  input,
  localRecordId,
  payload,
  serverRecordId,
  timestamp,
}: {
  clientRequestId: string;
  input: SaveStateUpdateLocallyInput;
  localRecordId: string;
  payload: OfflineStateUpdatePayload;
  serverRecordId: string | null;
  timestamp: string;
}) {
  const id = `state_update_${localRecordId}`;

  await db.runAsync(
    `
      INSERT INTO pending_operations (
        id,
        client_request_id,
        operation,
        owner_key,
        contract_id,
        entity_type_id,
        local_record_id,
        server_record_id,
        payload_json,
        created_at,
        updated_at,
        attempts
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT(id)
      DO UPDATE SET
        client_request_id = excluded.client_request_id,
        server_record_id = COALESCE(excluded.server_record_id, pending_operations.server_record_id),
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at,
        last_error_code = NULL,
        last_error_message = NULL
    `,
    id,
    clientRequestId,
    payload.independentOperation ? INDEPENDENT_STATE_UPDATE_OPERATION : STATE_UPDATE_OPERATION,
    input.ownerKey,
    input.contractId,
    input.targetEntityTypeId,
    localRecordId,
    serverRecordId,
    JSON.stringify(payload),
    timestamp,
    timestamp,
  );
}


async function findStateUpdateRecordForSubject(input: StateUpdateScope & {
  subjectRecordId: string; currentAuthority?: StateUpdateCurrentCoverage["subjects"][string];
}, transaction?: SQLite.SQLiteDatabase) {
  const db = transaction ?? await getDatabase();
  const date = normalizeStateUpdateLogicalDate(input.date), dated = usesDatedSubjectHistory(input);
  const rows = (await stateUpdateRows(db, input, { subjectRecordId: input.subjectRecordId })).filter(row => JSON.parse(row.values_json).subjectRecordId === input.subjectRecordId);
  const local = rows.filter(row => row.sync_status !== "synced" && (!date || normalizeStateUpdateLogicalDate(JSON.parse(row.values_json).date) === date))
    .sort((a, b) => b.cached_at.localeCompare(a.cached_at))[0];
  if (local) return mapStateUpdateStorageRow(local);
  const scope = await stateUpdateV10Scope(db, input);
  const pointer = await stateUpdateAuthority(db, scope, input.subjectRecordId);
  const authority = input.currentAuthority?.status === "verified"
    ? { remoteId: input.currentAuthority.remoteRecordId } : pointer;
  if (authority) {
    if (authority.remoteId === null) return null;
    const selected = rows.find(row => stateUpdateLogicalRemoteId(row) === authority.remoteId);
    if (selected && (!dated || stateUpdateEventDate(selected, input))) return mapStateUpdateStorageRow(selected);
  }
  const synced = rows.filter(row => row.sync_status === "synced" && (dated ? !!stateUpdateEventDate(row, input) : !date || normalizeStateUpdateLogicalDate(JSON.parse(row.values_json).date) === date));
  synced.sort((a, b) => dated
    ? (stateUpdateEventDate(b, input) ?? "").localeCompare(stateUpdateEventDate(a, input) ?? "") ||
      ((stateUpdateLogicalRemoteId(a) ?? "") < (stateUpdateLogicalRemoteId(b) ?? "") ? -1 : 1)
    : b.cached_at.localeCompare(a.cached_at));
  return synced[0] ? mapStateUpdateStorageRow(synced[0]) : null;
}

async function setOperationError(
  db: SQLite.SQLiteDatabase,
  operation: PendingOperation,
  code: string,
  message: string,
  syncStatus: RecordSyncStatus,
  details?: unknown,
  httpStatus?: number | null,
) {
  if (isStateUpdateOperation(operation.operation) && !await isCurrentStateUpdateOperation(db, operation)) return;
  let payload = operation.payload;

  if (!isStateUpdateOperation(operation.operation)) {
    const currentOperation = await readPendingOperationInTransaction(
      db,
      operation.id,
    );
    if (!currentOperation || !sameRecordOperation(currentOperation, operation)) return;
    if (operation.operation === "CREATE" && !sameCreateCommand(currentOperation, operation) &&
        (!(["CREATE_COMMAND_INVALID", "CREATE_COMMAND_UNAVAILABLE"].includes(code)) || !isSameRecordIntent(currentOperation, operation))) return;

    if (operation.operation === "CREATE") {
      payload = currentOperation.payload;
      // Preserve both the submitted command and the latest edit on retry/failure.
      // A terminal error on A must not silently advance B or create an auto-retry loop.
    } else if (syncStatus === "failed") {
      payload = await clearPreparedRecordUpdateCommand(
        db,
        currentOperation,
        operation,
      );
      if(operation.operation === "UPDATE" && httpStatus === 400 && code === "INVALID_FIELD_VALUE") {
        const rejectedCommand = readRecordUpdateCommand(currentOperation.payload);
        if(rejectedCommand) payload = {...payload,rejectedCommand};
      }
    } else {
      payload = currentOperation.payload;
    }

    if (operation.operation !== "CREATE" && !isSameRecordIntent(currentOperation, operation)) {
      await markSupersededRecordIntentPending(db, operation.localRecordId);
      return;
    }
  }

  const now = new Date().toISOString();
  // Retired authentication is not a new backend rejection. Keep the exact durable
  // command (including any frozen update) and record this reason in existing columns.
  const payloadJson = code === "AUTH_SESSION_CHANGED" ? null :
    isStateUpdateOperation(operation.operation) ||
    operation.operation === "CREATE" ||
    operation.operation === "UPDATE"
      ? JSON.stringify({
          ...payload,
          lastErrorDetails: normalizeStateUpdateSyncErrorDetails(details),
          lastErrorHttpStatus: normalizeHttpStatus(httpStatus),
        })
      : null;

  await db.runAsync(
    `
      UPDATE pending_operations
      SET updated_at = ?,
          last_error_code = ?,
          last_error_message = ?,
          payload_json = COALESCE(?, payload_json)
      WHERE id = ?
    `,
    now,
    code,
    message,
    payloadJson,
    operation.id,
  );

  await db.runAsync(
    `
      UPDATE entity_records
      SET sync_status = ?,
          sync_error_code = ?,
          sync_error_message = ?
      WHERE local_id = ?
    `,
    syncStatus,
    code,
    message,
    operation.localRecordId,
  );
}

async function isCurrentStateUpdateOperation(db: SQLite.SQLiteDatabase, operation: PendingOperation) {
  const current = await readPendingOperationInTransaction(db, operation.id);
  const row = await db.getFirstAsync<EntityRecordRow>("SELECT * FROM entity_records WHERE local_id=?", operation.localRecordId);
  const values = row ? JSON.parse(row.values_json) : null;
  const payload = operation.payload as OfflineStateUpdatePayload;
  return Boolean(row && row.owner_key === operation.ownerKey && row.contract_id === operation.contractId &&
    row.entity_type_id === operation.entityTypeId && values?.appViewId === payload.appViewId && values.subjectRecordId === payload.subjectRecordId &&
    (!values.clientRequestId || values.clientRequestId === operation.clientRequestId) &&
    current && isStateUpdateOperation(current.operation) && current.ownerKey === operation.ownerKey &&
    current.contractId === operation.contractId && current.entityTypeId === operation.entityTypeId &&
    current.localRecordId === operation.localRecordId && current.clientRequestId === operation.clientRequestId &&
    stateUpdateIntentsEqual(current.payload as OfflineStateUpdatePayload, operation.payload as OfflineStateUpdatePayload));
}

async function readPendingOperationInTransaction(db: SQLite.SQLiteDatabase, operationId: string) {
  const row = await db.getFirstAsync<PendingOperationRow>(
    `
      SELECT *
      FROM pending_operations
      WHERE id = ?
      LIMIT 1
    `,
    operationId,
  );

  return row ? mapPendingOperationRow(row) : null;
}

function isSameRecordIntent(left: PendingOperation, right: PendingOperation) {
  return recordIntentId(left) === recordIntentId(right);
}

function recordIntentId(operation: PendingOperation) {
  const intentId = (operation.payload as OfflineRecordPayload).intentId;

  return typeof intentId === "string" && intentId ? intentId : operation.clientRequestId;
}

function readRecordUpdateCommand(
  payload: PendingOperation["payload"],
): RecordUpdateCommand | null {
  const candidate = (payload as OfflineRecordPayload).sentCommand;
  if (!candidate || !isRecordObject(candidate.values)) return null;
  if (
    typeof candidate.clientRequestId !== "string" ||
    !candidate.clientRequestId ||
    typeof candidate.expectedUpdatedAt !== "string" ||
    !candidate.expectedUpdatedAt ||
    typeof candidate.intentId !== "string" ||
    !candidate.intentId
  ) {
    return null;
  }

  return candidate;
}

function operationForRecordUpdateCommand(
  operation: PendingOperation,
  command: RecordUpdateCommand,
): PendingOperation {
  return {
    ...operation,
    payload: {
      ...(operation.payload as OfflineRecordPayload),
      intentId: command.intentId,
      sentCommand: command,
      values: command.values,
    },
  };
}

async function clearPreparedRecordUpdateCommand(
  db: SQLite.SQLiteDatabase,
  currentOperation: PendingOperation,
  attemptedOperation: PendingOperation,
) {
  const payload = currentOperation.payload as OfflineRecordPayload;
  const command = readRecordUpdateCommand(payload);
  if (!command || command.intentId !== recordIntentId(attemptedOperation))
    return payload;

  const { sentCommand: _sentCommand, ...nextPayload } = payload;
  await db.runAsync(
    `
      UPDATE pending_operations
      SET payload_json = ?
      WHERE id = ?
    `,
    JSON.stringify(nextPayload),
    currentOperation.id,
  );
  return nextPayload;
}

async function markSupersededRecordIntentPending(
  db: SQLite.SQLiteDatabase,
  localRecordId: string,
) {
  await db.runAsync(
    `
      UPDATE entity_records
      SET sync_status = ?,
          sync_error_code = NULL,
          sync_error_message = NULL
      WHERE local_id = ?
    `,
    "pending_update",
    localRecordId,
  );
}

function isRecordObject(
  value: unknown,
): value is Record<string, EntityRecordValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type EntityRecordRow = {
  cached_at: string;
  conflict_remote_display_name: string | null;
  conflict_remote_updated_at: string | null;
  conflict_remote_values_json: string | null;
  contract_id: string;
  display_name: string;
  entity_type_id: string;
  local_id: string;
  owner_key: string;
  remote_updated_at: string | null;
  server_id: string | null;
  sync_error_code: string | null;
  sync_error_message: string | null;
  sync_status: RecordSyncStatus;
  values_json: string;
};

type PendingOperationRow = {
  attempts: number;
  client_request_id: string;
  contract_id: string;
  created_at: string;
  entity_type_id: string;
  id: string;
  last_error_code: string | null;
  last_error_message: string | null;
  local_record_id: string;
  operation: PendingOperation["operation"];
  owner_key: string;
  payload_json: string;
  server_record_id: string | null;
  updated_at: string;
};

type StateUpdateOutboxDiagnosticsRow = PendingOperationRow & {
  definition_json: string | null;
  definition_status: AppViewDefinitionStatus | null;
  definition_workflow_key: string | null;
  record_cached_at: string | null;
  record_sync_error_code: string | null;
  record_sync_error_message: string | null;
  record_sync_status: RecordSyncStatus | null;
};

type FailedRecordOperationDiagnosticsRow = {
  attempts: number;
  entity_type_id: string;
  last_error_code: string | null;
  last_error_message: string | null;
  local_record_id: string;
  operation: "CREATE" | "UPDATE";
  payload_json: string;
  record_sync_error_code: string | null;
  record_sync_error_message: string | null;
  record_sync_status: RecordSyncStatus;
  server_record_id: string | null;
  updated_at: string;
};

type StateUpdateLocalRecordDiagnosticsRow = EntityRecordRow & {
  definition_json: string | null;
  definition_status: AppViewDefinitionStatus | null;
  definition_workflow_key: string | null;
  pending_operation_id: string | null;
};

type AppViewDefinitionRow = {
  app_view_id: string;
  app_view_type: AppView["type"];
  contract_id: string;
  definition_json: string;
  last_prepared_at: string;
  owner_key: string;
  status: AppViewDefinitionStatus;
  workflow_key: string | null;
};

type SyncTelemetryRow = {
  contract_id: string;
  entity_type_id: string;
  last_full_refresh_completed_at: string | null;
  last_push_completed_at: string | null;
  last_reconcile_completed_at: string | null;
  last_successful_sync_at: string | null;
  last_sync_attempt_at: string | null;
  last_sync_error_at: string | null;
  last_sync_error_code: SyncErrorCode | null;
  last_sync_error_phase: SyncErrorPhase | null;
  owner_key: string;
  sync_phase: SyncPhase;
};

function mapAppViewDefinitionRow(row: AppViewDefinitionRow): CachedAppViewDefinition {
  const definition = normalizePreparedAppViewDefinition(JSON.parse(row.definition_json) as PreparedAppViewDefinition);
  return {
    appViewId: row.app_view_id,
    appViewType: row.app_view_type,
    contractId: row.contract_id,
    definition,
    lastPreparedAt: row.last_prepared_at,
    ownerKey: row.owner_key,
    status: definition.kind === "error" ? "error" : row.status,
    workflowKey: row.workflow_key,
  };
}

function mapRecordRow(row: EntityRecordRow): CachedEntityRecord {
  return {
    conflictRemoteDisplayName: row.conflict_remote_display_name,
    conflictRemoteUpdatedAt: row.conflict_remote_updated_at,
    conflictRemoteValues: row.conflict_remote_values_json
      ? JSON.parse(row.conflict_remote_values_json) as Record<string, EntityRecordValue>
      : null,
    displayName: row.display_name,
    id: row.server_id ?? row.local_id,
    localId: row.local_id,
    remoteUpdatedAt: row.remote_updated_at,
    serverId: row.server_id,
    syncErrorCode: row.sync_error_code,
    syncErrorMessage: row.sync_error_message,
    syncStatus: row.sync_status,
    updatedAt: row.remote_updated_at ?? row.cached_at,
    values: JSON.parse(row.values_json) as Record<string, EntityRecordValue>,
  };
}

function mapStateUpdateStorageRow(row: EntityRecordRow): CachedEntityRecord {
  const record = mapRecordRow(row);
  const remoteId = stateUpdateLogicalRemoteId(row);
  return { ...record, serverId: remoteId, id: remoteId ?? record.localId };
}

function mapSyncTelemetryRow(row: SyncTelemetryRow): SyncTelemetry {
  return {
    contractId: row.contract_id,
    entityTypeId: row.entity_type_id,
    lastFullRefreshCompletedAt: row.last_full_refresh_completed_at,
    lastPushCompletedAt: row.last_push_completed_at,
    lastReconcileCompletedAt: row.last_reconcile_completed_at,
    lastSuccessfulSyncAt: row.last_successful_sync_at,
    lastSyncAttemptAt: row.last_sync_attempt_at,
    lastSyncErrorAt: row.last_sync_error_at,
    lastSyncErrorCode: row.last_sync_error_code,
    lastSyncErrorPhase: row.last_sync_error_phase,
    ownerKey: row.owner_key,
    syncPhase: row.sync_phase,
  };
}

function mapPendingOperationRow(row: PendingOperationRow): PendingOperation {
  return {
    attempts: row.attempts,
    clientRequestId: row.client_request_id,
    contractId: row.contract_id,
    createdAt: row.created_at,
    entityTypeId: row.entity_type_id,
    id: row.id,
    lastErrorCode: row.last_error_code,
    lastErrorMessage: row.last_error_message,
    localRecordId: row.local_record_id,
    operation: row.operation,
    ownerKey: row.owner_key,
    payload: JSON.parse(row.payload_json) as PendingOperation["payload"],
    serverRecordId: row.server_record_id,
    updatedAt: row.updated_at,
  };
}

function mapFailedRecordOperationDiagnosticsRow(row: FailedRecordOperationDiagnosticsRow) {
  const payload = parseJsonObject(row.payload_json) as OfflineRecordPayload | null;
  const lastErrorDetails = normalizeStateUpdateSyncErrorDetails(payload?.lastErrorDetails);

  return {
    entityTypeId: row.entity_type_id,
    hasStructuredDetails: Boolean(lastErrorDetails),
    lastErrorCode: row.last_error_code,
    lastErrorDetails,
    lastHttpStatus: normalizeHttpStatus(payload?.lastErrorHttpStatus),
    lastErrorMessage: row.last_error_message,
    localRecordId: row.local_record_id,
    manualRetryToken: row.record_sync_status === "failed" ? recordsManualRetryToken(row.local_record_id) : null,
    manualRetryable: row.record_sync_status === "failed",
    operation: row.operation,
    retryCount: row.attempts,
    serverRecordId: row.server_record_id,
    syncErrorCode: row.record_sync_error_code,
    syncErrorMessage: row.record_sync_error_message,
    syncStatus: row.record_sync_status,
    updatedAt: row.updated_at,
  };
}

function recordsManualRetryToken(localRecordId: string) {
  return `records:${localRecordId}`;
}

function parsePendingStateUpdatePayload(value: string): OfflineStateUpdatePayload | null {
  try {
    return JSON.parse(value) as OfflineStateUpdatePayload;
  } catch {
    return null;
  }
}

function normalizeHttpStatus(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 100 && value <= 599
    ? value
    : null;
}

/** Action handles stay available to buttons, but are not diagnostic text or JSON exports. */
function privateDiagnosticAction<T extends { manualRetryToken: string | null }>(diagnostic: T): T {
  Object.defineProperty(diagnostic, "manualRetryToken", { enumerable: false });
  return diagnostic;
}

function mapStateUpdateOutboxDiagnosticsRow(row: StateUpdateOutboxDiagnosticsRow): StateUpdateOutboxDiagnostics["operations"][number] {
  const payload = parseJsonObject(row.payload_json);
  const definition = row.definition_json ? parseJsonObject(row.definition_json) as PreparedAppViewDefinition | null : null;
  const payloadStateValues = getDiagnosticStateValues(payload);
  const definitionStateFields = getDiagnosticStateFields(definition);
  const selectedStateValues = payloadStateValues.filter((value) => typeof value.fieldId === "string");
  const matchingStateValues = selectedStateValues.filter((value) => {
    const field = definitionStateFields.find((item) => item.fieldId === value.fieldId);

    return field?.options.some((option) => option.optionId === value.optionId) ?? false;
  });
  const statusOptionResolved = selectedStateValues.length === 0
    ? "no-state-values"
    : matchingStateValues.length === selectedStateValues.length;
  const syncStatus = row.record_sync_status ?? "missing-record";

  return privateDiagnosticAction({
    appViewFingerprint: fingerprintDiagnosticValue(getDiagnosticAppViewId(payload)),
    appViewResolved: Boolean(definition),
    clientRequestId: abbreviateDiagnosticValue(row.client_request_id),
    config: {
      definitionKind: getDiagnosticDefinitionKind(definition),
      extraFieldsCount: getDiagnosticExtraFieldsCount(definition),
      matchingStateValuesCount: matchingStateValues.length,
      missingStateValuesCount: Math.max(0, selectedStateValues.length - matchingStateValues.length),
      sourceTargetConfigured: hasDiagnosticSourceTargetConfig(definition),
      stateFieldsCount: definitionStateFields.length,
      statusOptionResolved,
      workflowKey: row.definition_workflow_key ?? getDiagnosticWorkflowKey(definition),
    },
    contractFingerprint: fingerprintDiagnosticValue(row.contract_id),
    date: getDiagnosticDate(payload),
    extraValuesCount: countObjectKeys(getDiagnosticExtraValues(payload)),
    lastBackendErrorCode: getDiagnosticBackendErrorCode(row.last_error_code),
    lastErrorDetails: normalizeStateUpdateSyncErrorDetails((payload as OfflineStateUpdatePayload).lastErrorDetails),
    lastErrorCode: row.last_error_code ?? row.record_sync_error_code,
    lastErrorPhase: row.last_error_code || row.record_sync_error_code ? "pushing" : null,
    lastErrorMessage: row.last_error_message ?? row.record_sync_error_message,
    lastHttpStatus: normalizeHttpStatus((payload as OfflineStateUpdatePayload).lastErrorHttpStatus),
    operationType: row.operation,
    payloadSchema: getDiagnosticPayloadSchema(payload),
    manualRetryToken: syncStatus === "failed" && isStateUpdateOperation(row.operation) ? stateUpdateManualRetryToken(row.id) : null,
    manualRetryable: syncStatus === "failed" && isStateUpdateOperation(row.operation),
    retryable: isStateUpdateOperation(row.operation) && isStateUpdateAutoSyncStatus(syncStatus),
    retryCount: row.attempts,
    stateValuesCount: selectedStateValues.length,
    subjectFingerprint: fingerprintDiagnosticValue(getDiagnosticSubjectRecordId(payload)),
    syncStatus,
    updatedAt: row.updated_at ?? row.record_cached_at ?? "unknown",
  });
}

function mapStateUpdateLocalRecordDiagnosticsRow(row: StateUpdateLocalRecordDiagnosticsRow): StateUpdateLocalRecordDiagnostics {
  const values = parseJsonObject(row.values_json);
  const definition = row.definition_json ? parseJsonObject(row.definition_json) as PreparedAppViewDefinition | null : null;
  const stateValues = getDiagnosticStateValues(values);
  const remoteRecordExists = Boolean(row.server_id || row.remote_updated_at);

  return {
    appViewFingerprint: fingerprintDiagnosticValue(getDiagnosticAppViewId(values)),
    appViewResolved: Boolean(definition),
    contractFingerprint: fingerprintDiagnosticValue(row.contract_id),
    date: getDiagnosticDate(values),
    hasPendingOperation: Boolean(row.pending_operation_id),
    lastErrorCode: row.sync_error_code,
    localRecordFingerprint: fingerprintDiagnosticValue(row.local_id),
    remoteRecordExists,
    recoveryState: getStateUpdateLocalRecordRecoveryState({
      hasPendingOperation: Boolean(row.pending_operation_id),
      remoteRecordExists,
      syncStatus: row.sync_status,
    }),
    stateValuesCount: stateValues.length,
    subjectFingerprint: fingerprintDiagnosticValue(getDiagnosticSubjectRecordId(values)),
    syncStatus: row.sync_status,
    updatedAt: row.cached_at,
    workflowKey: row.definition_workflow_key ?? getDiagnosticWorkflowKey(definition),
  };
}

function getStateUpdateLocalRecordRecoveryState({
  hasPendingOperation,
  remoteRecordExists,
  syncStatus,
}: {
  hasPendingOperation: boolean;
  remoteRecordExists: boolean;
  syncStatus: string;
}): StateUpdateLocalRecordDiagnostics["recoveryState"] {
  if (syncStatus !== "pending_create" && syncStatus !== "pending_update" && syncStatus !== "syncing") {
    return "OK";
  }

  if (hasPendingOperation) {
    return "PENDING_WITH_OUTBOX";
  }

  return remoteRecordExists ? "REMOTE_SNAPSHOT_REPAIRABLE" : "ORPHANED_LOCAL_CHANGE";
}

function parseJsonObject(value: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(value);

    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

function getDiagnosticPayloadSchema(payload: Record<string, unknown> | null): StateUpdateOutboxDiagnostics["operations"][number]["payloadSchema"] {
  if (!payload) {
    return "unknown";
  }

  if (typeof payload.appViewId === "string" && typeof payload.subjectRecordId === "string" && Array.isArray(payload.stateValues)) {
    return "current";
  }

  if (Array.isArray(payload.entries)) {
    return "legacy-batch";
  }

  if (typeof payload.subjectRecordId === "string" && payload.states && typeof payload.states === "object" && !Array.isArray(payload.states)) {
    return "legacy-wire-states";
  }

  return "unknown";
}

function getDiagnosticAppViewId(payload: Record<string, unknown> | null) {
  return typeof payload?.appViewId === "string" ? payload.appViewId : null;
}

function getDiagnosticSubjectRecordId(payload: Record<string, unknown> | null) {
  if (typeof payload?.subjectRecordId === "string") {
    return payload.subjectRecordId;
  }

  const entries = Array.isArray(payload?.entries) ? payload.entries : [];
  const firstEntry = entries[0];

  if (firstEntry && typeof firstEntry === "object" && "subjectRecordId" in firstEntry && typeof firstEntry.subjectRecordId === "string") {
    return firstEntry.subjectRecordId;
  }

  if (firstEntry && typeof firstEntry === "object" && "personRecordId" in firstEntry && typeof firstEntry.personRecordId === "string") {
    return firstEntry.personRecordId;
  }

  return null;
}

function getDiagnosticDate(payload: Record<string, unknown> | null) {
  return typeof payload?.date === "string" ? payload.date : null;
}

function getDiagnosticExtraValues(payload: Record<string, unknown> | null) {
  if (payload?.extraValues && typeof payload.extraValues === "object" && !Array.isArray(payload.extraValues)) {
    return payload.extraValues as Record<string, unknown>;
  }

  return null;
}

function getDiagnosticStateValues(payload: Record<string, unknown> | null): { fieldId: string | null; optionId: string | null }[] {
  if (!payload) {
    return [];
  }

  if (Array.isArray(payload.stateValues)) {
    return payload.stateValues
      .filter((value) => value && typeof value === "object")
      .map((value) => {
        const record = value as Record<string, unknown>;

        return {
          fieldId: typeof record.fieldId === "string" ? record.fieldId : null,
          optionId: typeof record.optionId === "string" ? record.optionId : null,
        };
      });
  }

  if (payload.states && typeof payload.states === "object" && !Array.isArray(payload.states)) {
    return Object.entries(payload.states).map(([fieldId, optionId]) => ({
      fieldId,
      optionId: typeof optionId === "string" ? optionId : null,
    }));
  }

  return [];
}

function getDiagnosticStateFields(definition: PreparedAppViewDefinition | null) {
  if (definition?.kind !== "state-update") {
    return [];
  }

  return definition.stateFields;
}

function getDiagnosticDefinitionKind(definition: PreparedAppViewDefinition | null) {
  return definition?.kind ?? "missing";
}

function getDiagnosticWorkflowKey(definition: PreparedAppViewDefinition | null) {
  if (!definition || definition.appView.type !== "WORKFLOW") {
    return null;
  }

  return String(definition.appView.config.workflowKey ?? "") || null;
}

function getDiagnosticExtraFieldsCount(definition: PreparedAppViewDefinition | null) {
  return definition?.kind === "state-update" ? definition.extraFields.length : 0;
}

function hasDiagnosticSourceTargetConfig(definition: PreparedAppViewDefinition | null) {
  if (definition?.kind !== "state-update") {
    return false;
  }

  return Boolean(definition.sourceEntityTypeId && definition.targetEntityTypeId);
}

function countObjectKeys(value: Record<string, unknown> | null) {
  return value ? Object.keys(value).length : 0;
}

function getDiagnosticBackendErrorCode(code: string | null) {
  if (!code || code === "OpcoNetworkError" || code === "NETWORK") {
    return null;
  }

  return code;
}

function isStateUpdateAutoSyncStatus(syncStatus: string) {
  return syncStatus === "pending_create" || syncStatus === "pending_update" || syncStatus === "syncing";
}

function stateUpdateManualRetryToken(value: string) {
  return localScopeKey("state-update-retry", [value]);
}

function abbreviateDiagnosticValue(value: string | null) {
  if (!value) {
    return "missing";
  }

  if (value.length <= 12) {
    return value;
  }

  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}


async function ensureSyncTelemetryRow(
  db: SQLite.SQLiteDatabase,
  ownerKey: string,
  contractId: string,
  entityTypeId: string,
  timestamp: string,
) {
  const empty = emptySyncTelemetry({ contractId, entityTypeId, ownerKey });

  await db.runAsync(
    `
      INSERT OR IGNORE INTO sync_telemetry (
        owner_key,
        contract_id,
        entity_type_id,
        sync_phase,
        last_sync_attempt_at,
        last_push_completed_at,
        last_full_refresh_completed_at,
        last_reconcile_completed_at,
        last_successful_sync_at,
        last_sync_error_at,
        last_sync_error_code,
        last_sync_error_phase,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    empty.ownerKey,
    empty.contractId,
    empty.entityTypeId,
    empty.syncPhase,
    empty.lastSyncAttemptAt,
    empty.lastPushCompletedAt,
    empty.lastFullRefreshCompletedAt,
    empty.lastReconcileCompletedAt,
    empty.lastSuccessfulSyncAt,
    empty.lastSyncErrorAt,
    empty.lastSyncErrorCode,
    empty.lastSyncErrorPhase,
    timestamp,
  );
}

function getSyncCompletedColumn(phase: SyncErrorPhase) {
  switch (phase) {
    case "pushing":
      return "last_push_completed_at";
    case "refreshing":
      return "last_full_refresh_completed_at";
    case "reconciling":
      return "last_reconcile_completed_at";
  }
}

async function markRecordConflict(
  db: SQLite.SQLiteDatabase,
  {
    localRecordId,
    remoteRecord,
    syncErrorCode,
    syncErrorMessage,
  }: {
    localRecordId: string;
    remoteRecord: EntityRecord;
    syncErrorCode: string;
    syncErrorMessage: string;
  },
) {
  await db.runAsync(
    `
      UPDATE entity_records
      SET sync_status = 'conflict',
          sync_error_code = ?,
          sync_error_message = ?,
          conflict_remote_values_json = ?,
          conflict_remote_display_name = ?,
          conflict_remote_updated_at = ?
      WHERE local_id = ?
    `,
    syncErrorCode,
    syncErrorMessage,
    JSON.stringify(remoteRecord.values),
    remoteRecord.displayName,
    remoteRecord.updatedAt,
    localRecordId,
  );
}

function hasRemoteVersionChanged(localRemoteUpdatedAt: string | null, nextRemoteUpdatedAt: string) {
  return !localRemoteUpdatedAt || localRemoteUpdatedAt !== nextRemoteUpdatedAt;
}

async function upsertEntityDefinition(
  contractId: string,
  entityTypeId: string,
  definition: EntityDefinition,
  syncedAt: string,
) {
  const db = await getDatabase();

  await db.runAsync(
    `
      INSERT INTO entity_definitions (entity_type_id, contract_id, definition_json, synced_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(entity_type_id, contract_id)
      DO UPDATE SET definition_json = excluded.definition_json, synced_at = excluded.synced_at
    `,
    entityTypeId,
    contractId,
    JSON.stringify(definition),
    syncedAt,
  );
}

async function getEntityDefinition(
  contractId: string,
  entityTypeId: string,
): Promise<CachedEntityDefinition | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ definition_json: string; synced_at: string }>(
    `
      SELECT definition_json, synced_at
      FROM entity_definitions
      WHERE entity_type_id = ? AND contract_id = ?
      LIMIT 1
    `,
    entityTypeId,
    contractId,
  );

  if (!row) {
    return null;
  }

  return {
    definition: JSON.parse(row.definition_json) as EntityDefinition,
    syncedAt: row.synced_at,
  };
}

async function getSelectedContractId(ownerKey?: string | null) {
  const db = await getDatabase();
  const keys = ownerKey
    ? [`${SELECTED_CONTRACT_ID_KEY}:${ownerKey}`]
    : [SELECTED_CONTRACT_ID_KEY];

  for (const key of keys) {
    const row = await db.getFirstAsync<{ value: string }>(
      `SELECT value FROM app_metadata WHERE key = ? LIMIT 1`,
      key,
    );

    if (row?.value) {
      return row.value;
    }
  }

  return null;
}

async function getStateUpdateSyncDiagnosticsTelemetry(ownerKey: string): Promise<StateUpdateSyncDiagnosticsTelemetry | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_metadata WHERE key = ? LIMIT 1`,
    stateUpdateSyncDiagnosticsKey(ownerKey),
  );

  if (!row?.value) {
    return null;
  }

  return parseStateUpdateSyncDiagnosticsTelemetry(row.value);
}

async function getOfflinePreparationDiagnostics(ownerKey: string): Promise<OfflinePreparationDiagnostics | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_metadata WHERE key = ? LIMIT 1`,
    offlinePreparationDiagnosticsKey(ownerKey),
  );

  if (!row?.value) {
    return null;
  }

  return parseOfflinePreparationDiagnostics(row.value);
}

async function getAttendanceDaySnapshotHydration(input: AttendanceDaySnapshotScope): Promise<AttendanceDaySnapshotHydration | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_metadata WHERE key = ? LIMIT 1`,
    attendanceDaySnapshotHydrationKey(input),
  );

  if (!row?.value) {
    return null;
  }

  return parseAttendanceDaySnapshotHydration(row.value);
}

function stateUpdateCurrentCoverageKey(input: StateUpdateCurrentCoverageScope) {
  return localScopeKey("state_update_current_coverage", [
    input.ownerKey, input.contractId, input.appViewId,
    input.sourceEntityTypeId, input.targetEntityTypeId, input.date ?? null,
    input.dateFieldId ?? null, input.uniqueness ?? null, input.historyMode ?? null,
    input.identity ? compositeIdentityKey(input.identity)! : null,
    input.scheduleBindingId ?? null,
  ]);
}

async function getStateUpdateCurrentCoverage(input: StateUpdateCurrentCoverageScope): Promise<StateUpdateCurrentCoverage | null> {
  if (!usesDatedSubjectHistory(input) && input.uniqueness !== "subject-date-fields") return null;
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM app_metadata WHERE key = ?", stateUpdateCurrentCoverageKey(input));
  if (!row) return null;
  let coverage: StateUpdateCurrentCoverage;
  try { coverage = JSON.parse(row.value) as StateUpdateCurrentCoverage; } catch { return null; }
  if (!coverage || !coverage.subjects || Array.isArray(coverage.subjects) || typeof coverage.subjects !== "object" ||
      !["complete", "partial"].includes(coverage.status) || typeof coverage.sourceComplete !== "boolean" ||
      !Number.isInteger(coverage.totalSubjects) || coverage.totalSubjects < 0 ||
      !Number.isInteger(coverage.requestCount) || coverage.requestCount < 0 ||
      !Number.isFinite(coverage.durationMs) || coverage.durationMs < 0 ||
      typeof coverage.refreshedAt !== "string" || !Number.isFinite(Date.parse(coverage.refreshedAt))) return null;
  const outcomes = Object.fromEntries(Object.entries(coverage.subjects).map(([id, outcome]) => [id,
    outcome?.status === "verified" && (outcome.remoteRecordId === null ||
      (typeof outcome.remoteRecordId === "string" && outcome.remoteRecordId.length > 0))
      ? outcome : { status: "failed" as const },
  ]));
  const scope = await stateUpdateV10Scope(db, input);
  const snapshots = await stateUpdateSnapshots(db, scope);
  const legacy = await db.getAllAsync<EntityRecordRow>(
    "SELECT * FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND json_extract(values_json,'$.appViewId')=? AND sync_status='synced'",
    input.ownerKey, input.contractId, input.targetEntityTypeId, input.appViewId);
  const available = new Set([...snapshots.filter(s => s.verified).map(s => s.row),
    ...legacy.filter(row => !JSON.parse(row.values_json).__opcoStateUpdateRemote &&
      !snapshots.some(s => stateUpdateLogicalRemoteId(s.row) === row.server_id))]
    .filter(row => !!stateUpdateEventDate(row, input) && (!input.scheduleBindingId || (()=>{
      const application=stateUpdateScheduleMetadata(JSON.parse(row.values_json)).scheduleApplication;
      return application && ("kind" in application || application.bindingId===input.scheduleBindingId);
    })()))
    .map(row => JSON.stringify([JSON.parse(row.values_json).subjectRecordId, stateUpdateLogicalRemoteId(row)])));
  const subjects = Object.fromEntries(Object.entries(outcomes).map(([id, outcome]) => [id,
    outcome?.status === "verified" && (outcome.remoteRecordId === null ||
      (typeof outcome.remoteRecordId === "string" && outcome.remoteRecordId.length > 0 &&
        available.has(JSON.stringify([id, outcome.remoteRecordId]))))
      ? outcome : { status: "failed" as const },
  ]));
  const sourceRows = await db.getAllAsync<{ serverId: string | null }>(
    "SELECT server_id AS serverId FROM entity_records WHERE owner_key = ? AND contract_id = ? AND entity_type_id = ?",
    input.ownerKey, input.contractId, input.sourceEntityTypeId);
  const sourceComplete = coverage.sourceComplete && sourceRows.length === coverage.totalSubjects &&
    sourceRows.every(source => !!source.serverId && Object.hasOwn(subjects, source.serverId));
  const verified = Object.values(subjects).filter(outcome => outcome.status === "verified").length;
  const requestBatchSize = coverage.requestBatchSize ?? 1;
  if (!Number.isInteger(requestBatchSize) || requestBatchSize < 1 || requestBatchSize > 100) return null;
  return { ...coverage, subjects, sourceComplete,
    status: coverage.status === "complete" && sourceComplete && verified === coverage.totalSubjects &&
      Object.keys(subjects).length === coverage.totalSubjects && coverage.requestCount * requestBatchSize >= verified ? "complete" : "partial" };
}

async function setStateUpdateCurrentCoverage(input: StateUpdateCurrentCoverageScope & {
  coverage: StateUpdateCurrentCoverage;
  notifyCacheChange?: boolean;
}) {
  const db = await getDatabase();
  await db.runAsync(
    "INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    stateUpdateCurrentCoverageKey(input), JSON.stringify(input.coverage),
  );
  if (input.notifyCacheChange !== false) notifyLocalDatabaseCacheChangeListeners({ kind: "coverage", ownerKey: input.ownerKey, contractId: input.contractId });
}

async function getStateUpdateSnapshotCoverage(input: StateUpdateScope): Promise<StateUpdateSnapshotCoverage | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_metadata WHERE key = ? LIMIT 1`,
    stateUpdateSnapshotCoverageKey(input),
  );

  const coverage = row?.value ? parseStateUpdateSnapshotCoverage(row.value) : null;
  if (!coverage) return null;
  const scope = await stateUpdateV10Scope(db, input);
  const snapshots = await stateUpdateSnapshots(db, scope);
  if (snapshots.length && coverage.status === "complete") {
    const available = snapshots.filter(s => s.verified &&
      (usesDatedSubjectHistory(input) ? !!stateUpdateEventDate(s.row, input) : !input.date ||
        normalizeStateUpdateLogicalDate(JSON.parse(s.row.values_json).date) === normalizeStateUpdateLogicalDate(input.date)));
    if (available.length < coverage.total) return { ...coverage, contentVerified: false, status: "partial" };
  }
  return usesDatedSubjectHistory(input) && coverage.contentVerified !== true
    ? { ...coverage, status: "partial" } : coverage;
}

async function markAttendanceDaySnapshotHydrated(input: AttendanceDaySnapshotScope & { refreshedAt?: string }) {
  const db = await getDatabase();
  const refreshedAt = input.refreshedAt ?? new Date().toISOString();

  await db.runAsync(
    `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
    attendanceDaySnapshotHydrationKey(input),
    JSON.stringify({ lastSuccessfulRefreshAt: refreshedAt }),
  );
  notifyLocalDatabaseCacheChangeListeners({ kind: "coverage", ownerKey: input.ownerKey, contractId: input.contractId });
}

async function markStateUpdateSnapshotCoverage(input: StateUpdateSnapshotCoverageInput) {
  const db = await getDatabase();
  const current = await getStateUpdateSnapshotCoverage(input);
  const page = Math.max(1, input.pagination.page);
  const continuesExistingCoverage = page === 1 || current?.downloadedThroughPage === page - 1;
  const downloadedThroughPage = page === 1
    ? 1
    : continuesExistingCoverage
      ? page
      : current?.downloadedThroughPage ?? 0;
  const verified = !usesDatedSubjectHistory(input) ||
    (input.snapshotResult?.contentVerified === true &&
      input.snapshotResult.persistedRemoteEventCount === input.pagination.total);
  const coverage: StateUpdateSnapshotCoverage = {
    ...(usesDatedSubjectHistory(input) ? { contentVerified: verified } : {}),
    downloadedThroughPage,
    lastSuccessfulRefreshAt: input.refreshedAt ?? new Date().toISOString(),
    pageSize: input.pagination.pageSize,
    status: verified && page === 1 && !input.pagination.hasMore ? "complete" : "partial",
    total: input.pagination.total,
  };

  await db.runAsync(
    `INSERT INTO app_metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    stateUpdateSnapshotCoverageKey(input),
    JSON.stringify(coverage),
  );
  notifyLocalDatabaseCacheChangeListeners({ kind: "coverage", ownerKey: input.ownerKey, contractId: input.contractId });
}

function offlinePreparationReceiptKey(ownerKey: string, contractId: string) {
  return "offline_preparation_receipt:v1:" + JSON.stringify([ownerKey, contractId]);
}
async function getOfflinePreparationRunReceipt(ownerKey: string, contractId: string): Promise<OfflinePreparationRunReceipt | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?", offlinePreparationReceiptKey(ownerKey, contractId));
  if (!row) return null;
  try { return normalizeOfflinePreparationRunReceipt(JSON.parse(row.value), ownerKey, contractId); } catch { return null; }
}
async function setOfflinePreparationRunReceipt(ownerKey: string, contractId: string, receipt: OfflinePreparationRunReceipt) {
  const valid = normalizeOfflinePreparationRunReceipt(receipt, ownerKey, contractId);
  if (!valid) throw Error("INVALID_PREPARATION_RECEIPT");
  const db = await getDatabase();
  await db.runAsync("INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)", offlinePreparationReceiptKey(ownerKey, contractId), JSON.stringify(valid));
}

async function setOfflinePreparationDiagnostics(ownerKey: string, diagnostics: OfflinePreparationDiagnostics) {
  const db = await getDatabase();

  await db.runAsync(
    `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
    offlinePreparationDiagnosticsKey(ownerKey),
    JSON.stringify(diagnostics),
  );
}

async function setStateUpdateSyncDiagnosticsTelemetry(ownerKey: string, telemetry: StateUpdateSyncDiagnosticsTelemetry) {
  const db = await getDatabase();

  await db.runAsync(
    `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
    stateUpdateSyncDiagnosticsKey(ownerKey),
    JSON.stringify(telemetry),
  );
}

async function getRecordsOpeningHistory(ownerKey: string, contractId: string) {
  const db = await getDatabase();
  const key = recordsOpeningHistoryKey(ownerKey, contractId);
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_metadata WHERE key = ? LIMIT 1`,
    key,
  );
  const history = parseRecordsOpeningHistory(row?.value);
  const interrupted = interruptUnfinishedRecordsOpenings(history);

  if (JSON.stringify(interrupted) !== JSON.stringify(history)) {
    void db.runAsync(
      `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
      key,
      JSON.stringify(interrupted),
    ).catch(() => undefined);
  }

  return interrupted;
}

async function upsertRecordsOpeningMeasurement(
  ownerKey: string,
  contractId: string,
  measurement: RecordsOpeningMeasurement,
) {
  const ownerScope = localScopeKey("records-opening-owner", [ownerKey]);
  const key = recordsOpeningHistoryKey(ownerKey, contractId);
  const generation = recordsOpeningHistoryGenerations.get(ownerScope) ?? 0;
  const previous = recordsOpeningHistoryWriteQueues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(async () => {
    if ((recordsOpeningHistoryGenerations.get(ownerScope) ?? 0) !== generation) return;

    const db = await getDatabase();
    const row = await db.getFirstAsync<{ value: string }>(
      `SELECT value FROM app_metadata WHERE key = ? LIMIT 1`,
      key,
    );
    const history = upsertRecordsOpeningHistory(parseRecordsOpeningHistory(row?.value), measurement);

    if ((recordsOpeningHistoryGenerations.get(ownerScope) ?? 0) !== generation) return;

    await db.runAsync(
      `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
      key,
      JSON.stringify(history),
    );
  });

  recordsOpeningHistoryWriteQueues.set(key, next);
  await next.finally(() => {
    if (recordsOpeningHistoryWriteQueues.get(key) === next) recordsOpeningHistoryWriteQueues.delete(key);
  });
}

async function clearRecordsOpeningHistory(ownerKey: string) {
  const ownerScope = localScopeKey("records-opening-owner", [ownerKey]);
  recordsOpeningHistoryGenerations.set(ownerScope, (recordsOpeningHistoryGenerations.get(ownerScope) ?? 0) + 1);
  const db = await getDatabase();

  await db.runAsync(
    `DELETE FROM app_metadata WHERE substr(key, 1, length(?)) = ?`,
    localScopeKeyPrefix(RECORDS_OPENING_HISTORY_KEY, [ownerKey]),
    localScopeKeyPrefix(RECORDS_OPENING_HISTORY_KEY, [ownerKey]),
  );
}

function parseRecordsOpeningHistory(value: string | undefined) {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.slice(0, 20) as RecordsOpeningMeasurement[] : [];
  } catch {
    return [];
  }
}

async function recordStateUpdateVisibleErrorEvent(ownerKey: string, event: StateUpdateVisibleErrorTelemetry) {
  const current = await getStateUpdateSyncDiagnosticsTelemetry(ownerKey);

  await setStateUpdateSyncDiagnosticsTelemetry(ownerKey, {
    currentConnectivity: current?.currentConnectivity ?? {
      status: "unknown",
      updatedAt: event.occurredAt,
    },
    lastReconnect: current?.lastReconnect ?? {
      detected: false,
      detectedAt: null,
      previousConnectivityStatus: null,
      resultingConnectivityStatus: null,
    },
    lastReconnectPreflight: current?.lastReconnectPreflight ?? null,
    lastStateUpdateActivity: current?.lastStateUpdateActivity ?? null,
    lastStateUpdateSync: current?.lastStateUpdateSync ?? null,
    lastSessionTermination: current?.lastSessionTermination ?? null,
    lastVisibleErrorEvent: event,
    reconnectRunHistory: current?.reconnectRunHistory ?? [],
    requestHistory: current?.requestHistory ?? [],
  });
}

async function recordStateUpdateSessionTermination(ownerKey: string, event: StateUpdateSessionTerminationTelemetry) {
  const current = await getStateUpdateSyncDiagnosticsTelemetry(ownerKey);

  await setStateUpdateSyncDiagnosticsTelemetry(ownerKey, {
    currentConnectivity: current?.currentConnectivity ?? {
      status: "unknown",
      updatedAt: event.timestamp,
    },
    lastReconnect: current?.lastReconnect ?? {
      detected: false,
      detectedAt: null,
      previousConnectivityStatus: null,
      resultingConnectivityStatus: null,
    },
    lastReconnectPreflight: current?.lastReconnectPreflight ?? null,
    lastStateUpdateActivity: current?.lastStateUpdateActivity ?? null,
    lastStateUpdateSync: current?.lastStateUpdateSync ?? null,
    lastSessionTermination: event,
    lastVisibleErrorEvent: current?.lastVisibleErrorEvent ?? null,
    reconnectRunHistory: current?.reconnectRunHistory ?? [],
    requestHistory: current?.requestHistory ?? [],
  });
}

async function resolveStateUpdateVisibleErrorEvent(ownerKey: string, resolution: StateUpdateVisibleErrorResolution) {
  const current = await getStateUpdateSyncDiagnosticsTelemetry(ownerKey);
  const lastVisibleErrorEvent = current?.lastVisibleErrorEvent;

  if (!current || !lastVisibleErrorEvent || lastVisibleErrorEvent.clearedAt) {
    return;
  }

  await setStateUpdateSyncDiagnosticsTelemetry(ownerKey, {
    ...current,
    lastVisibleErrorEvent: {
      ...lastVisibleErrorEvent,
      clearedAt: new Date().toISOString(),
      resolution,
    },
    requestHistory: current.requestHistory ?? [],
  });
}

async function setSelectedContractId(contractId: string | null, ownerKey?: string | null) {
  const db = await getDatabase();
  const key = ownerKey ? `${SELECTED_CONTRACT_ID_KEY}:${ownerKey}` : SELECTED_CONTRACT_ID_KEY;

  if (!contractId) {
    await db.runAsync(`DELETE FROM app_metadata WHERE key = ?`, key);

    if (!ownerKey) {
      await db.runAsync(`DELETE FROM app_metadata WHERE key LIKE ?`, `${SELECTED_CONTRACT_ID_KEY}:%`);
    }

    return;
  }

  await db.runAsync(
    `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
    key,
    contractId,
  );
}

async function getAttendanceContextSelection(
  ownerKey: string,
  contractId: string,
  appViewId: string,
  fieldId: string,
) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM app_metadata WHERE key = ? LIMIT 1`,
    attendanceContextSelectionKey(ownerKey, contractId, appViewId, fieldId),
  );

  return row?.value ?? null;
}

async function setAttendanceContextSelection(
  ownerKey: string,
  contractId: string,
  appViewId: string,
  fieldId: string,
  optionId: string | null,
) {
  const db = await getDatabase();
  const key = attendanceContextSelectionKey(ownerKey, contractId, appViewId, fieldId);

  if (!optionId) {
    await db.runAsync(`DELETE FROM app_metadata WHERE key = ?`, key);
    return;
  }

  await db.runAsync(
    `INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?)`,
    key,
    optionId,
  );
}

function stateUpdateSyncDiagnosticsKey(ownerKey: string) {
  return localScopeKey(STATE_UPDATE_SYNC_DIAGNOSTICS_KEY, [ownerKey]);
}

function recordsOpeningHistoryKey(ownerKey: string, contractId: string) {
  return localScopeKey(RECORDS_OPENING_HISTORY_KEY, [ownerKey, contractId]);
}

function attendanceContextSelectionKey(ownerKey: string, contractId: string, appViewId: string, fieldId: string) {
  return localScopeKey(ATTENDANCE_CONTEXT_SELECTION_KEY, [ownerKey, contractId, appViewId, fieldId]);
}

function attendanceDaySnapshotHydrationKey({ appViewId, contractId, date, ownerKey, targetEntityTypeId }: AttendanceDaySnapshotScope) {
  return localScopeKey(ATTENDANCE_DAY_SNAPSHOT_HYDRATION_KEY, [ownerKey, contractId, appViewId, targetEntityTypeId, date]);
}

function stateUpdateSnapshotCoverageKey({ appViewId, contractId, date, ownerKey, identity, targetEntityTypeId }: StateUpdateScope) {
  return localScopeKey(STATE_UPDATE_SNAPSHOT_COVERAGE_KEY, [ownerKey, contractId, appViewId, targetEntityTypeId,
    normalizeStateUpdateLogicalDate(date) ?? null, identity ? compositeIdentityKey(identity)! : null]);
}

function offlinePreparationDiagnosticsKey(ownerKey: string) {
  return localScopeKey(OFFLINE_PREPARATION_DIAGNOSTICS_KEY, [ownerKey]);
}

function parseAttendanceDaySnapshotHydration(value: string): AttendanceDaySnapshotHydration | null {
  try {
    const parsed = JSON.parse(value) as Partial<AttendanceDaySnapshotHydration>;
    const lastSuccessfulRefreshAt = typeof parsed.lastSuccessfulRefreshAt === "string" ? parsed.lastSuccessfulRefreshAt : null;

    if (!lastSuccessfulRefreshAt) {
      return null;
    }

    return { lastSuccessfulRefreshAt };
  } catch {
    return null;
  }
}

function parseStateUpdateSnapshotCoverage(value: string): StateUpdateSnapshotCoverage | null {
  try {
    const parsed = JSON.parse(value) as Partial<StateUpdateSnapshotCoverage>;

    if (
      (parsed.status !== "complete" && parsed.status !== "partial") ||
      typeof parsed.lastSuccessfulRefreshAt !== "string" ||
      typeof parsed.downloadedThroughPage !== "number" ||
      typeof parsed.pageSize !== "number" ||
      typeof parsed.total !== "number"
    ) {
      return null;
    }

    return {
      ...(parsed.contentVerified !== undefined ? { contentVerified: parsed.contentVerified === true } : {}),
      downloadedThroughPage: parsed.downloadedThroughPage,
      lastSuccessfulRefreshAt: parsed.lastSuccessfulRefreshAt,
      pageSize: parsed.pageSize,
      status: parsed.status,
      total: parsed.total,
    };
  } catch {
    return null;
  }
}

function parseStateUpdateSyncDiagnosticsTelemetry(value: string): StateUpdateSyncDiagnosticsTelemetry | null {
  try {
    const parsed = JSON.parse(value) as Partial<StateUpdateSyncDiagnosticsTelemetry>;

    if (!parsed.currentConnectivity || !parsed.lastReconnect) {
      return null;
    }

    const detectedAt = typeof parsed.lastReconnect.detectedAt === "string" ? parsed.lastReconnect.detectedAt : null;
    const previousConnectivityStatus = normalizeNullableConnectivityStatus(parsed.lastReconnect.previousConnectivityStatus);
    const resultingConnectivityStatus = normalizeNullableConnectivityStatus(parsed.lastReconnect.resultingConnectivityStatus);

    return {
      currentConnectivity: {
        status: normalizeConnectivityStatus(parsed.currentConnectivity.status),
        updatedAt: typeof parsed.currentConnectivity.updatedAt === "string" ? parsed.currentConnectivity.updatedAt : null,
      },
      lastReconnect: {
        detected: Boolean(detectedAt && previousConnectivityStatus && resultingConnectivityStatus),
        detectedAt,
        previousConnectivityStatus,
        resultingConnectivityStatus,
      },
      lastReconnectPreflight: normalizeStateUpdateReconnectPreflightTelemetry(parsed.lastReconnectPreflight),
      lastStateUpdateActivity: normalizeLastStateUpdateActivityTelemetry(parsed.lastStateUpdateActivity),
      lastStateUpdateSync: normalizeLastStateUpdateSyncTelemetry(parsed.lastStateUpdateSync),
      lastSessionTermination: normalizeStateUpdateSessionTerminationTelemetry(parsed.lastSessionTermination),
      lastVisibleErrorEvent: normalizeLastVisibleErrorEventTelemetry(parsed.lastVisibleErrorEvent),
      reconnectRunHistory: normalizeStateUpdateReconnectRunHistory(parsed.reconnectRunHistory),
      requestHistory: normalizeStateUpdateRequestHistory(parsed.requestHistory),
    };
  } catch {
    return null;
  }
}

async function markStateUpdateSyncDiagnosticsReconciledFromSnapshot({
  completedAt,
  ownerKey,
}: {
  completedAt: string;
  ownerKey: string;
}) {
  const current = await getStateUpdateSyncDiagnosticsTelemetry(ownerKey);
  const previousRun = current?.lastStateUpdateSync;

  await setStateUpdateSyncDiagnosticsTelemetry(ownerKey, {
    currentConnectivity: current?.currentConnectivity ?? {
      status: "unknown",
      updatedAt: completedAt,
    },
    lastReconnect: current?.lastReconnect ?? {
      detected: false,
      detectedAt: null,
      previousConnectivityStatus: null,
      resultingConnectivityStatus: null,
    },
    lastReconnectPreflight: current?.lastReconnectPreflight ?? null,
    lastStateUpdateActivity: {
      completedAt,
      lastRequestDiagnostics: previousRun?.lastRequestDiagnostics ?? null,
      operationsCompleted: Math.max(previousRun?.operationsCompleted ?? 0, 1),
      operationsFailed: 0,
      result: "reconciled_success",
      startedAt: previousRun?.startedAt ?? completedAt,
      syncRunId: previousRun?.syncRunId ?? null,
      timeoutOccurred: previousRun?.timeoutOccurred ?? (previousRun?.reconciledAfterTimeout === true),
      trigger: "snapshot_reconciliation",
      type: "snapshot_reconciliation",
    },
    lastStateUpdateSync: previousRun ?? null,
    lastSessionTermination: current?.lastSessionTermination ?? null,
    lastVisibleErrorEvent: current?.lastVisibleErrorEvent ?? null,
    reconnectRunHistory: current?.reconnectRunHistory ?? [],
    requestHistory: current?.requestHistory ?? [],
  });
}

function normalizeLastStateUpdateSyncTelemetry(
  telemetry: Partial<StateUpdateSyncDiagnosticsTelemetry["lastStateUpdateSync"]> | null | undefined,
): StateUpdateSyncDiagnosticsTelemetry["lastStateUpdateSync"] {
  if (!telemetry || typeof telemetry.startedAt !== "string") {
    return null;
  }

  return {
    completedAt: typeof telemetry.completedAt === "string" ? telemetry.completedAt : null,
    lastRequestDiagnostics: normalizeStateUpdateRequestDiagnostics(telemetry.lastRequestDiagnostics),
    operationsAttempted: normalizeDiagnosticCount(telemetry.operationsAttempted),
    operationsCompleted: normalizeDiagnosticCount(telemetry.operationsCompleted),
    operationsFailed: normalizeDiagnosticCount(telemetry.operationsFailed),
    operationsSelected: normalizeDiagnosticCount(telemetry.operationsSelected),
    reconciledAfterTimeout: telemetry.reconciledAfterTimeout === true,
    result: normalizeStateUpdateSyncTelemetryResult(telemetry.result),
    startedAt: telemetry.startedAt,
    syncRunId: typeof telemetry.syncRunId === "string" ? telemetry.syncRunId : null,
    timeoutOccurred: telemetry.timeoutOccurred === true || telemetry.reconciledAfterTimeout === true,
    trigger: normalizeStateUpdateSyncTrigger(telemetry.trigger),
  };
}

function normalizeLastStateUpdateActivityTelemetry(
  telemetry: Partial<StateUpdateSyncDiagnosticsTelemetry["lastStateUpdateActivity"]> | null | undefined,
): StateUpdateSyncDiagnosticsTelemetry["lastStateUpdateActivity"] {
  if (!telemetry || typeof telemetry.startedAt !== "string") {
    return null;
  }

  const type = telemetry.type === "auth_refresh" ||
    telemetry.type === "ready_check" ||
    telemetry.type === "reconnect" ||
    telemetry.type === "snapshot_reconciliation" ||
    telemetry.type === "sync"
    ? telemetry.type
    : null;

  if (!type) {
    return null;
  }

  return {
    completedAt: typeof telemetry.completedAt === "string" ? telemetry.completedAt : null,
    lastRequestDiagnostics: normalizeStateUpdateRequestDiagnostics(telemetry.lastRequestDiagnostics),
    operationsCompleted: normalizeDiagnosticCount(telemetry.operationsCompleted),
    operationsFailed: normalizeDiagnosticCount(telemetry.operationsFailed),
    result: normalizeStateUpdateSyncTelemetryResult(telemetry.result),
    startedAt: telemetry.startedAt,
    syncRunId: typeof telemetry.syncRunId === "string" ? telemetry.syncRunId : null,
    timeoutOccurred: telemetry.timeoutOccurred === true,
    trigger: telemetry.trigger === "auth_refresh" ||
      telemetry.trigger === "snapshot_reconciliation" ||
      telemetry.trigger === "ready_check" ||
      telemetry.trigger === "reconnect"
      ? telemetry.trigger
      : normalizeStateUpdateSyncTrigger(telemetry.trigger),
    type,
  };
}

function normalizeStateUpdateReconnectPreflightTelemetry(
  telemetry: Partial<StateUpdateSyncDiagnosticsTelemetry["lastReconnectPreflight"]> | null | undefined,
): StateUpdateSyncDiagnosticsTelemetry["lastReconnectPreflight"] {
  if (!telemetry || typeof telemetry !== "object") {
    return null;
  }

  const trigger = normalizeStateUpdateSyncTrigger(telemetry.trigger);

  return {
    authDecision: telemetry.authDecision === "refresh_required" || telemetry.authDecision === "token_valid" ? telemetry.authDecision : null,
    authRefreshCompletedAt: normalizeDiagnosticTimestamp(telemetry.authRefreshCompletedAt),
    authRefreshStartedAt: normalizeDiagnosticTimestamp(telemetry.authRefreshStartedAt),
    completedAt: normalizeDiagnosticTimestamp(telemetry.completedAt),
    countPendingOperationsCount: normalizeNullableDiagnosticCount(telemetry.countPendingOperationsCount),
    countPendingOperationsDurationMs: normalizeNullableDiagnosticDuration(telemetry.countPendingOperationsDurationMs),
    debounceCompletedAt: normalizeDiagnosticTimestamp(telemetry.debounceCompletedAt),
    debounceDurationMs: normalizeNullableDiagnosticDuration(telemetry.debounceDurationMs),
    debounceStartedAt: normalizeDiagnosticTimestamp(telemetry.debounceStartedAt),
    listPendingStateUpdateOperationsCount: normalizeNullableDiagnosticCount(telemetry.listPendingStateUpdateOperationsCount),
    listPendingStateUpdateOperationsDurationMs: normalizeNullableDiagnosticDuration(telemetry.listPendingStateUpdateOperationsDurationMs),
    readinessAttempts: normalizeNullableDiagnosticCount(telemetry.readinessAttempts),
    readinessCompletedAt: normalizeDiagnosticTimestamp(telemetry.readinessCompletedAt),
    readinessConfirmedAt: normalizeDiagnosticTimestamp(telemetry.readinessConfirmedAt),
    readinessDurationMs: normalizeNullableDiagnosticDuration(telemetry.readinessDurationMs),
    readinessStartedAt: normalizeDiagnosticTimestamp(telemetry.readinessStartedAt),
    reconnectDetectedAt: normalizeDiagnosticTimestamp(telemetry.reconnectDetectedAt),
    runSyncStartedAt: normalizeDiagnosticTimestamp(telemetry.runSyncStartedAt),
    scopeCheckAfterReadiness: telemetry.scopeCheckAfterReadiness === "contract_changed" ||
      telemetry.scopeCheckAfterReadiness === "current" ||
      telemetry.scopeCheckAfterReadiness === "owner_changed" ||
      telemetry.scopeCheckAfterReadiness === "token_changed"
      ? telemetry.scopeCheckAfterReadiness
      : null,
    recordsOperationsCompleted: normalizeNullableDiagnosticCount(telemetry.recordsOperationsCompleted),
    recordsOperationsConflicted: normalizeNullableDiagnosticCount(telemetry.recordsOperationsConflicted),
    recordsOperationsFailed: normalizeNullableDiagnosticCount(telemetry.recordsOperationsFailed),
    recordsOperationsRetriable: normalizeNullableDiagnosticCount(telemetry.recordsOperationsRetriable),
    recordsPhaseCompletedAt: normalizeDiagnosticTimestamp(telemetry.recordsPhaseCompletedAt),
    recordsPhaseFailedAt: normalizeDiagnosticTimestamp(telemetry.recordsPhaseFailedAt),
    recordsPhaseResult: telemetry.recordsPhaseResult === "completed" || telemetry.recordsPhaseResult === "failed"
      ? telemetry.recordsPhaseResult
      : null,
    recordsPhaseStartedAt: normalizeDiagnosticTimestamp(telemetry.recordsPhaseStartedAt),
    stateUpdateOperationsSelected: normalizeNullableDiagnosticCount(telemetry.stateUpdateOperationsSelected),
    stateUpdatePhaseCompletedAt: normalizeDiagnosticTimestamp(telemetry.stateUpdatePhaseCompletedAt),
    stateUpdatePhaseFailedAt: normalizeDiagnosticTimestamp(telemetry.stateUpdatePhaseFailedAt),
    stateUpdatePhaseResult: telemetry.stateUpdatePhaseResult === "completed" || telemetry.stateUpdatePhaseResult === "failed"
      ? telemetry.stateUpdatePhaseResult
      : null,
    stateUpdatePhaseStartedAt: normalizeDiagnosticTimestamp(telemetry.stateUpdatePhaseStartedAt),
    shouldSyncCompletedAt: normalizeDiagnosticTimestamp(telemetry.shouldSyncCompletedAt),
    shouldSyncDurationMs: normalizeNullableDiagnosticDuration(telemetry.shouldSyncDurationMs),
    shouldSyncResult: typeof telemetry.shouldSyncResult === "boolean" ? telemetry.shouldSyncResult : null,
    shouldSyncStartedAt: normalizeDiagnosticTimestamp(telemetry.shouldSyncStartedAt),
    syncPendingWorkCompletedAt: normalizeDiagnosticTimestamp(telemetry.syncPendingWorkCompletedAt),
    syncPendingWorkStartedAt: normalizeDiagnosticTimestamp(telemetry.syncPendingWorkStartedAt),
    syncRunId: normalizeDiagnosticToken(telemetry.syncRunId),
    trigger,
  };
}

function normalizeStateUpdateReconnectRunHistory(
  telemetry: Partial<StateUpdateSyncDiagnosticsTelemetry>["reconnectRunHistory"],
): StateUpdateSyncDiagnosticsTelemetry["reconnectRunHistory"] {
  if (!Array.isArray(telemetry)) {
    return [];
  }

  return telemetry
    .map((entry) => normalizeStateUpdateReconnectPreflightTelemetry(entry))
    .filter((entry): entry is NonNullable<StateUpdateSyncDiagnosticsTelemetry["lastReconnectPreflight"]> => Boolean(entry?.syncRunId))
    .slice(-STATE_UPDATE_RECONNECT_RUN_HISTORY_LIMIT);
}

function normalizeLastVisibleErrorEventTelemetry(
  telemetry: Partial<StateUpdateSyncDiagnosticsTelemetry["lastVisibleErrorEvent"]> | null | undefined,
): StateUpdateSyncDiagnosticsTelemetry["lastVisibleErrorEvent"] {
  if (!telemetry || typeof telemetry.occurredAt !== "string" || typeof telemetry.operation !== "string") {
    return null;
  }

  return {
    clearedAt: typeof telemetry.clearedAt === "string" ? telemetry.clearedAt : null,
    durationMs: typeof telemetry.durationMs === "number" ? telemetry.durationMs : null,
    errorCode: typeof telemetry.errorCode === "string" ? telemetry.errorCode : "UNKNOWN_ERROR",
    httpStatus: typeof telemetry.httpStatus === "number" ? telemetry.httpStatus : null,
    method: typeof telemetry.method === "string" ? telemetry.method : null,
    occurredAt: telemetry.occurredAt,
    operation: telemetry.operation,
    pathTemplate: typeof telemetry.pathTemplate === "string" ? telemetry.pathTemplate : null,
    resolution: normalizeStateUpdateVisibleErrorResolution(telemetry.resolution),
    syncRunId: typeof telemetry.syncRunId === "string" ? telemetry.syncRunId : null,
    timeoutOccurred: telemetry.timeoutOccurred === true,
  };
}

function normalizeStateUpdateSessionTerminationTelemetry(
  telemetry: Partial<StateUpdateSyncDiagnosticsTelemetry["lastSessionTermination"]> | null | undefined,
): StateUpdateSyncDiagnosticsTelemetry["lastSessionTermination"] {
  if (!telemetry || typeof telemetry.timestamp !== "string" || typeof telemetry.errorCode !== "string") {
    return null;
  }

  const reason = telemetry.reason === "refresh_invalid" ||
    telemetry.reason === "token_invalid" ||
    telemetry.reason === "user_sign_out"
    ? telemetry.reason
    : null;
  const source = telemetry.source === "AUTH_REFRESH" ||
    telemetry.source === "AUTHENTICATED_REQUEST" ||
    telemetry.source === "USER"
    ? telemetry.source
    : null;

  if (!reason || !source) {
    return null;
  }

  return {
    errorCode: telemetry.errorCode,
    reason,
    requestId: normalizeDiagnosticToken(telemetry.requestId),
    source,
    timestamp: telemetry.timestamp,
  };
}

function normalizeStateUpdateRequestDiagnostics(value: unknown): StateUpdateRequestDiagnostics | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const diagnostics = value as Record<string, unknown>;
  const requestStartedAt = diagnostics.requestStartedAt;
  const requestCompletedAt = diagnostics.requestCompletedAt;
  const requestDurationMs = diagnostics.requestDurationMs;
  const timeoutMs = diagnostics.timeoutMs;
  const pathTemplate = diagnostics.pathTemplate;

  if (
    typeof requestStartedAt !== "string" ||
    typeof requestCompletedAt !== "string" ||
    typeof requestDurationMs !== "number" ||
    typeof timeoutMs !== "number" ||
    typeof pathTemplate !== "string"
  ) {
    return null;
  }

  return {
    abortControllerTriggered: diagnostics.abortControllerTriggered === true,
    attemptNumber: normalizeDiagnosticAttemptNumber(diagnostics.attemptNumber),
    diagnosticOperation: normalizeDiagnosticOperation(diagnostics.diagnosticOperation),
    diagnosticRequestId: normalizeDiagnosticToken(diagnostics.diagnosticRequestId) ?? "unknown",
    diagnosticSyncRunId: normalizeDiagnosticToken(diagnostics.diagnosticSyncRunId),
    errorCode: normalizeDiagnosticToken(diagnostics.errorCode),
    fetchResolvedAt: typeof diagnostics.fetchResolvedAt === "string" ? diagnostics.fetchResolvedAt : null,
    httpStatus: typeof diagnostics.httpStatus === "number" ? diagnostics.httpStatus : null,
    method: typeof diagnostics.method === "string" ? diagnostics.method : "UNKNOWN",
    operationResult: normalizeDiagnosticOperationResult(diagnostics.operationResult),
    pathTemplate,
    requestCompletedAt,
    requestDurationMs,
    requestStartedAt,
    responseBodyStartedAt: typeof diagnostics.responseBodyStartedAt === "string" ? diagnostics.responseBodyStartedAt : null,
    responseParsedAt: typeof diagnostics.responseParsedAt === "string" ? diagnostics.responseParsedAt : null,
    responseRequestId: normalizeDiagnosticToken(diagnostics.responseRequestId),
    responseStarted: diagnostics.responseStarted === true,
    serverTiming: normalizeServerTiming(diagnostics.serverTiming),
    timeoutMs,
  };
}

function normalizeStateUpdateRequestHistory(value: unknown): StateUpdateRequestHistoryEvent[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .flatMap((item) => {
      const diagnostics = normalizeStateUpdateRequestDiagnostics(item);

      if (!diagnostics || !item || typeof item !== "object") {
        return [];
      }

      const interpretation = (item as Record<string, unknown>).interpretation;

      return [{
        ...diagnostics,
        interpretation: normalizeRequestInterpretation(interpretation),
      }];
    })
    .slice(-STATE_UPDATE_REQUEST_HISTORY_LIMIT);
}

function normalizeDiagnosticOperationResult(value: unknown) {
  return value === "diagnostics_error" ||
    value === "http_error" ||
    value === "network_error" ||
    value === "response_parse_error" ||
    value === "response_validation_error" ||
    value === "success" ||
    value === "transport_timeout" ||
    value === "unknown"
    ? value
    : undefined;
}

function normalizeServerTiming(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const metric = item as Record<string, unknown>;
      const name = typeof metric.name === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(metric.name)
        ? metric.name
        : null;

      if (!name) {
        return null;
      }

      return {
        description: typeof metric.description === "string" ? metric.description : null,
        durationMs: typeof metric.durationMs === "number" && Number.isFinite(metric.durationMs) && metric.durationMs >= 0
          ? metric.durationMs
          : null,
        name,
      };
    })
    .filter((item): item is NonNullable<StateUpdateRequestHistoryEvent["serverTiming"]>[number] => Boolean(item));
}

function normalizeDiagnosticOperation(value: unknown): NonNullable<StateUpdateRequestDiagnostics["diagnosticOperation"]> {
  return value === "SAVE" ||
    value === "DAY_LOAD" ||
    value === "REFRESH_AFTER_SYNC" ||
    value === "SEARCH" ||
    value === "PERSON_LOAD" ||
    value === "RECONCILE" ||
    value === "READY_CHECK" ||
    value === "AUTH_REFRESH" ||
    value === "HEALTH" ||
    value === "OTHER"
    ? value
    : "OTHER";
}

function normalizeDiagnosticToken(value: unknown) {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,96}$/.test(value) ? value : null;
}

function normalizeRequestInterpretation(value: unknown): StateUpdateRequestHistoryEvent["interpretation"] {
  return value === "client_timeout_before_response" ||
    value === "http_error" ||
    value === "network_failure" ||
    value === "server_slow" ||
    value === "success" ||
    value === "unknown"
    ? value
    : "unknown";
}

function normalizeDiagnosticCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

function normalizeDiagnosticAttemptNumber(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 99 ? value : null;
}

function normalizeNullableDiagnosticCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function normalizeNullableDiagnosticDuration(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

function normalizeDiagnosticTimestamp(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  return Number.isFinite(Date.parse(value)) ? value : null;
}

function normalizeConnectivityStatus(value: unknown): StateUpdateSyncDiagnosticsTelemetry["currentConnectivity"]["status"] {
  return value === "online" || value === "offline" || value === "unknown" ? value : "unknown";
}

function normalizeNullableConnectivityStatus(value: unknown) {
  return value === "online" || value === "offline" || value === "unknown" ? value : null;
}

function normalizeStateUpdateSyncTelemetryResult(value: unknown) {
  return value === "auth_pending" ||
    value === "auth_timeout" ||
    value === "cancelled_scope_changed" ||
    value === "failed" ||
    value === "interrupted" ||
    value === "noop" ||
    value === "partial_failure" ||
    value === "ready_confirmed" ||
    value === "ready_failed" ||
    value === "reconnecting" ||
    value === "records_failed_before_state_update" ||
    value === "reconciled_success" ||
    value === "sync_started" ||
    value === "success"
    ? value
    : "failed";
}

function normalizeStateUpdateSyncTrigger(value: unknown) {
  return value === "reconnect" ||
    value === "unknown-to-online" ||
    value === "manual-retry" ||
    value === "startup-with-pending" ||
    value === "foreground/resume" ||
    value === "other"
    ? value
    : "other";
}

function normalizeStateUpdateVisibleErrorResolution(value: unknown): StateUpdateVisibleErrorResolution {
  return value === "cleared_after_success" ||
    value === "cleared_by_user" ||
    value === "refresh_failed" ||
    value === "unresolved"
    ? value
    : "unresolved";
}

function stateUpdateScheduleContextKey(input: StateUpdateScope & {policy:StateUpdateSchedulePolicy}) {
  return "state_update_schedule_context:"+JSON.stringify([input.ownerKey,input.contractId,input.appViewId,input.targetEntityTypeId,input.date??null,
    input.dateFieldId??null,input.uniqueness??null,input.historyMode??null,compositeIdentityKey(input.identity),input.policy.bindingId]);
}
async function getStateUpdateScheduleContext(input: StateUpdateScope & {policy:StateUpdateSchedulePolicy}):Promise<CachedStateUpdateScheduleContext|null> {
  const db=await getDatabase(),row=await db.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",stateUpdateScheduleContextKey(input));
  if (!row) return null;
  try {const parsed=JSON.parse(row.value) as CachedStateUpdateScheduleContext;validateScheduleResolution(input.policy,parsed.resolution,input);
    return typeof parsed.refreshedAt==="string" && Number.isFinite(Date.parse(parsed.refreshedAt)) ? parsed : null;
  } catch {return null;}
}

async function getRejectedStateUpdateCandidate(input: StateUpdateScope & {subjectRecordId:string;localRecordId?:string}):Promise<import("./state-update-offline").RejectedStateUpdateCandidate|null> {
  const db = await getDatabase();
  const record = input.localRecordId
    ? await getCachedRecordFromDatabase(db, {ownerKey:input.ownerKey,contractId:input.contractId,entityTypeId:input.targetEntityTypeId,recordId:input.localRecordId})
    : await findStateUpdateRecordForSubject(input, db);
  if (!record || record.values.appViewId !== input.appViewId || record.values.subjectRecordId !== input.subjectRecordId ||
      normalizeStateUpdateLogicalDate(record.values.date as string|undefined) !== normalizeStateUpdateLogicalDate(input.date) ||
      compositeIdentityKey(record.values.identity as import("./opco-api").CompositeStateIdentity|undefined) !== compositeIdentityKey(input.identity)) return null;
  const operation = await getStateUpdatePendingOperation(db,input.ownerKey,record.localId);
  if (!operation || operation.contractId !== input.contractId || operation.entityTypeId !== input.targetEntityTypeId || !isDefinitiveStateUpdateRejection(operation,record)) return null;
  const payload = operation.payload as OfflineStateUpdatePayload;
  return { record:normalizeStateUpdateRecord(record,operation.clientRequestId), details:payload.lastErrorDetails!, message:operation.lastErrorMessage ?? "Corrige los campos rechazados antes de reenviar." };
}

/** Only an explicitly rejected, not accepted create may pin another schedule as a NEW command. */
async function reviewStateUpdateSchedule(input:import("./state-update-offline").ReviewStateUpdateScheduleInput) {
  const db=await getDatabase();
  const metadata=stateUpdateScheduleMetadata({scheduleApplication:input.application});
  if (!metadata.scheduleApplication || "kind" in metadata.scheduleApplication || metadata.scheduleApplication.operationalDate!==input.date) throw new StateUpdateScheduleReviewError();
  const reviewedApplication=metadata.scheduleApplication;
  await db.withTransactionAsync(async tx=>{
    const row=await tx.getFirstAsync<EntityRecordRow>("SELECT * FROM entity_records WHERE local_id=? AND owner_key=? AND contract_id=? AND entity_type_id=?",input.localRecordId,input.ownerKey,input.contractId,input.targetEntityTypeId);
    const operation=await getStateUpdatePendingOperation(tx,input.ownerKey,input.localRecordId);
    const payload=operation?.payload as OfflineStateUpdatePayload|undefined;
    if(!row || row.sync_status!=="failed" || row.sync_error_code!=="SCHEDULE_REVISION_CHANGED" || stateUpdateLogicalRemoteId(row) || !operation || operation.clientRequestId!==input.clientRequestId || operation.attempts<1 || (payload as (OfflineStateUpdatePayload & {lastErrorHttpStatus?:number}) | undefined)?.lastErrorHttpStatus!==400 || operation.lastErrorCode!=="SCHEDULE_REVISION_CHANGED" || operation.serverRecordId || payload?.expectedUpdatedAt || payload?.expectedRecordId ||
      operation.contractId!==input.contractId || operation.entityTypeId!==input.targetEntityTypeId || payload?.appViewId!==input.appViewId || payload.subjectRecordId!==input.subjectRecordId || payload.date!==input.date || compositeIdentityKey(payload.identity)!==compositeIdentityKey(input.identity)) throw new StateUpdateScheduleReviewError();
    const previous=pinnedStateUpdateScheduleMetadata(JSON.parse(row.values_json),payload);
    if(stateUpdateSchedulesEqual(previous,metadata))throw new StateUpdateScheduleReviewError();
    if(canonicalScheduleMetadata(previous.scheduleApplication)!==canonicalScheduleMetadata(input.previousApplication) || "kind" in input.previousApplication || input.previousApplication.bindingId!==reviewedApplication.bindingId) throw new StateUpdateScheduleReviewError();
    const nextPayload={...payload,...metadata,...stateUpdateScheduleRequest(metadata),localDelivery:"never-dispatched"} as OfflineStateUpdatePayload & {lastErrorDetails?:unknown;lastErrorHttpStatus?:number};
    delete nextPayload.lastErrorDetails;delete nextPayload.lastErrorHttpStatus;
    const clientRequestId=resolveStateUpdateClientRequestId({existingClientRequestId:undefined,existingPayload:null,nextPayload});
    const values={...JSON.parse(row.values_json),...metadata,clientRequestId};
    await tx.runAsync("UPDATE entity_records SET values_json=?,sync_status='pending_create',sync_error_code=NULL,sync_error_message=NULL WHERE local_id=?",JSON.stringify(values),input.localRecordId);
    await tx.runAsync("UPDATE pending_operations SET payload_json=?,client_request_id=?,attempts=0,last_error_code=NULL,last_error_message=NULL,updated_at=? WHERE id=?",JSON.stringify({...nextPayload,clientRequestId}),clientRequestId,new Date().toISOString(),operation.id);
  },"transaction:state-update-schedule-review");
  notifyLocalDatabaseCacheChangeListeners({ kind: "records", ownerKey: input.ownerKey, contractId: input.contractId });
}

async function getStateUpdateScheduleReviewCandidate(input:StateUpdateScope & {subjectRecordId:string}):Promise<import("./opco-api").StateUpdateItem|null> {
  if(input.uniqueness!=="subject-date-fields")return null;
  const record=await findStateUpdateRecordForSubject(input);
  if(!record || record.syncStatus!=="failed" || record.syncErrorCode!=="SCHEDULE_REVISION_CHANGED" || record.serverId || record.values.expectedUpdatedAt) return null;
  return stateUpdateRecordToItem(normalizeStateUpdateRecord(record));
}


function attendanceCatalogKey(scope:AttendanceCatalogScope){return "attendance-catalog-v1:"+JSON.stringify([scope.ownerKey,scope.contractId,scope.appViewId,scope.entityTypeId]);}
// The row collection is shared by owner/contract/entity. View proofs remain separate.
function attendanceCatalogDataKey(scope:AttendanceCatalogScope){return "attendance-catalog-data-v2:"+JSON.stringify([scope.ownerKey,scope.contractId,scope.entityTypeId]);}
async function readAttendanceCatalogState(tx:SQLite.SQLiteDatabase,scope:AttendanceCatalogScope,requireView:boolean):Promise<AttendanceCatalogState|null>{
  const canonical=await tx.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",attendanceCatalogDataKey(scope));
  const metadata=await tx.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",attendanceCatalogKey(scope));
  if(requireView&&!metadata)return null;
  if(!canonical&&!metadata)return null;
  const data=JSON.parse((canonical??metadata)!.value) as AttendanceCatalogState;
  const view=metadata?JSON.parse(metadata.value) as AttendanceCatalogState:null;
  if(requireView&&canonical&&(view?.revision!==data.revision||view.contentHash!==data.contentHash||view.total!==data.total))return null;
  const rows=await tx.getAllAsync<{server_id:string;display_name:string;values_json:string;remote_updated_at:string;sync_status:string}>("SELECT server_id,display_name,values_json,remote_updated_at,sync_status FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? ORDER BY server_id",scope.ownerKey,scope.contractId,scope.entityTypeId);
  if(rows.some(row=>row.sync_status!=="synced")||rows.length!==data.total||await revisionHash(rows)!==data.contentHash)return null;
  if(!requireView){const {preparationHash:_,...base}=data;return base;}
  const state=view!;
  if(state.preparationHash){
    const source=await tx.getFirstAsync<{definition_json:string}>("SELECT definition_json FROM entity_definitions WHERE entity_type_id=? AND contract_id=?",scope.entityTypeId,scope.contractId);
    const definition=await tx.getFirstAsync<{definition_json:string;status:string}>("SELECT definition_json,status FROM app_view_definitions WHERE owner_key=? AND contract_id=? AND app_view_id=?",scope.ownerKey,scope.contractId,scope.appViewId);
    const hash=source&&definition?.status==="ready"?await revisionHash({sourceDefinition:JSON.parse(source.definition_json),viewDefinition:JSON.parse(definition.definition_json)}):undefined;
    return hash===state.preparationHash?state:{...state,preparationHash:undefined};
  }
  return state;
}
async function getAttendanceCatalogState(scope:AttendanceCatalogScope):Promise<AttendanceCatalogState|null>{
  const db=await getDatabase();let result:AttendanceCatalogState|null=null;
  await db.withTransactionAsync(async tx=>{result=await readAttendanceCatalogState(tx,scope,true);},"transaction:attendance-catalog-read");return result;
}
async function getAttendanceCatalogDataState(scope:AttendanceCatalogScope):Promise<AttendanceCatalogState|null>{
  const db=await getDatabase();let result:AttendanceCatalogState|null=null;
  await db.withTransactionAsync(async tx=>{result=await readAttendanceCatalogState(tx,scope,false);},"transaction:attendance-catalog-base-read");return result;
}
// A checkpoint binds a full repair to the metadata observed before HTTP; it is
// not a completeness proof and is never sent as a valid remote delta base.
async function getAttendanceCatalogLocalRevision(scope:AttendanceCatalogScope):Promise<string|null>{
  const db=await getDatabase();let revision:string|null=null;
  await db.withTransactionAsync(async tx=>{
    const canonical=await tx.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",attendanceCatalogDataKey(scope));
    const row=canonical??await tx.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",attendanceCatalogKey(scope));
    if(row){const state=JSON.parse(row.value);if(typeof state.revision==="string")revision=state.revision;}
  },"transaction:attendance-catalog-checkpoint-read");return revision;
}
async function applyAttendanceCatalog(update:AttendanceCatalogUpdate):Promise<AttendanceCatalogState>{
  const db=await getDatabase(),{scope}=update;
  let result:AttendanceCatalogState|undefined;
  await db.withTransactionAsync(async tx=>{
    update.assertCurrent();
    const canonical=await tx.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",attendanceCatalogDataKey(scope));
    // Legacy metadata can seed a canonical base, but cannot bypass an existing one.
    const previous=canonical??await tx.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",attendanceCatalogKey(scope));
    const prior=previous?JSON.parse(previous.value) as AttendanceCatalogState:null;
    const pending=await tx.getFirstAsync<{total:number}>("SELECT COUNT(*) AS total FROM pending_operations WHERE owner_key=? AND contract_id=? AND entity_type_id=?",scope.ownerKey,scope.contractId,scope.entityTypeId);
    if(pending?.total)throw Error("CATALOG_LOCAL_INTENT_OR_RECEIPT");
    const existing=await tx.getAllAsync<{local_id:string;server_id:string;values_json:string;sync_status:string}>("SELECT local_id,server_id,values_json,sync_status FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=?",scope.ownerKey,scope.contractId,scope.entityTypeId);
    if(existing.some(row=>row.sync_status!=="synced" || JSON.parse(row.values_json).__opcoStateUpdateRemote))throw Error("CATALOG_LOCAL_INTENT_OR_RECEIPT");
    const before=await tx.getAllAsync<{server_id:string;display_name:string;values_json:string;remote_updated_at:string;sync_status:string}>("SELECT server_id,display_name,values_json,remote_updated_at,sync_status FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? ORDER BY server_id",scope.ownerKey,scope.contractId,scope.entityTypeId);
    const baseValid=!!prior&&before.length===prior.total&&await revisionHash(before)===prior.contentHash;
    const alreadyApplied=baseValid&&prior!.revision===update.revision;
    if(alreadyApplied){
      // Matching revision alone is insufficient: validate the received projection too.
      if(update.mode==="full"&&update.records.length!==before.length)throw Error("CATALOG_CONTENT_MISMATCH");
      for(const record of update.records){
        const row=before.find(item=>item.server_id===record.id);
        if(!row||row.display_name!==record.displayName||row.remote_updated_at!==record.updatedAt||await revisionHash(JSON.parse(row.values_json))!==await revisionHash(record.values))throw Error("CATALOG_CONTENT_MISMATCH");
      }
      if(update.tombstones.some(id=>before.some(row=>row.server_id===id)))throw Error("CATALOG_CONTENT_MISMATCH");
    }else{
      // Even full responses cannot roll back a newer canonical commit.
      const expected=update.expectedLocalRevision===undefined?update.baseRevision:update.expectedLocalRevision;
      if(prior?prior.revision!==expected:expected!==null)throw Error("CATALOG_BASE_CHANGED");
      if(update.mode!=="full"&&(!baseValid||prior!.revision!==update.baseRevision))throw Error("CATALOG_BASE_CHANGED");
    }
    const keep=new Set(update.records.map(row=>row.id));
    for(const row of alreadyApplied?[]:existing){
      if(update.mode==="full" ? !keep.has(row.server_id) : update.tombstones.includes(row.server_id))await tx.runAsync("DELETE FROM entity_records WHERE local_id=? AND owner_key=? AND contract_id=? AND entity_type_id=? AND sync_status='synced'",row.local_id,scope.ownerKey,scope.contractId,scope.entityTypeId);
    }
    const at=new Date().toISOString();
    for(const record of alreadyApplied?[]:update.records){
      const localId=existing.find(row=>row.server_id===record.id)?.local_id??createRemoteRecordLocalId({...scope,serverId:record.id});
      await tx.runAsync("INSERT INTO entity_records(local_id,server_id,owner_key,contract_id,entity_type_id,display_name,values_json,remote_updated_at,cached_at,sync_status) VALUES(?,?,?,?,?,?,?,?,?,'synced') ON CONFLICT(local_id) DO UPDATE SET display_name=excluded.display_name,values_json=excluded.values_json,remote_updated_at=excluded.remote_updated_at,cached_at=excluded.cached_at",localId,record.id,scope.ownerKey,scope.contractId,scope.entityTypeId,record.displayName,JSON.stringify(record.values),record.updatedAt,at);
    }
    update.assertCurrent();
    const rows=await tx.getAllAsync<{server_id:string;display_name:string;values_json:string;remote_updated_at:string;sync_status:string}>("SELECT server_id,display_name,values_json,remote_updated_at,sync_status FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? ORDER BY server_id",scope.ownerKey,scope.contractId,scope.entityTypeId);
    let preparationHash:string|undefined;
    if(update.preparation){
      const {sourceDefinition}=update.preparation,viewDefinition=normalizePreparedAppViewDefinition(update.preparation.viewDefinition);
      if(sourceDefinition.id!==scope.entityTypeId || viewDefinition.kind!=="state-update" || viewDefinition.sourceEntityTypeId!==scope.entityTypeId || viewDefinition.appView.id!==scope.appViewId || viewDefinition.appView.type!=="WORKFLOW" || viewDefinition.appView.config.workflowKey!=="attendance")throw Error("CATALOG_PREPARATION_SCOPE_MISMATCH");
      await tx.runAsync("INSERT INTO entity_definitions(entity_type_id,contract_id,definition_json,synced_at) VALUES(?,?,?,?) ON CONFLICT(entity_type_id,contract_id) DO UPDATE SET definition_json=excluded.definition_json,synced_at=excluded.synced_at",scope.entityTypeId,scope.contractId,JSON.stringify(sourceDefinition),at);
      await tx.runAsync("INSERT INTO app_view_definitions(owner_key,contract_id,app_view_id,app_view_type,workflow_key,definition_json,last_prepared_at,status) VALUES(?,?,?,'WORKFLOW','attendance',?,?,'ready') ON CONFLICT(owner_key,contract_id,app_view_id) DO UPDATE SET app_view_type=excluded.app_view_type,workflow_key=excluded.workflow_key,definition_json=excluded.definition_json,last_prepared_at=excluded.last_prepared_at,status=excluded.status",scope.ownerKey,scope.contractId,scope.appViewId,JSON.stringify(viewDefinition),at);
      preparationHash=await revisionHash({sourceDefinition,viewDefinition});
    }
    await ensureSyncTelemetryRow(tx,scope.ownerKey,scope.contractId,scope.entityTypeId,at);
    await tx.runAsync("UPDATE sync_telemetry SET last_full_refresh_completed_at=?,last_reconcile_completed_at=?,last_successful_sync_at=?,sync_phase='idle',last_sync_error_at=NULL,last_sync_error_code=NULL,last_sync_error_phase=NULL,updated_at=? WHERE owner_key=? AND contract_id=? AND entity_type_id=?",at,at,at,at,scope.ownerKey,scope.contractId,scope.entityTypeId);
    const state={revision:update.revision,total:rows.length,validatedAt:at,contentHash:await revisionHash(rows),...(preparationHash?{preparationHash}: {})};
    update.assertCurrent();
    const {preparationHash:_,...dataState}=state;
    await tx.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",attendanceCatalogDataKey(scope),JSON.stringify(dataState));
    await tx.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",attendanceCatalogKey(scope),JSON.stringify(state));
    update.assertCurrent();
    result=state;
  },"transaction:attendance-catalog-apply");
  if(!result)throw Error("CATALOG_COMMIT_UNAVAILABLE");
  notifyLocalDatabaseCacheChangeListeners({kind:"coverage",ownerKey:scope.ownerKey,contractId:scope.contractId});
  return result;
}

/** A durable decision in the same outbox. Original identity and payload values never change. */
async function queueIndependentResolution(input:DiscardStateUpdateConflictInput & {action:IndependentResolutionCommand["action"]}){
 const db=await getDatabase();await db.withTransactionAsync(async tx=>{
  const {existing,operation}=await readSelectedStateUpdateConflict(tx,input);const payload=operation.payload as OfflineStateUpdatePayload;
  const remote=existing.conflictRemoteValues as OfflineStateUpdateValues|undefined,proof=remote?.independentConflict;
  if(!payload.independentOperation||payload.independentOperation.kind!=="CREATE"||proof?.version!==1||proof.clientRequestId!==operation.clientRequestId||proof.outcome!=="CONFLICT"||proof.policyKey!==payload.independentOperation.policyKey||!remote?.remoteRecordId||!existing.conflictRemoteUpdatedAt)throw new Error("No se pudo acreditar esta intención independiente. Se conserva para revisión.");
  const decision:IndependentResolutionCommand={version:1,clientRequestId:operation.clientRequestId,action:input.action,expectedRecordId:remote.remoteRecordId,expectedUpdatedAt:existing.conflictRemoteUpdatedAt,policyKey:proof.policyKey};
  if(payload.independentResolution&&JSON.stringify(payload.independentResolution)!==JSON.stringify(decision))await tx.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING","state_update_resolution_attempt:"+JSON.stringify([input.ownerKey,input.contractId,input.appViewId,operation.clientRequestId,payload.independentResolution.expectedUpdatedAt,payload.independentResolution.action]),JSON.stringify({decision:payload.independentResolution,replacedAfterExplicitReviewAt:new Date().toISOString()}));
  const next={...payload,independentResolution:decision},values={...existing.values,independentResolution:decision};
  await tx.runAsync("UPDATE pending_operations SET payload_json=?,updated_at=?,last_error_code=NULL,last_error_message=NULL WHERE id=? AND client_request_id=?",JSON.stringify(next),new Date().toISOString(),operation.id,operation.clientRequestId);
  await tx.runAsync("UPDATE entity_records SET values_json=?,sync_status='pending_create',sync_error_code=NULL,sync_error_message=NULL WHERE local_id=?",JSON.stringify(values),existing.localId);
 },"transaction:independent-resolution-save");notifyLocalDatabaseCacheChangeListeners({kind:"sync",ownerKey:input.ownerKey,contractId:input.contractId});
}
async function completeIndependentResolution(operation:PendingOperation,receipt:IndependentResolutionReceipt){
 const db=await getDatabase();await db.withTransactionAsync(async tx=>{
  await completeIndependentResolutionInTransaction(tx,operation,receipt,false);
 },"transaction:independent-resolution-complete");
 notifyLocalDatabaseCacheChangeListeners({kind:"sync",ownerKey:operation.ownerKey,contractId:operation.contractId});
}
async function completeIndependentResolutionInTransaction(tx:SQLite.SQLiteDatabase,operation:PendingOperation,receipt:IndependentResolutionReceipt,centrallyRecovered:boolean){
 if(!await isCurrentStateUpdateOperation(tx,operation))return;
 const payload=operation.payload as OfflineStateUpdatePayload,proposal=payload.independentResolution;
 if(!payload.independentOperation||receipt.version!==1||receipt.intentRequestId!==operation.clientRequestId||
    (!centrallyRecovered&&(!proposal||receipt.action!==proposal.action||receipt.originalRecordId!==proposal.expectedRecordId))||
    receipt.appView.id!==payload.appViewId||receipt.result.subjectRecordId!==payload.subjectRecordId||
    !receipt.resolverUserId||!Number.isFinite(Date.parse(receipt.resolvedAt)))throw new Error("La resolución no corresponde a tu intención. El pendiente se conserva.");
 const archiveKey="state_update_independent_resolution:"+JSON.stringify([operation.ownerKey,operation.contractId,payload.appViewId,operation.localRecordId,operation.clientRequestId]);
 await tx.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",archiveKey,JSON.stringify({version:1,original:payload,receipt}));
 if(centrallyRecovered&&proposal&&proposal.action!==receipt.action){
  const message="Esta intención ya fue resuelta en otra sesión. Tu decisión distinta sigue conservada y no se aplicó.";
  await tx.runAsync("UPDATE pending_operations SET last_error_code='CONFLICT',last_error_message=? WHERE id=? AND client_request_id=?",message,operation.id,operation.clientRequestId);
  await tx.runAsync("UPDATE entity_records SET sync_status='conflict',sync_error_code='CONFLICT',sync_error_message=?,conflict_remote_values_json=json_set(COALESCE(conflict_remote_values_json,'{}'),'$.independentResolutionDisagreement',json(?)) WHERE local_id=?",message,JSON.stringify(receipt),operation.localRecordId);
  return;
 }
 if(receipt.action==="DISCARD"){
  if(receipt.result.result!=="DISCARDED")throw new Error("No se acreditó el descarte.");
  await tx.runAsync("DELETE FROM pending_operations WHERE id=? AND client_request_id=?",operation.id,operation.clientRequestId);
  await tx.runAsync("DELETE FROM entity_records WHERE local_id=? AND owner_key=? AND contract_id=?",operation.localRecordId,operation.ownerKey,operation.contractId);
 }else{
  if(receipt.action!=="CONFIRM_ADDITIONAL"||receipt.result.result!=="CREATED")throw new Error("No se acreditó la operación adicional.");
  await completeStateUpdateOperationInTransaction(tx,operation,receipt.result);
 }
}

/** Rehydrate owned, centrally sealed conflicts into the existing outbox, never replay a new CREATE. */
async function restoreIndependentOperations(input: {ownerKey:string;contractId:string;appViewId:string;targetEntityTypeId:string;items:IndependentIntentRead[];assertCurrent?:()=>void}) {
 if(!input.items.length){input.assertCurrent?.();return;}
 const db=await getDatabase();let changed=false;
 await db.withTransactionAsync(async tx=>{
  input.assertCurrent?.();
  const localKeys=new Set((await tx.getAllAsync<{client_request_id:string}>("SELECT client_request_id FROM pending_operations WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND operation IN (?,?)",input.ownerKey,input.contractId,input.targetEntityTypeId,STATE_UPDATE_OPERATION,INDEPENDENT_STATE_UPDATE_OPERATION)).map(row=>row.client_request_id));
  for(const item of input.items){
   const original=item.intent?.original,proof=item.result?.operationReceipt;
   if(item.result?.result==="ERROR")continue;
   if(item.intent?.version!==1||!original||item.intent.clientRequestId!==item.clientRequestId||proof?.version!==1||proof.clientRequestId!==item.clientRequestId||proof.policyKey!==item.intent.policyKey||proof.semantics!=="FACT"||proof.outcome!==(item.result.result==="CONFLICT"?"CONFLICT":"ACCEPTED"))throw Error("OPERATION_LEDGER_UNVERIFIED");
   const unresolvedCandidate=item.result.result==="CONFLICT"&&item.result.conflictReason==="INDEPENDENT_OPERATION"&&proof.kind==="CREATE";
   if(!unresolvedCandidate&&!localKeys.has(item.clientRequestId))continue;
   const existing=await tx.getFirstAsync<PendingOperationRow>("SELECT * FROM pending_operations WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND client_request_id=?",input.ownerKey,input.contractId,input.targetEntityTypeId,item.clientRequestId);
   if(existing){
    let operation=mapPendingOperationRow(existing);let payload=operation.payload as OfflineStateUpdatePayload;
    if(payload.appViewId!==input.appViewId||item.result.subjectRecordId!==payload.subjectRecordId||!independentOriginalMatchesPayload(original,payload))continue;
    if(!payload.independentOperation){
      if(!independentOriginalMatchesPayload(original,payload))continue;
      if(item.result.result==="CREATED"||item.result.result==="UPDATED"||item.result.result==="UNCHANGED"){
        if(proof.kind==="CREATE"&&item.result.result!=="CREATED"||proof.kind==="UPDATE"&&!payload.expectedUpdatedAt)continue;
        await completeStateUpdateOperationInTransaction(tx,operation,item.result);changed=true;continue;
      }
      if(item.result.result!=="CONFLICT"||item.result.conflictReason!=="INDEPENDENT_OPERATION"||proof.kind!=="CREATE")continue;
      // Keep the frozen legacy body as evidence; metadata promotion never resends it as a new CREATE.
      await tx.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING","state_update_independent_legacy:"+JSON.stringify([input.ownerKey,input.contractId,input.appViewId,item.clientRequestId]),JSON.stringify({original:payload,received:item.intent}));
      const marker={version:1 as const,kind:"CREATE" as const,policyKey:proof.policyKey};payload={...payload,independentOperation:marker};operation={...operation,operation:INDEPENDENT_STATE_UPDATE_OPERATION,payload};
      const remote={appViewId:input.appViewId,subjectRecordId:payload.subjectRecordId,subjectDisplayName:payload.subjectDisplayName,date:payload.date,remoteRecordId:item.result.existing.recordId,stateValues:item.result.existing.stateValues,extraValues:item.result.existing.extraValues,extraValuesFormat:item.result.existing.extraValuesFormat,independentConflict:proof};
      changed=true;
      await tx.runAsync("UPDATE pending_operations SET operation=?,payload_json=?,last_error_code='CONFLICT' WHERE id=? AND client_request_id=?",INDEPENDENT_STATE_UPDATE_OPERATION,JSON.stringify(payload),operation.id,operation.clientRequestId);
      await tx.runAsync("UPDATE entity_records SET values_json=json_set(values_json,'$.independentOperation',json(?)),sync_status='conflict',conflict_remote_values_json=?,conflict_remote_updated_at=? WHERE local_id=?",JSON.stringify(marker),JSON.stringify(remote),item.result.existing.updatedAt,operation.localRecordId);
    }
    if(payload.independentOperation?.policyKey!==proof.policyKey)continue;
    if(item.resolution){await completeIndependentResolutionInTransaction(tx,operation,item.resolution,true);changed=true;}
    else if(!payload.independentResolution && (item.result.result==="CREATED"||item.result.result==="UPDATED"||item.result.result==="UNCHANGED")){await completeStateUpdateOperationInTransaction(tx,operation,item.result);changed=true;}
    else if(payload.independentResolution&&item.result.result==="CONFLICT"){
      const restored=await tx.runAsync("UPDATE entity_records SET sync_status='conflict' WHERE local_id=? AND owner_key=? AND contract_id=? AND sync_status='failed' AND json_extract(conflict_remote_values_json,'$.independentConflict.clientRequestId')=?",operation.localRecordId,input.ownerKey,input.contractId,operation.clientRequestId);
      if(restored.changes){changed=true;await tx.runAsync("UPDATE pending_operations SET last_error_code='CONFLICT' WHERE id=? AND client_request_id=?",operation.id,operation.clientRequestId);}
    }
    // An unresolved server read cannot replace a newer local decision or frozen body.
    continue;
   }
   if(!unresolvedCandidate)continue;
   const resolvedLocally=await tx.getFirstAsync<{key:string}>("SELECT key FROM app_metadata WHERE key LIKE 'state_update_independent_resolution:%' AND json_extract(value,'$.receipt.intentRequestId')=? AND json_extract(value,'$.receipt.appView.id')=? AND substr(key,1,?)=? LIMIT 1",item.clientRequestId,input.appViewId,("state_update_independent_resolution:"+JSON.stringify([input.ownerKey,input.contractId]).slice(0,-1)+",").length,"state_update_independent_resolution:"+JSON.stringify([input.ownerKey,input.contractId]).slice(0,-1)+",");
   if(resolvedLocally)continue;
   if(item.result.result!=="CONFLICT"||item.result.conflictReason!=="INDEPENDENT_OPERATION"||proof.kind!=="CREATE")continue;
   if(typeof original.subjectRecordId!=="string"||!original.states||typeof original.states!=="object"||Array.isArray(original.states))throw Error("OPERATION_LEDGER_UNVERIFIED");
   const localRecordId="state_update_recovered_"+JSON.stringify([input.ownerKey,input.contractId,input.appViewId,item.clientRequestId]);
   const archiveKey="state_update_independent_resolution:"+JSON.stringify([input.ownerKey,input.contractId,input.appViewId,localRecordId,item.clientRequestId]);
   if(item.resolution){
    if(item.resolution.intentRequestId!==item.clientRequestId||item.resolution.appView.id!==input.appViewId)throw Error("OPERATION_LEDGER_UNVERIFIED");
    const archived=await tx.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING",archiveKey,JSON.stringify({version:1,original,receipt:item.resolution}));changed ||= archived.changes>0;
    continue;
   }
   const already=await tx.getFirstAsync<{local_id:string}>("SELECT local_id FROM entity_records WHERE local_id=?",localRecordId);
   if(already)continue;
   const definition=await stateUpdateV10Scope(tx,input);
   const independentOperation={version:1 as const,kind:"CREATE" as const,policyKey:item.intent.policyKey};
   const stateValues=Object.entries(original.states as Record<string,unknown>).map(([fieldId,value])=>({fieldId,optionId:typeof value==="string"?value:undefined,...(typeof value!=="string"?{value:value as EntityRecordValue}:{})}));
   const subject=await tx.getFirstAsync<{display_name:string}>("SELECT display_name FROM entity_records WHERE owner_key=? AND contract_id=? AND server_id=?",input.ownerKey,input.contractId,original.subjectRecordId);
   const payload={...original,independentOperation,appViewId:input.appViewId,clientRequestId:item.clientRequestId,date:original.dateValue,subjectDisplayName:subject?.display_name??"Operación conservada",stateValues,
    snapshotConfiguration:definition.configuration,historyMode:definition.historyMode??"update-current",uniqueness:definition.uniqueness??"subject-date"} as OfflineStateUpdatePayload;
   const values={...payload,__opcoStateUpdateIntent:1,extraValuesFormat:"field-value"} as OfflineStateUpdateValues;
   const remote={appViewId:input.appViewId,subjectRecordId:original.subjectRecordId,subjectDisplayName:payload.subjectDisplayName,date:payload.date,remoteRecordId:item.result.existing.recordId,
    stateValues:item.result.existing.stateValues,extraValues:item.result.existing.extraValues,extraValuesFormat:item.result.existing.extraValuesFormat,independentConflict:proof};
   changed=true;
   await tx.runAsync("INSERT INTO entity_records(local_id,owner_key,contract_id,entity_type_id,display_name,values_json,cached_at,sync_status,conflict_remote_values_json,conflict_remote_display_name,conflict_remote_updated_at) VALUES(?,?,?,?,?,?,?,'conflict',?,?,?)",localRecordId,input.ownerKey,input.contractId,input.targetEntityTypeId,payload.subjectDisplayName,JSON.stringify(values),item.intent.receivedAt,JSON.stringify(remote),payload.subjectDisplayName,item.result.existing.updatedAt);
   await tx.runAsync("INSERT INTO pending_operations(id,client_request_id,operation,owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at,attempts,last_error_code) VALUES(?,?,?,?,?,?,?,?,?,?,1,'CONFLICT')",`state_update_${localRecordId}`,item.clientRequestId,INDEPENDENT_STATE_UPDATE_OPERATION,input.ownerKey,input.contractId,input.targetEntityTypeId,localRecordId,JSON.stringify(payload),item.intent.receivedAt,item.intent.receivedAt);
  }
  input.assertCurrent?.();
 },"transaction:independent-intentions-recover");
 if(changed)notifyLocalDatabaseCacheChangeListeners({kind:"sync",ownerKey:input.ownerKey,contractId:input.contractId});
}

async function hasIndependentPolicyFence(input:{ownerKey:string;contractId:string;appViewId:string;targetEntityTypeId:string}){
 const db=await getDatabase();const row=await db.getFirstAsync<{value:string}>("SELECT value FROM app_metadata WHERE key=?",independentPolicyFenceKey(input.ownerKey,input.contractId,input.appViewId));
 if(!row)return false;const view=JSON.parse(row.value) as AppView;
 return view.id===input.appViewId&&view.type==="WORKFLOW"&&view.config.targetEntityTypeId===input.targetEntityTypeId&&isOperationalFact(view.config);
}
