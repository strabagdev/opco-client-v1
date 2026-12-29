import { revisionCanonical } from "./revision-receipts";
import { isAnalysisExperience } from "./consultation-purpose";
import {
  AppView,
  AppViewType,
  EntityField,
  StateUpdateField,
  StateUpdateHistoryMode,
  StateUpdateUniqueness,
  normalizeStateUpdateUniqueness,
  OpcoApiError,
} from "./opco-api";
import { AttendanceDaySnapshotHydration, StateUpdateSnapshotCoverage, isStateUpdateCompatibleWorkflow } from "./state-update-offline";
import { SyncTelemetry } from "./sync-telemetry";
import type { AttendanceMonthStatus } from "./attendance-snapshot-cache";
import { SearchComparisonError, verifyWorkflowSearchComparison } from "./search-comparison";

export type AppViewDefinitionStatus = "ready" | "partial" | "error";

export type OfflineAvailability =
  | "ready"
  | "data-partial"
  | "data-not-cached"
  | "definition-missing"
  | "online-only"
  | "query-scoped"
  | "dependencies-partial"
  | "dependencies-empty"
  | "dependencies-missing"
  | "dependencies-unavailable"
  | "unsupported";

/** Transient projection of existing checkpoints/receipt content; never a write/reuse permission. */
export type LocalCollectionCoverage = "unprepared" | "partial" | "complete";
export function recordsLocalCoverage(hasDefinition:boolean,fullRefreshAt:string|null|undefined,count:number):LocalCollectionCoverage {
 return hasDefinition&&fullRefreshAt?"complete":count>0?"partial":"unprepared";
}
export type CatalogLocalFact={fieldId:string;entityTypeId:string;targetEntityTypeId?:string;name:string;required:boolean;count:number;coverage:LocalCollectionCoverage|"empty"|"unavailable";reason?:string};
export function catalogLocalCoverage(complete:boolean,count:number):CatalogLocalFact["coverage"] {
 return complete?(count===0?"empty":"complete"):recordsLocalCoverage(false,null,count);
}
export function catalogCoverageMessage(fact:CatalogLocalFact){
 if(fact.coverage==="complete")return null;
 if(fact.coverage==="empty")return `${fact.name}: sin opciones en el catálogo preparado de este dispositivo.`;
 if(fact.coverage==="unavailable")return `${fact.name}: no se pudo comprobar la copia local del catálogo; la selección y los pendientes se conservan.`;
 return fact.coverage==="partial"?`${fact.name}: catálogo local parcial; sólo se muestran opciones guardadas.`:`${fact.name}: catálogo no preparado en este dispositivo. Conéctate para prepararlo.`;
}

export type CachedAppViewDefinition = {
  appViewId: string;
  appViewType: AppViewType;
  contractId: string;
  definition: PreparedAppViewDefinition;
  lastPreparedAt: string;
  ownerKey: string;
  status: AppViewDefinitionStatus;
  workflowKey: string | null;
};

export type PreparedAppViewDefinition =
  | {
      appView: AppView;
      kind: "records";
      entityDefinition: unknown;
    }
  | {
      appView: AppView;
      kind: "attendance";
      captureTime?: import("./capture-time").CaptureTimeCommand;
      operationalDayContract?: import("./operational-calendar").OperationalDayContract;
      workflowWriteContract?: import("./workflow-write-contract").WorkflowWriteContract | null;
      codeSearchField?: import("./opco-api").WorkflowCodeSearchField;
      subjectPresentation?:import("./subject-presentation").SubjectPresentationDefinition;
      searchComparison?: import("./search-comparison").WorkflowSearchComparison;
      sourceEntityTypeId?: string;
      targetEntityTypeId?: string;
      statuses: {
        isDefaultCheckIn: boolean;
        label: string;
        optionId: string;
      }[];
    }
  | {
      appView: AppView;
      dateFieldId?: string;
      extraFields: EntityField[];
      historyMode: StateUpdateHistoryMode;
      kind: "state-update";
      captureTime?: import("./capture-time").CaptureTimeCommand;
      operationalDayContract?: import("./operational-calendar").OperationalDayContract;
      workflowWriteContract?: import("./workflow-write-contract").WorkflowWriteContract | null;
      codeSearchField?: import("./opco-api").WorkflowCodeSearchField;
      subjectPresentation?:import("./subject-presentation").SubjectPresentationDefinition;
      searchComparison?: import("./search-comparison").WorkflowSearchComparison;
      schedulePolicy?: import("./state-update-schedule").StateUpdateSchedulePolicy;
      identityFields?: import("./opco-api").StateUpdateField[];
      identityDefinition?: { version: 1; definitionId: string };
      sourceEntityTypeId: string;
      sourceEntityTypeName?: string;
      stateFields: StateUpdateField[];
      subjectFieldId: string;
      targetEntityTypeId: string;
      targetEntityTypeName?: string;
      uniqueness: StateUpdateUniqueness;
    }
  | {
      appView: AppView;
      kind: "unsupported";
    }
  | {
      appView: AppView;
      errorCode?: string;
      kind: "error";
    };

export function normalizePreparedAppViewDefinition(definition: PreparedAppViewDefinition): PreparedAppViewDefinition {
  if ((definition.kind === "state-update" || definition.kind === "attendance") && definition.searchComparison) {
    // A prepared definition describes the comparison policy, not the last query.
    // Keep verified fields/fingerprint; query provenance stays in its response.
    try {
      definition = { ...definition, searchComparison: {
        ...verifyWorkflowSearchComparison(definition.searchComparison, definition.sourceEntityTypeId),
        applied: { mode: "definition" },
      } };
    } catch (error) {
      if (!(error instanceof SearchComparisonError)) throw error;
      // Preserve corrupt/legacy metadata for the existing fail-closed readers and
      // diagnostics. Never canonicalize an invalid contract into a valid proof.
    }
  }
  if (definition.kind !== "state-update") return definition;
  try {
    return { ...definition, uniqueness: normalizeStateUpdateUniqueness(definition.uniqueness) };
  } catch (error) {
    if (!(error instanceof OpcoApiError) || error.code !== "INVALID_STATE_UPDATE_UNIQUENESS") throw error;
    return { appView: definition.appView, kind: "error", errorCode: error.code };
  }
}

export type AppViewDefinitionCache = {
  getAppViewDefinition(ownerKey: string, contractId: string, appViewId: string): Promise<CachedAppViewDefinition | null>;
  listAppViewDefinitions(ownerKey: string, contractId: string): Promise<CachedAppViewDefinition[]>;
  reconcileAppViewDefinitions(ownerKey: string, contractId: string, assignedAppViewIds: string[]): Promise<void>;
  upsertAppViewDefinition(input: UpsertAppViewDefinitionInput): Promise<void>;
};

export type UpsertAppViewDefinitionInput = {
  appViewId: string;
  appViewType: AppViewType;
  contractId: string;
  definition: PreparedAppViewDefinition;
  lastPreparedAt: string;
  ownerKey: string;
  status: AppViewDefinitionStatus;
  workflowKey?: string | null;
};

export type AppViewOfflineReadinessReason =
  | "definition-ready-data-ready"
  | "definition-missing"
  | "data-never-hydrated"
  | "unsupported"
  | "online-only"
  | "query-scoped";

export type AppViewOfflineReadiness = {
  attendanceMonthStatus?: AttendanceMonthStatus;
  attendanceTodayReady?: boolean;
  catalogs?: CatalogLocalFact[];
  dataReady: boolean;
  definitionReady: boolean;
  offlineReady: boolean;
  reason: AppViewOfflineReadinessReason;
  sourceReady?: boolean;
  stateUpdateCoverageStatus?: StateUpdateSnapshotCoverage["status"];
};

export function getWorkflowKey(appView: AppView) {
  return appView.type === "WORKFLOW" ? String(appView.config.workflowKey ?? "") || null : null;
}

export function deriveOfflineAvailability({
  appView,
  definition,
  recordsTelemetry,
  sourceTelemetry,
  attendanceDayHydration,
  attendanceMonthStatus,
  stateUpdateCoverage,
  catalogs, recordsCount, catalogReadFailed,
}: {
  appView: AppView;
  definition: CachedAppViewDefinition | null;
  catalogs?: CatalogLocalFact[]; recordsCount?:number; catalogReadFailed?:boolean;
  attendanceDayHydration?: Pick<AttendanceDaySnapshotHydration, "lastSuccessfulRefreshAt"> | null;
  attendanceMonthStatus?: AttendanceMonthStatus;
  stateUpdateCoverage?: Pick<StateUpdateSnapshotCoverage, "status"> | null;
  recordsTelemetry?: Pick<SyncTelemetry, "lastFullRefreshCompletedAt"> | null;
  sourceTelemetry?: Pick<SyncTelemetry, "lastFullRefreshCompletedAt"> | null;
}): OfflineAvailability {
  const readiness = getAppViewOfflineReadiness({
    appView,
    definition,
    recordsTelemetry,
    sourceTelemetry,
    attendanceDayHydration,
    attendanceMonthStatus,
    stateUpdateCoverage,
  catalogs, recordsCount, catalogReadFailed,
  });

  if (readiness.reason === "unsupported") {
    return "unsupported";
  }

  if (readiness.reason === "query-scoped") return "query-scoped";
  if (readiness.reason === "online-only") {
    return "online-only";
  }

  if(readiness.definitionReady){
    if(catalogReadFailed)return "dependencies-unavailable";
    const required=catalogs?.filter(f=>f.required)??[];
    if(required.some(f=>f.coverage==="unavailable"))return "dependencies-unavailable";
    if(required.some(f=>f.coverage==="empty"))return "dependencies-empty";
    if(required.some(f=>f.coverage==="unprepared"))return "dependencies-missing";
    if(required.some(f=>f.coverage==="partial"))return "dependencies-partial";
  }

  if (readiness.attendanceMonthStatus === "partial") {
    return "data-partial";
  }

  if (readiness.stateUpdateCoverageStatus === "partial") {
    return "data-partial";
  }

  if (readiness.offlineReady) {
    return "ready";
  }

  if(appView.type==="RECORDS"&&(recordsCount??0)>0&&readiness.definitionReady)return "data-partial";

  if (readiness.definitionReady) {
    return "data-not-cached";
  }

  return "definition-missing";
}

export function getAppViewOfflineReadiness({
  appView,
  definition,
  recordsTelemetry,
  sourceTelemetry,
  attendanceDayHydration,
  attendanceMonthStatus,
  stateUpdateCoverage,
  catalogs, recordsCount, catalogReadFailed,
}: {
  appView: AppView;
  definition: CachedAppViewDefinition | null;
  catalogs?: CatalogLocalFact[]; recordsCount?:number; catalogReadFailed?:boolean;
  attendanceDayHydration?: Pick<AttendanceDaySnapshotHydration, "lastSuccessfulRefreshAt"> | null;
  attendanceMonthStatus?: AttendanceMonthStatus;
  stateUpdateCoverage?: Pick<StateUpdateSnapshotCoverage, "status"> | null;
  recordsTelemetry?: Pick<SyncTelemetry, "lastFullRefreshCompletedAt"> | null;
  sourceTelemetry?: Pick<SyncTelemetry, "lastFullRefreshCompletedAt"> | null;
}): AppViewOfflineReadiness {
  if (isAnalysisExperience(appView)) return { definitionReady: Boolean(definition), dataReady: false, offlineReady: false, reason: "online-only" };
  const finish=(input:Parameters<typeof readiness>[0])=>({...readiness(input),catalogs,
    offlineReady:!catalogReadFailed&&readiness(input).offlineReady&&!(catalogs??[]).some(f=>f.required&&f.coverage!=="complete")});
  if (appView.type === "BOARD" || appView.type === "DASHBOARD") {
    return finish({
      dataReady: false,
      definitionReady: false,
      reason: "unsupported",
    });
  }

  if(appView.type==="PANEL"||appView.type==="REPORT")return finish({dataReady:false,definitionReady:Boolean(definition?.status==="ready"),reason:"query-scoped"});

  if (!definition || definition.status !== "ready") {
    return finish({
      dataReady: false,
      definitionReady: false,
      reason: "definition-missing",
    });
  }

  if (appView.type === "RECORDS") {
    const dataReady = recordsLocalCoverage(true,recordsTelemetry?.lastFullRefreshCompletedAt,recordsCount??0)==="complete";

    return finish({
      dataReady,
      definitionReady: true,
      reason: dataReady ? "definition-ready-data-ready" : "data-never-hydrated",
    });
  }

  if (appView.type === "WORKFLOW" && appView.config.workflowKey === "attendance") {
    const prepared = definition.definition;

    if (prepared.kind === "state-update") {
      const sourceReady = hasSuccessfulHydration(sourceTelemetry);
      const attendanceTodayReady = hasSuccessfulAttendanceDayHydration(attendanceDayHydration);
      const monthStatus = attendanceMonthStatus ?? (attendanceTodayReady ? "partial" : "none");
      const dataReady = sourceReady && monthStatus === "complete";

      return finish({
        attendanceMonthStatus: monthStatus,
        attendanceTodayReady,
        dataReady,
        definitionReady: true,
        reason: dataReady ? "definition-ready-data-ready" : "data-never-hydrated",
        sourceReady,
      });
    }

    if (prepared.kind === "attendance") {
      const sourceReady = prepared.sourceEntityTypeId ? hasSuccessfulHydration(sourceTelemetry) : false;
      const attendanceTodayReady = hasSuccessfulAttendanceDayHydration(attendanceDayHydration);
      const monthStatus = attendanceMonthStatus ?? (attendanceTodayReady ? "partial" : "none");
      const dataReady = sourceReady && monthStatus === "complete";

      return finish({
        attendanceMonthStatus: monthStatus,
        attendanceTodayReady,
        dataReady,
        definitionReady: true,
        reason: dataReady ? "definition-ready-data-ready" : "data-never-hydrated",
        sourceReady,
      });
    }
  }

  if (appView.type === "WORKFLOW" && isStateUpdateCompatibleWorkflow(appView.config.workflowKey)) {
    const prepared = definition.definition;

    if (prepared.kind === "state-update") {
      const sourceReady = hasSuccessfulHydration(sourceTelemetry);
      const dataReady = sourceReady && Boolean(stateUpdateCoverage);

      return finish({
        dataReady,
        definitionReady: true,
        reason: dataReady ? "definition-ready-data-ready" : "data-never-hydrated",
        sourceReady,
        stateUpdateCoverageStatus: stateUpdateCoverage?.status,
      });
    }
  }

  return finish({
    dataReady: false,
    definitionReady: false,
    reason: "online-only",
  });
}

export function hasSuccessfulHydration(telemetry?: Pick<SyncTelemetry, "lastFullRefreshCompletedAt"> | null) {
  return typeof telemetry?.lastFullRefreshCompletedAt === "string" && telemetry.lastFullRefreshCompletedAt.length > 0;
}

function hasSuccessfulAttendanceDayHydration(
  hydration?: Pick<AttendanceDaySnapshotHydration, "lastSuccessfulRefreshAt"> | null,
) {
  return typeof hydration?.lastSuccessfulRefreshAt === "string" && hydration.lastSuccessfulRefreshAt.length > 0;
}

function readiness({
  dataReady,
  definitionReady,
  reason,
  sourceReady,
  attendanceTodayReady,
  attendanceMonthStatus,
  stateUpdateCoverageStatus,
}: {
  attendanceMonthStatus?: AttendanceMonthStatus;
  attendanceTodayReady?: boolean;
  dataReady: boolean;
  definitionReady: boolean;
  reason: AppViewOfflineReadinessReason;
  sourceReady?: boolean;
  stateUpdateCoverageStatus?: StateUpdateSnapshotCoverage["status"];
}): AppViewOfflineReadiness {
  const result: AppViewOfflineReadiness = {
    dataReady,
    definitionReady,
    offlineReady: definitionReady && dataReady,
    reason,
  };

  if (attendanceTodayReady !== undefined) {
    result.attendanceTodayReady = attendanceTodayReady;
  }

  if (attendanceMonthStatus !== undefined) {
    result.attendanceMonthStatus = attendanceMonthStatus;
  }

  if (sourceReady !== undefined) {
    result.sourceReady = sourceReady;
  }


  if (stateUpdateCoverageStatus !== undefined) {
    result.stateUpdateCoverageStatus = stateUpdateCoverageStatus;
  }

  return result;
}

/** Shared coverage scope for Home, workflow and read-only diagnostics. */
export function buildStateUpdateCoverageScope(
  context: { appViewId: string; contractId: string; ownerKey: string; date?: string; identity?: import("./opco-api").CompositeStateIdentity },
  definition: Pick<Extract<PreparedAppViewDefinition, { kind: "state-update" }>,
    "dateFieldId" | "historyMode" | "uniqueness" | "targetEntityTypeId" | "schedulePolicy">,
) {
  return {
    ...context,
    date: definition.dateFieldId ? context.date : undefined,
    dateFieldId: definition.dateFieldId,
    historyMode: definition.historyMode,
    uniqueness: definition.uniqueness,
    targetEntityTypeId: definition.targetEntityTypeId,
    ...(definition.schedulePolicy ? {scheduleBindingId:definition.schedulePolicy.bindingId} : {}),
  };
}

/** Compatible prepared content, not evidence of current central freshness. */
export function hasCompatibleLocalWorkflow(input: { cached: CachedAppViewDefinition | null; ownerKey: string; contractId: string; appView: AppView }) {
 const {cached,ownerKey,contractId,appView}=input;
 return Boolean(cached && cached.status==="ready" && cached.ownerKey===ownerKey && cached.contractId===contractId &&
  cached.appViewId===appView.id && cached.definition.appView.id===appView.id &&
  (cached.definition.kind==="attendance" || cached.definition.kind==="state-update") &&
  revisionCanonical(cached.definition.appView.config)===revisionCanonical(appView.config));
}
