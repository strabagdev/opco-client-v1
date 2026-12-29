import { createHistoryQuery } from "../../../lib/history-query";
import { createLocalProjectionRefresh } from "../../../lib/local-projection-refresh";
import { stateUpdateReadFence } from "../../../lib/state-update-read-fence";
import { useIndependentIntentionRecovery } from "../../../lib/use-independent-intention-recovery";
import { IndependentConflictDisclosure, IndependentOperationConflict } from "../../../components/independent-operation-conflict";
import { operationPolicyKey, isOperationalFact, type IndependentResolutionCommand } from "../../../lib/operation-integrity";
import { useCaptureSearchFocus } from "./use-capture-search-focus";
import { revisionCanonical } from "../../../lib/revision-receipts";
import { attendanceCreationMatchesPending } from "../../../lib/attendance-command-origin";
import { awaitAttendanceDelivery } from "./attendance-delivery";
import { getLocalDatabaseProjectionVersion, subscribeLocalDatabaseCacheChanges } from "../../../lib/local-db";
import { completeAttendanceDay } from "../../../lib/attendance-day-pages";
import type { WorkflowSearchComparison } from "../../../lib/search-comparison";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { attendanceWorkspaceLayout } from "./attendance-workspace-layout";
import { AttendanceDaySection } from "./attendance-day-section";
import { ExperienceHeading } from "../../../components/shell-experience-heading";
import {prepareAttendanceCatalog} from "@/lib/attendance-catalog";
import { readAttendancePresentedSubject, readAttendancePresentedSubjects } from "./attendance-record-presentation";
import { subjectPresentationDiagnostic } from "../../../lib/subject-presentation-display";
import {attendanceRegistrationBand, finalizeAttendanceDay, savedAttendanceBandNotice} from "../../../lib/attendance-operational-day";
import {resolveOperationalDay,operationalCalendarKey,type OperationalDayContract} from "../../../lib/operational-calendar";
import {captureTimeCommand,type CaptureTimeCommand} from "../../../lib/capture-time";
import { AttendanceRecordList, type AttendanceGroupRead } from "./attendance-record-list";
import { recordAttendanceLocalRead } from "./attendance-local-read-trace";
import {attendanceDailyCount, attendanceReadScope, attendanceHistoryMode, type AttendanceRepetitionPolicy} from "../../../lib/attendance-repetition";
import { actionSurface } from "../../../theme/operational-presentation";
import { metrics, type ThemeColors } from "../../../theme/tokens";
import { colors } from "../../../theme/paint";
import { attendanceConfirmationRows, attendanceRepeatConfirmationPresentation, type ConfirmationRow } from "./attendance-confirmation";
import { useFieldAccessibility } from "../../../components/field-accessibility";
import { FormLayout, FormGrid } from "../../../components/form-layout";
import { FieldFrame } from "../../../components/field-frame";
import {captureWorkflowWriteCommand,workflowWriteMetadata,type WorkflowWriteContract} from "../../../lib/workflow-write-contract";
import { useAttendanceContextRelations } from "./use-context-relations";
import { RecordFieldInput } from "../../records/RecordFieldInput";
import { getRelationTargetEntityTypeId } from "../../../lib/record-form";
import { attendanceAttemptKey, attendanceCommandKey, attendanceContentChanged, attendanceEditContextValues, copyAttendanceEntry } from "./attendance-edit-command";
import {SubjectIdentity} from "../../../components/subject-identity";
import type {SubjectPresentationDefinition} from "../../../lib/subject-presentation";
import { CodeReader } from "../../../components/code-reader";
import { CompactSelect } from "@/components/compact-select";
import { DateFieldInput } from "@/renderers/records/temporal-input";
import { APP_SHELL_WIDE_BREAKPOINT } from "@/lib/app-shell-layout";
import { manualSearchControlsStyle, manualSearchInputLayout } from "@/lib/visual-stability";
import { desktopStyleColors } from "@/lib/desktop-presentation";
import { usePathname, useLocalSearchParams } from "expo-router";
import { attentionDate } from "@/lib/sync-attention";
import { useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";

import { AppIcon } from "@/components/app-icon";
import { ReadLoadingState } from "@/components/read-loading-indicator";
import { cacheAttendanceRemoteSnapshot, hasSuccessfulAttendanceDayHydration, refreshAttendanceDaySnapshot } from "@/lib/attendance-snapshot-cache";
import { hasSuccessfulHydration, hasCompatibleLocalWorkflow } from "@/lib/app-view-definitions-cache";
import {
  attendancePreparedDefinition,
  attendanceStateFields,
  attendanceStatusesFromStateFields,
  CachedAttendanceRecord,
  getAttendanceStatusLabel,
  stateUpdateConflictToAttendanceRecord,
  stateUpdateItemToAttendanceItem,
  stateUpdateLatestToAttendanceLatest,
} from "@/lib/attendance-offline";
import { createClientRequestId } from "@/lib/client-request-id";
import { watchAttendanceLocalDay } from "@/lib/attendance-local-day";
import {
  AttendanceBatchEntry,
  AttendanceBatchResult,
  AttendanceContextField,
  AttendanceItem,
  AttendanceLatestItem,
  AttendanceResponse,
  AttendanceStatusOption,
  AttendanceWorkflowConfig,
  OpcoApiError,
  OpcoNetworkError,
  StateUpdateBatchResult,
  WorkflowAppView,
} from "@/lib/opco-api";
import {
  ATTENDANCE_SEARCH_DEBOUNCE_MS,
  attendanceContextFieldsFromPreparedDefinition,
  attendanceRelationField,
  attendanceContextValidationErrors as validateAttendanceContextValues,
  attendanceEntryExtraValues,
  attendanceEntryToStateUpdateEntry,
  attendanceConfigurationKey,
  attendanceOfflineDayNotice,
  constrainAttendanceDate,
  firstBlockingAttendanceResult,
  formatDisplayDate,
  formatLocalDateInput,
  hasSuccessfulAttendanceResult,
  isAttendanceRequestCurrent,
  isAttendanceDayScopeCurrent,
  mergeAttendanceLatestWithLocalOverlay,
  mergeAttendanceStatuses,
  normalizeAttendanceSearch,
  sanitizeAttendanceContextSelections,
  shouldFinishAttendanceVisualRequest,
  shouldPublishAttendanceDay,
  shouldRefreshAttendanceLatestAfterSync,
  shouldRenderAttendanceInlineFeedback,
  shouldSearchAttendancePeople,
  shouldShowAttendanceStatusActions,
  shiftLocalDate,
  splitStatusButtons,
} from "@/renderers/workflows/attendance/attendance-workflow-logic";
import { AppViewRendererProps } from "@/renderers/types";
import { useExperienceOpeningTelemetry } from "@/renderers/experience-opening";
import { useExperienceActivityReporter } from "@/renderers/use-experience-activity";
import { useSession } from "@/state/session";
import { shouldHandleStateUpdateRefresh } from "@/state/state-update-refresh";
import {
  createStateUpdateVisibleErrorDiagnostics,
  hideStateUpdateTimeoutAfterConfirmedSync,
  resolveStateUpdateOperationFeedback,
  shouldShowStateUpdateVisibleErrorDiagnostics,
  stateUpdateRefreshErrorMessage,
  StateUpdateVisibleErrorDiagnostics,
  StateUpdateVisibleErrorOperation,
} from "../state-update/state-update-operation-feedback";
import { normalizeStateUpdateRecord, buildOfflineStateValues, stateUpdateIntentsEqual, type OfflineStateUpdatePayload, type StateUpdateVisibleErrorResolution } from "@/lib/state-update-offline";
import { stateUpdateResolutionFeedback } from "../state-update/state-update-workflow-logic";
import { reportWriteFeedback } from "@/lib/write-feedback";

type ConflictState = Extract<AttendanceBatchResult, { result: "CONFLICT" }> & {
  personName: string;
  writeDate?: string;
  confirmationScope?: string;
  confirmationAttemptId?: number;
  confirmedEntry?: AttendanceBatchEntry;
  confirmationDraftKey?: string;
  confirmationRevision?: number;
  remoteSnapshot?: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>["existing"];
};

export function AttendanceWorkflow({ appView }: AppViewRendererProps<WorkflowAppView & { config: AttendanceWorkflowConfig }>) {
  const { width } = useWindowDimensions();
  const { parallel, compactRecords } = attendanceWorkspaceLayout(width);
  const insets = useContext(SafeAreaInsetsContext);
  const isDesktop = width >= APP_SHELL_WIDE_BREAKPOINT;
  const styles = isDesktop ? desktopStyles : baseStyles;
  const {
    api,
    connectivityStatus,
    context,
    definitionCache,
    isAuthSessionRestoring,
    isOperationalCoreReadinessChecking,
    isPendingWorkSyncing,
    ownerKey,
    refreshRecordsSyncSummary,
    selectedContractId,
    stateUpdateReconnectDiagnostics,
    stateUpdateReconnectRefreshKey,
    status,
    syncPendingRecords,
    token,
  } = useSession();
  const authGeneration = api.getAuthSessionGeneration();
  const attentionParams = useLocalSearchParams<{ attentionDate?: string; attentionRecordId?: string }>();
  const targetDate = attentionDate(attentionParams.attentionDate);
  const calendar = appView.config.operationalCalendar;
  const calendarKey = calendar ? operationalCalendarKey(calendar) : "";
  const readClock=()=>{const now=new Date(),current=calendar?resolveOperationalDay(now,calendar):null;return{calendarKey,today:current?.date??formatLocalDateInput(now),civilToday:current?.calendarDate??formatLocalDateInput(now)};};
  const [clockState,setClockState]=useState(readClock);
  let activeClock=clockState;
  if(clockState.calendarKey!==calendarKey){activeClock=readClock();setClockState(activeClock);}
  const {today,civilToday}=activeClock;
  const [dateSelection, setDateSelection] = useState({ routeDate: targetDate, value: targetDate ?? today, mode: targetDate ? "MANUAL" as const : "AUTO" as const });
  const automaticDate = Boolean(calendar && dateSelection.mode==="AUTO" && dateSelection.routeDate===targetDate);
  const chosenDate = dateSelection.routeDate===targetDate ? dateSelection.value : targetDate??dateSelection.value;
  const date = automaticDate ? today : calendar ? chosenDate : constrainAttendanceDate(chosenDate,today);
  function setDate(next:string|((current:string)=>string)) {
    setDateSelection({routeDate:targetDate,value:calendar ? typeof next==="function"?next(date):next : constrainAttendanceDate(typeof next==="function"?next(date):next,today),mode:"MANUAL"});
  }
  const [loadedDate, setLoadedDate] = useState<string | null>(null);
  const cameraIsActive = usePathname() === `/view/${appView.id}`;
  const [searchText, setSearchText] = useState("");
  const [presentationDefinition,setPresentationDefinition]=useState<SubjectPresentationDefinition>();
  const [daySearchComparison, setDaySearchComparison] = useState<WorkflowSearchComparison>();
  const [comparisonMetadataAvailable,setComparisonMetadataAvailable]=useState<boolean|null>(null);
  const [searchFieldId, setSearchFieldId] = useState<string>();
  const [searchReadId, setSearchReadId] = useState(0);
  const [items, setItems] = useState<AttendanceItem[]>([]);
  const [localSearchPreview, setLocalSearchPreview] = useState(false);
  const [localInteractionScope, setLocalInteractionScope] = useState<string | null>(null);
  const [editingTarget,setEditingTarget]=useState<{targetRecordId?:string;targetLocalRecordId?:string;eventOccurredAt?:string;repetitionAcknowledged?:true}|null>(null);
  const [personRecords,setPersonRecords]=useState<AttendanceItem[]>([]);
  const [personRecordDate,setPersonRecordDate]=useState<string|null>(null);
  const eventCapturedAtRef=useRef<string|null>(null);
  const registrationReadDateRef=useRef<string|null>(null);
  const editingDateRef=useRef<string|null>(null);
  const repeatCheckingRef=useRef(false);
  const [repeatChecking,setRepeatChecking]=useState(false);
  const [repeatWarning,setRepeatWarning]=useState<{entry:AttendanceBatchEntry;localCount:number;remoteCount?:number;scope:string;revision:number;generation:number;registrationDate?:string;registrationBandOptionId?:string}|null>(null);
  const [selectedItem, setSelectedItem] = useState<AttendanceItem | null>(null);
  const personReadRef = useRef<{ observationEdited: boolean } | null>(null);
  const [personReadPending, setPersonReadPending] = useState(false);
  const [statuses, setStatuses] = useState<AttendanceStatusOption[]>([]);
  const [contextFields, setContextFields] = useState<AttendanceContextField[]>([]);
  const writePolicyConfigured = Boolean(appView.config.workflowWritePolicy);
  const [operationalContract,setOperationalContract]=useState<OperationalDayContract>();
  const [temporalNotice,setTemporalNotice]=useState<string|null>(null);
  const previousOperationalDateRef=useRef(today);
  useEffect(() => {
    const clock = watchAttendanceLocalDay((day,civil)=>{setClockState({calendarKey,today:day,civilToday:civil??day});if(calendar&&automaticDate&&day!==previousOperationalDateRef.current)setTemporalNotice("Cambió el día operativo. Revisa el día y confirma nuevamente; no se creó una intención automáticamente.");previousOperationalDateRef.current=day;},calendar,calendar?{day:today,calendarDate:civilToday}:undefined,Boolean(calendar?.bands.length));
    const resume = AppState.addEventListener("change", state => {
      if (state === "active") clock.refresh();
    });
    const visible = () => {
      if (document.visibilityState === "visible") clock.refresh();
    };
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", visible);
    return () => {
      resume.remove();
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", visible);
      clock.dispose();
    };
  }, [calendar,calendarKey,automaticDate,today,civilToday]);

  const [captureContract,setCaptureContract] = useState<CaptureTimeCommand | undefined>();
  const [writeContract,setWriteContract] = useState<WorkflowWriteContract | null | undefined>();
  const writeContractRequiredRef = useRef(writePolicyConfigured);
  const [contextValues, setContextValues] = useState<Record<string, string | null>>({});
  const [contextErrors, setContextErrors] = useState<Record<string, string>>({});
  const [latest, setLatest] = useState<AttendanceLatestItem[]>([]);
  const [totalRegistered, setTotalRegistered] = useState(0);
  const [observationExpanded, setObservationExpanded] = useState(false);
  const [observation, setObservation] = useState("");
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const [confirmationError, setConfirmationError] = useState<string | null>(null);
  const draftRevisionRef = useRef(0);
  const confirmationSequenceRef = useRef(0);
  const saveInFlightRef = useRef<{ generation: number; scope: string } | null>(null);
  const onlineAttemptsRef = useRef(new Map<string, { clientRequestId: string; uncertain: boolean }>());
  const [localConflicts, setLocalConflicts] = useState<CachedAttendanceRecord[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [daySnapshotHydrated, setDaySnapshotHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [presentationDiagnostic, setPresentationDiagnostic] = useState<{key:string;value:string|null}>();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [visibleErrorDiagnostics, setVisibleErrorDiagnostics] =
    useState<StateUpdateVisibleErrorDiagnostics | null>(null);
  const [recoveryReads, setRecoveryReads] = useState<Record<string, number>>({});
  const recoveryReadScope = JSON.stringify([ownerKey, selectedContractId, appView.id, appView.config.targetEntityTypeId, date, attendanceConfigurationKey(appView.config)]);
  const recoveryReadCount = recoveryReads[recoveryReadScope] ?? 0;
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [resolutionFeedback, setResolutionFeedback] = useState<(ReturnType<typeof stateUpdateResolutionFeedback> & { scope: string }) | null>(null);
  const resolutionScope = JSON.stringify([ownerKey, selectedContractId, appView.id, appView.config.targetEntityTypeId, date, attendanceConfigurationKey(appView.config)]);
  const historyOnDemand = !calendar;
  const historyScope = `${authGeneration}:${resolutionScope}`;
  const historyQuery = useMemo(() => createHistoryQuery(historyScope), [historyScope]);
  const [historyState, setHistoryState] = useState({scope: historyScope, open: false, loading: false, error: null as string | null});
  const historyOpen = !historyOnDemand || (historyState.scope === historyScope && historyState.open);
  useEffect(() => () => historyQuery.close(), [historyQuery]);
  const localInteractionBasis = `${authGeneration}:${resolutionScope}:${JSON.stringify(appView.config)}`;
  const localInteractionReady = localInteractionScope === localInteractionBasis;
  const captureSearchInputRef = useRef<TextInput>(null);
  const captureFocus = useCaptureSearchFocus(`${authGeneration}:${resolutionScope}`, Boolean(conflict || repeatWarning), !searchText && !selectedItem, captureSearchInputRef);
  const confirmationBasis = attendanceAttemptKey(resolutionScope, {
    personRecordId: selectedItem?.person.id ?? null,
    recordId: selectedItem?.attendance?.recordId ?? null,
    updatedAt: selectedItem?.attendance?.updatedAt ?? null,
    writeContract: writeContract ?? null,
    writePolicyConfigured,
  });
  const requestSequenceRef = useRef(0);
  // History refreshes must not retire an otherwise current person search.
  const searchSequenceRef = useRef(0);
  const repeatedScopeRef=useRef(resolutionScope);
  useLayoutEffect(()=>{if(repeatedScopeRef.current!==resolutionScope){repeatedScopeRef.current=resolutionScope;setRepeatWarning(null);setEditingTarget(null);setPersonRecords([]);}},[resolutionScope]);
  const confirmationBasisRef = useRef(confirmationBasis);
  const resolutionScopeRef = useRef(resolutionScope);
  const resolutionSessionRef = useRef(authGeneration);
  const resolutionInFlightRef = useRef(false);
  const resolutionMountedRef = useRef(false);
  const deliveryAbortRef = useRef<AbortController | null>(null);
  const deliveryObserversRef = useRef(new Map<string, AbortController>());
  useLayoutEffect(() => {
    if (!api.isAuthSessionCurrent(authGeneration)) return;
    if (resolutionScopeRef.current !== resolutionScope || resolutionSessionRef.current !== authGeneration) {
      deliveryObserversRef.current.forEach(controller => controller.abort());
      deliveryObserversRef.current.clear();
      deliveryAbortRef.current?.abort();
      deliveryAbortRef.current = null;
      // Retain a search only across compatible background reads, never across
      // another owner, session, configuration or operational consultation scope.
      requestSequenceRef.current += 1;
      searchSequenceRef.current += 1;
      setItems([]);
      setLocalSearchPreview(false);
      saveInFlightRef.current = null;
      setIsSaving(false);
      setTemporalNotice(null);
      setWriteContract(undefined);
      setCaptureContract(undefined);
      setOperationalContract(undefined);
      if(calendar)eventCapturedAtRef.current=null;
      writeContractRequiredRef.current=writePolicyConfigured;
      draftRevisionRef.current += 1;
      personReadRef.current = null;
      setPersonReadPending(false);
      setSelectedItem(null);
      setConflict(null);
      setConfirmationError(null);
      setObservation("");
    }
    resolutionSessionRef.current = authGeneration;
    resolutionScopeRef.current = resolutionScope;
  }, [api, authGeneration, resolutionScope, writePolicyConfigured, calendar]);
  useLayoutEffect(() => {
    resolutionMountedRef.current = true;
    const observers = deliveryObserversRef.current;
    return () => { resolutionMountedRef.current = false; observers.forEach(controller => controller.abort());
      observers.clear();
      deliveryAbortRef.current?.abort(); deliveryAbortRef.current = null; };
  }, []);
  useLayoutEffect(() => {
    if (confirmationBasisRef.current !== confirmationBasis) {
      confirmationSequenceRef.current += 1;
      confirmationBasisRef.current = confirmationBasis;
    }
  }, [confirmationBasis]);
  const loadingRequestRef = useRef<number | null>(null);
  const searchingRequestRef = useRef<number | null>(null);
  const stateUpdateRefreshKeyRef = useRef(stateUpdateReconnectRefreshKey);
  const supportsObservation = Boolean(appView.config.observationFieldId);
  const isOnline = connectivityStatus === "online";
  const independentRecoveryError = useIndependentIntentionRecovery({api, store:definitionCache, online:isOnline,
    ownerKey, token, contractId:selectedContractId, appViewId:appView.id, config:appView.config});

  const contextRelations = useAttendanceContextRelations({ appView, authGeneration, api, store: definitionCache, token, ownerKey, contractId: selectedContractId,
    fields: contextFields, values: contextValues, selectedItem, online: isOnline, scope: resolutionScope });
  function attendanceContextValidationErrors(fields: AttendanceContextField[], values: Record<string, string | null>) {
    const missing = (appView.config.contextFieldIds ?? []).filter(id => !fields.some(field => field.id === id));
    return [...validateAttendanceContextValues(fields, values, contextRelations.catalogs),
      ...missing.map(fieldId => ({ fieldId, message: "La definición local de los campos de contexto está incompleta. Conéctate para prepararla antes de confirmar." }))];
  }
  const requiredContextMissing = Boolean((appView.config.contextFieldIds?.length && contextFields.length === 0) || attendanceContextValidationErrors(contextFields, contextValues).length > 0);
  const unavailableContextErrors = Object.fromEntries(attendanceContextValidationErrors(contextFields, contextValues)
    .filter(error => contextValues[error.fieldId] && contextFields.some(field => field.id === error.fieldId && field.type === "RELATION") && !contextRelations.catalogs[error.fieldId]?.loading)
    .map(error => [error.fieldId, error.message]));

  const contextRelationReadCount = Object.values(contextRelations.catalogs).filter(catalog => catalog.loading).length;
  const searchA11y = useFieldAccessibility("Buscar persona");
  const observationA11y = useFieldAccessibility("Observación");
  const normalizedSearch = normalizeAttendanceSearch(searchText);
  const hasCompatibleDay = loadedDate === date;
  const attendanceDayScope = useMemo(() => ownerKey && selectedContractId ? {
    appViewId: appView.id,
    contractId: selectedContractId,
    date,
    ownerKey,
    targetEntityTypeId: appView.config.targetEntityTypeId,
  } : null, [appView.config.targetEntityTypeId, appView.id, date, ownerKey, selectedContractId]);
  const attendanceDayScopeRef = useRef(attendanceDayScope);
  const attendanceConfigurationRef = useRef(appView.config);
  useLayoutEffect(() => {
    attendanceDayScopeRef.current = attendanceDayScope;
    attendanceConfigurationRef.current = appView.config;
  }, [attendanceDayScope, appView.config]);
  const { defaultStatus, otherStatuses } = useMemo(() => splitStatusButtons(statuses), [statuses]);
  const automaticRegistration = Boolean(calendar?.bands.length && !editingTarget && !selectedItem?.attendance);
  const registrationBand = useMemo(() => {
    try { return { value: attendanceRegistrationBand(calendar, new Date().toISOString(), statuses), error: null }; }
    catch (error) { return { value: null, error: error instanceof Error ? error.message : "No se pudo comprobar la franja vigente." }; }
  }, [calendar, statuses, clockState]);
  const primaryStatus = automaticRegistration ? statuses.find(status => status.optionId === registrationBand.value?.optionId) : defaultStatus;
  const secondaryStatuses = automaticRegistration ? [] : otherStatuses;
  const isContractBootstrapPending = !context || (!selectedContractId && context.contracts.length === 1);
  const showVisibleErrorDiagnostics = shouldShowStateUpdateVisibleErrorDiagnostics();
  const lastStateUpdateSync = stateUpdateReconnectDiagnostics.lastStateUpdateSync;
  const currentStateUpdateSyncRunId =
    stateUpdateReconnectDiagnostics.lastStateUpdateActivity?.syncRunId ??
    lastStateUpdateSync?.syncRunId ??
    null;
  const visibleError = hideStateUpdateTimeoutAfterConfirmedSync({
    error,
    lastSync: lastStateUpdateSync,
    pendingCount,
  }) ? null : error;
  const operationFeedback = resolveStateUpdateOperationFeedback({
    connectivityStatus,
    hasConflict: Boolean(conflict || localConflicts.length > 0),
    isAuthSessionRestoring,
    isReadinessChecking: isOperationalCoreReadinessChecking,
    isSaving,
    isSyncing: isPendingWorkSyncing,
    lastActivity: stateUpdateReconnectDiagnostics.lastStateUpdateActivity,
    lastSync: lastStateUpdateSync,
    pendingCount,
    successMessage,
    visibleError,
  });
  const experienceErrorCode = refreshError
    ? "ATTENDANCE_REFRESH_FAILED"
    : error && statuses.length === 0
      ? "ATTENDANCE_ACTIVITY_FAILED"
      : null;
  const presentationDiagnosticKey=JSON.stringify([resolutionScope,authGeneration,presentationDefinition?.fingerprint]);
  const personPresentationDiagnostic=subjectPresentationDiagnostic(selectedItem?[selectedItem.person]:items.map(item=>item.person),appView.config.subjectPresentation,presentationDefinition);
  useExperienceActivityReporter(appView, {
    readDiagnostic: [presentationDiagnostic?.key===presentationDiagnosticKey?presentationDiagnostic.value:null,personPresentationDiagnostic].filter(Boolean).join(" ")||null,
    notice: [personReadPending ? "Comprobando los registros de la persona. Puedes completar el formulario; espera para confirmar." : temporalNotice ?? (automaticRegistration && selectedItem && !isLoading ? registrationBand.error : null), visibleError ?? refreshError ?? contextRelations.dependencyNotice ?? ((!historyOnDemand || historyOpen) && connectivityStatus !== "online" && !daySnapshotHydrated
      ? attendanceOfflineDayNotice(daySnapshotHydrated, latest.length) : null)].filter(Boolean).join(" ") || null,
    activeCount: Number(personReadPending) + Number(repeatChecking) + Number(isLoading) + Number(isSearching) + Number(isSaving) + recoveryReadCount + contextRelationReadCount,
    // A compatible local day remains usable while its remote refresh runs.
    readCount: Number(personReadPending) + Number(repeatChecking) + Number(isLoading && !hasCompatibleDay) + Number(isSearching) + recoveryReadCount + contextRelationReadCount,
    readMode: loadedDate === date ? "refresh" : "initial",
    errorCode: experienceErrorCode,
    result: experienceErrorCode ? "error" : !isLoading && !isSearching && !isSaving && contextRelationReadCount === 0 ? "success" : null,
  });

  const applyAttendanceResponse = useCallback((response: {
    captureTime?: CaptureTimeCommand;
    operationalDayContract?: OperationalDayContract;
    workflowWriteContract?: WorkflowWriteContract | null;
    subjectPresentation?:SubjectPresentationDefinition;
    contextFields?: AttendanceContextField[];
    searchComparison?: WorkflowSearchComparison;
    latest: AttendanceLatestItem[];
    statuses: AttendanceStatusOption[];
    summary: { totalRegistered: number };
  }, options: { updateLatest?: boolean; updateSummary?: boolean } = {}) => {
    if("subjectPresentation" in response)setPresentationDefinition(response.subjectPresentation);
    if(response.workflowWriteContract) writeContractRequiredRef.current=true;
    if(response.workflowWriteContract===null) writeContractRequiredRef.current=false;
    setWriteContract(response.workflowWriteContract);
    setCaptureContract(response.captureTime);
    setOperationalContract(response.operationalDayContract);
    setStatuses((current) => mergeAttendanceStatuses(current, response.statuses));
    setContextFields(response.contextFields ?? []);
    setDaySearchComparison(response.searchComparison);

    if (options.updateLatest !== false && !historyOnDemand) {
      setLatest(response.latest);
    }

    if (options.updateSummary !== false && !historyOnDemand) setTotalRegistered(response.summary.totalRegistered);
  }, [historyOnDemand]);

  useEffect(() => {
    // Remembered defaults are for a new check-in, never for replacing the selected record's fields.
    if (selectedItem) return;
    if (!ownerKey || !selectedContractId || contextFields.length === 0) {
      void Promise.resolve().then(() => {
        setContextValues({});
        setContextErrors({});
      });
      return;
    }

    let cancelled = false;
    const rememberedRevision = draftRevisionRef.current;

    void Promise.all(contextFields.map(async (field) => [
      field.id,
      await definitionCache.getAttendanceContextSelection(ownerKey, selectedContractId, appView.id, field.id),
    ] as const)).then(async (entries) => {
      if (cancelled || rememberedRevision !== draftRevisionRef.current) {
        return;
      }

      const remembered = Object.fromEntries(entries);
      const sanitized = sanitizeAttendanceContextSelections(contextFields, remembered);

      setContextValues(sanitized);
      setContextErrors({});

      await Promise.all(entries
        .filter(([fieldId, optionId]) => optionId && sanitized[fieldId] !== optionId)
        .map(([fieldId]) => definitionCache.setAttendanceContextSelection(ownerKey, selectedContractId, appView.id, fieldId, null)));
    }).catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [appView.id, contextFields, definitionCache, ownerKey, selectedContractId, selectedItem]);

  const beginLoadingRequest = useCallback(() => {
    const requestId = ++requestSequenceRef.current;

    loadingRequestRef.current = requestId;
    setIsLoading(true);

    return requestId;
  }, []);

  const beginSearchingRequest = useCallback(() => {
    const requestId = ++searchSequenceRef.current;

    searchingRequestRef.current = requestId;
    setIsSearching(true);
    setLocalSearchPreview(false);

    return requestId;
  }, []);

  const finishLoadingRequest = useCallback((requestId: number) => {
    if (shouldFinishAttendanceVisualRequest({ activeRequestId: loadingRequestRef.current, requestId })) {
      loadingRequestRef.current = null;
      setIsLoading(false);
    }
  }, []);

  const finishSearchingRequest = useCallback((requestId: number) => {
    if (shouldFinishAttendanceVisualRequest({ activeRequestId: searchingRequestRef.current, requestId })) {
      searchingRequestRef.current = null;
      setIsSearching(false);
    }
  }, []);

  const refreshLocalSyncIndicators = useCallback(async () => {
    if (!ownerKey || !selectedContractId) {
      return;
    }

    const current = () => api.isAuthSessionCurrent(authGeneration) && resolutionScopeRef.current === resolutionScope;
    if (!current()) return;
    const [summary, conflicts] = await Promise.all([
      definitionCache.getStateUpdateSummary({
        ...(historyOnDemand ? {pendingOnly:true} : {}),
          ...(appView.config.repetitionPolicy && appView.config.repetitionPolicy!=="ONE_PER_DAY" ? attendanceReadScope({repetitionPolicy:appView.config.repetitionPolicy}) : {}),
        appViewId: appView.id,
        contractId: selectedContractId,
        date,
        ownerKey,
        targetEntityTypeId: appView.config.targetEntityTypeId,
      }),
      definitionCache.listStateUpdateConflicts({
        appViewId: appView.id,
        contractId: selectedContractId,
        date,
        ownerKey,
        targetEntityTypeId: appView.config.targetEntityTypeId,
      }),
    ]);

    if (!current()) return;
    const unresolvedCount = summary.pendingCount + summary.failedCount + summary.conflictCount + summary.syncingCount;

    setPendingCount(unresolvedCount);
    setLocalConflicts(conflicts.map((record) => stateUpdateConflictToAttendanceRecord(record, appView.config.statusFieldId, appView.config.observationFieldId)));
    return unresolvedCount;
  }, [api, authGeneration, resolutionScope, historyOnDemand, appView.config.repetitionPolicy, appView.config.observationFieldId, appView.config.statusFieldId, appView.config.targetEntityTypeId, appView.id, date, definitionCache, ownerKey, selectedContractId]);

  const localDayRefresh = useMemo(() => createLocalProjectionRefresh(JSON.stringify([resolutionScope, authGeneration])), [resolutionScope, authGeneration]);

  const refreshLocalDayState = useCallback(async (remoteSnapshot?: {
    latest: AttendanceLatestItem[];
    totalRegistered: number;
  }, requestId?: number, mayPublish: () => boolean = () => true, historyTicket?: ReturnType<typeof historyQuery.begin>) => {
    if (!ownerKey || !selectedContractId) {
      return;
    }

    if (historyOnDemand && (!mayPublish() || !api.isAuthSessionCurrent(authGeneration) || resolutionScopeRef.current !== resolutionScope)) return;
    if (historyOnDemand && !historyTicket) {
      const version = await getLocalDatabaseProjectionVersion();
      return localDayRefresh.run(version, refreshLocalSyncIndicators, () => mayPublish() && api.isAuthSessionCurrent(authGeneration) && resolutionScopeRef.current === resolutionScope);
    }
    const presentationCurrent = () => mayPublish() && (!historyTicket || (historyQuery.isCurrent(historyTicket) && api.isAuthSessionCurrent(authGeneration) && resolutionScopeRef.current === resolutionScope));
    const read = async () => {
    const requestedScope = {
      appViewId: appView.id,
      contractId: selectedContractId,
      date,
      ownerKey,
      targetEntityTypeId: appView.config.targetEntityTypeId,
    };
    const effectiveRequestId = requestId ?? requestSequenceRef.current;

    const [summary, localLatest, conflicts, dayHydration] = await Promise.all([
      definitionCache.getStateUpdateSummary({
          ...(appView.config.repetitionPolicy && appView.config.repetitionPolicy!=="ONE_PER_DAY" ? attendanceReadScope({repetitionPolicy:appView.config.repetitionPolicy}) : {}),
        appViewId: appView.id,
        contractId: selectedContractId,
        date,
        ownerKey,
        targetEntityTypeId: appView.config.targetEntityTypeId,
      }),
      definitionCache.listStateUpdateLatest({
        // This grouped day view has no recent-page navigation. Read every locally
        // available row, including intents older than the first 20 captures.
        pageSize: Number.MAX_SAFE_INTEGER,
          ...(appView.config.repetitionPolicy && appView.config.repetitionPolicy!=="ONE_PER_DAY" ? attendanceReadScope({repetitionPolicy:appView.config.repetitionPolicy}) : {}),
        appViewId: appView.id,
        contractId: selectedContractId,
        date,
        ownerKey,
        targetEntityTypeId: appView.config.targetEntityTypeId,
      }),
      definitionCache.listStateUpdateConflicts({
        appViewId: appView.id,
        contractId: selectedContractId,
        date,
        ownerKey,
        targetEntityTypeId: appView.config.targetEntityTypeId,
      }),
      definitionCache.getAttendanceDaySnapshotHydration({
        appViewId: appView.id,
        contractId: selectedContractId,
        date,
        ownerKey,
        targetEntityTypeId: appView.config.targetEntityTypeId,
      }),
    ]);

    if (!presentationCurrent()) return;

    const snapshotHydrated = hasSuccessfulAttendanceDayHydration(dayHydration);
    // Local visibility is independent from remote completeness. This never marks
    // hydration or grants write permission when definition/context data is missing.
    const readResult = remoteSnapshot ? "remote" : snapshotHydrated || localLatest.items.length > 0 ? "prepared-local" : "absent";
    const publishDay = shouldPublishAttendanceDay({
      currentRequestId: historyTicket ? effectiveRequestId : requestSequenceRef.current,
      currentScope: attendanceDayScopeRef.current,
      readResult,
      requestId: effectiveRequestId,
      requestedScope,
    });
    recordAttendanceLocalRead(requestedScope, "local-day/available-read", localLatest.items.map(item => item.recordId), publishDay);

    if (!publishDay && (
      (!historyTicket && !isAttendanceRequestCurrent(requestSequenceRef.current, effectiveRequestId)) ||
      attendanceDayScopeRef.current?.ownerKey !== requestedScope.ownerKey ||
      attendanceDayScopeRef.current.contractId !== requestedScope.contractId ||
      attendanceDayScopeRef.current.appViewId !== requestedScope.appViewId ||
      attendanceDayScopeRef.current.targetEntityTypeId !== requestedScope.targetEntityTypeId ||
      attendanceDayScopeRef.current.date !== requestedScope.date
    )) {
      return;
    }

    const localVisibleLatest = localLatest.items.map((item) => stateUpdateLatestToAttendanceLatest(item, appView.config.statusFieldId, undefined, appView.config.observationFieldId));
    const visibleLatest = appView.config.repetitionPolicy && appView.config.repetitionPolicy !== "ONE_PER_DAY"
      ? [...(remoteSnapshot?.latest ?? []), ...localVisibleLatest]
      : mergeAttendanceLatestWithLocalOverlay(remoteSnapshot?.latest ?? [], localVisibleLatest);

    setLatest(visibleLatest);
    setTotalRegistered(Math.max(summary.totalRegistered, remoteSnapshot?.totalRegistered ?? 0));
    setPendingCount(summary.pendingCount + summary.failedCount + summary.conflictCount + summary.syncingCount);
    setLocalConflicts(conflicts.map((record) => stateUpdateConflictToAttendanceRecord(record, appView.config.statusFieldId, appView.config.observationFieldId)));
    setDaySnapshotHydrated(snapshotHydrated);
    setLoadedDate((current) => publishDay ? requestedScope.date : current === requestedScope.date ? null : current);
    return summary.pendingCount + summary.failedCount + summary.conflictCount + summary.syncingCount;
    };
    if (historyTicket || remoteSnapshot || requestId !== undefined) {
      localDayRefresh.invalidate();
      return read();
    }
    if (!mayPublish()) return;
    const version = await getLocalDatabaseProjectionVersion();
    return localDayRefresh.run(version, read, mayPublish);
  }, [api, authGeneration, resolutionScope, historyOnDemand, historyQuery, refreshLocalSyncIndicators, appView.config.repetitionPolicy, appView.config.observationFieldId, appView.config.statusFieldId, appView.config.targetEntityTypeId, appView.id, date, definitionCache, ownerKey, selectedContractId, localDayRefresh]);

  function closeHistory() {
    historyQuery.close();
    setHistoryState({scope:historyScope,open:false,loading:false,error:null});
    setLatest([]); setLoadedDate(null);
  }
  async function queryHistory() {
    const ticket = historyQuery.begin();
    setHistoryState({scope:historyScope,open:true,loading:true,error:null});
    try { await refreshLocalDayState(undefined, undefined, () => historyQuery.isCurrent(ticket), ticket); }
    catch (error) { if(historyQuery.isCurrent(ticket))setHistoryState({scope:historyScope,open:true,loading:false,error:error instanceof Error?error.message:"No se pudo consultar el historial local."});return; }
    if(historyQuery.isCurrent(ticket))setHistoryState({scope:historyScope,open:true,loading:false,error:null});
  }

  const cacheAttendanceOnlineResponse = useCallback(async (response: AttendanceResponse, options: { complete?: boolean; completeDay?: boolean; refreshCatalog?: boolean } = {}) => {
    if (!ownerKey || !selectedContractId) {
      return;
    }

    const readFence=stateUpdateReadFence(response);
    if(readFence && !readFence.isCurrent()) return;
    // Full-day consultation reuses the same versioned page verifier as preparation.
    // Search/person responses remain partial and never start a day download.
    const dayResponse = options.completeDay ? (await completeAttendanceDay({
      seed: response, ownerKey, contractId: selectedContractId, appViewId: appView.id,
      isCurrent: () => resolutionMountedRef.current && api.isAuthSessionCurrent(authGeneration) && resolutionScopeRef.current === resolutionScope,
      readPage: (resource, expected) => api.getRevisionRead(token!, selectedContractId, resource, expected, { diagnosticOperation: "DAY_LOAD" }),
    })).response : response;
    const syncedAt = new Date().toISOString();
    if (response.codeSearchField || response.searchComparison || response.subjectPresentation) {
      const prepared = await definitionCache.getAppViewDefinition(ownerKey, selectedContractId, appView.id);
      if (!prepared && options.completeDay) {
        if (!resolutionMountedRef.current || !api.isAuthSessionCurrent(authGeneration) || resolutionScopeRef.current !== resolutionScope) return;
        await definitionCache.upsertAppViewDefinition({ ownerKey, contractId: selectedContractId, appViewId: appView.id, appViewType: appView.type,
          definition: attendancePreparedDefinition(appView, appView.config, dayResponse), lastPreparedAt: syncedAt, status: "ready" });
      } else if (prepared && (prepared.definition.kind === "state-update" || prepared.definition.kind === "attendance")) {
        const definition = { ...prepared.definition, ...(prepared.definition.kind==="state-update"?{historyMode:attendanceHistoryMode(appView.config)}:{}), workflowWriteContract:response.workflowWriteContract, captureTime:response.captureTime, appView, codeSearchField: response.codeSearchField, subjectPresentation:response.subjectPresentation, searchComparison:response.searchComparison };
        // A search does not constitute a new preparation when its complete metadata
        // is unchanged. Avoid invalidating the whole experience for the same bytes.
        if (revisionCanonical(definition) !== revisionCanonical(prepared.definition)) {
          await definitionCache.upsertAppViewDefinition({ ...prepared, lastPreparedAt: syncedAt, definition });
        }
      }
    }
    await cacheAttendanceRemoteSnapshot({
      appViewId: appView.id,
      config: appView.config,
      contractId: selectedContractId,
      ownerKey,
      response: dayResponse,
      ...(readFence?{readFence}:{}),
      snapshotComplete: options.complete,
      store: definitionCache,
    });

    // Catalog preparation is independent of the day snapshot and the next capture.
    // Keep the existing revision, session and atomic-storage checks in the catalog service.
    const current = () => resolutionMountedRef.current && api.isAuthSessionCurrent(authGeneration) &&
      resolutionScopeRef.current === resolutionScope;
    void (async () => {
      if (!current() || options.refreshCatalog === false) return;
      const sourceDefinition = await api.getEntityDefinition(token!, selectedContractId, response.sourceEntityType.id);
      if (!current()) return;
      await prepareAttendanceCatalog({api,store:definitionCache,token:token!,scope:{ownerKey,contractId:selectedContractId,appViewId:appView.id,entityTypeId:response.sourceEntityType.id},
        preparation:{sourceDefinition:sourceDefinition.entity,viewDefinition:attendancePreparedDefinition(appView,appView.config,dayResponse)}});
    })().catch(() => {
      if (current()) setRefreshError("No se pudo actualizar el catálogo. Se conserva la copia local disponible.");
    });
  }, [api, appView, authGeneration, definitionCache, ownerKey, resolutionScope, selectedContractId, token]);

  const cacheAttendanceOnlineResponseInBackground = useCallback((response: AttendanceResponse, options: { complete?: boolean; refreshCatalog?: boolean } = {}) => {
    void cacheAttendanceOnlineResponse(response, options).catch(() => undefined);
  }, [cacheAttendanceOnlineResponse]);


  const clearPersonFlow = useCallback(() => {
    searchSequenceRef.current += 1;
    personReadRef.current = null;
    setPersonReadPending(false);
    setTemporalNotice(null);
    if(appView.config.operationalCalendar){eventCapturedAtRef.current=null;registrationReadDateRef.current=null;editingDateRef.current=null;setPersonRecordDate(null);}
    setEditingTarget(null);setPersonRecords([]);setRepeatWarning(null);
    draftRevisionRef.current += 1;
    setConfirmationError(null);
    setResolutionFeedback(null);
    setLocalSearchPreview(false);
    setSearchText("");
    setItems([]);
    setSelectedItem(null);
    setObservation("");
    setObservationExpanded(false);
    setConflict(null);
  }, [appView.config.operationalCalendar]);

  const clearVisibleError = useCallback((resolution: StateUpdateVisibleErrorResolution = "cleared_after_success") => {
    setVisibleErrorDiagnostics(null);

    if (ownerKey) {
      void definitionCache.resolveStateUpdateVisibleErrorEvent(ownerKey, resolution).catch(() => undefined);
    }
  }, [definitionCache, ownerKey]);

  const recordVisibleError = useCallback(({
    error: nextError,
    operation,
    resolution = "unresolved",
  }: {
    error: unknown;
    operation: StateUpdateVisibleErrorOperation;
    resolution?: StateUpdateVisibleErrorResolution;
  }) => {
    const event = createStateUpdateVisibleErrorDiagnostics({
      error: nextError,
      operation,
      resolution,
      syncRunId: operation === "refresh" || operation === "sync" ? currentStateUpdateSyncRunId : null,
    });

    setVisibleErrorDiagnostics(event);

    if (ownerKey) {
      void definitionCache.recordStateUpdateVisibleErrorEvent(ownerKey, event).catch(() => undefined);
    }
  }, [currentStateUpdateSyncRunId, definitionCache, ownerKey]);

  const loadDay = useCallback(async (options: { operation?: "load-day" | "refresh"; isCurrent?: () => boolean } = {}) => {
    const mayPublish = options.isCurrent ?? (() => true);
    if (!mayPublish()) return;
    if (!token || !selectedContractId) {
      setError((status === "authenticated" || status === "offline") && !isContractBootstrapPending ? "Selecciona un contrato antes de abrir asistencia." : null);
      setIsLoading(isContractBootstrapPending);
      return;
    }

    const requestId = beginLoadingRequest();
    const operation = options.operation ?? "load-day";

    if (operation === "refresh") {
      setRefreshError(null);
    } else {
      setError(null);
      setRefreshError(null);
    }
    setSuccessMessage(null);

    try {
      const response = await api.getAttendanceWorkflow(token, selectedContractId, appView.id, { date });

      if (!mayPublish() || !isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) {
        return;
      }

      await cacheAttendanceOnlineResponse(response, { completeDay: true });
      if (!mayPublish() || !isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) {
        return;
      }
      applyAttendanceResponse(response, { updateLatest: false });
      await refreshLocalDayState({
        latest: response.latest,
        totalRegistered: response.summary.totalRegistered,
      }, requestId, mayPublish);
      if (!mayPublish() || !isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) return;
      setRefreshError(null);
      clearVisibleError();
    } catch (nextError) {
      if (mayPublish() && requestId === requestSequenceRef.current) {
        if (operation === "refresh") {
          setRefreshError(stateUpdateRefreshErrorMessage(nextError));
        } else {
          setError(nextError instanceof Error ? nextError.message : "No fue posible cargar asistencia.");
        }
        recordVisibleError({
          error: nextError,
          operation,
          resolution: operation === "refresh" ? "refresh_failed" : "unresolved",
        });
      }
    } finally {
      // Draft retirement must release its ticket, but a retired session/view must not publish.
      if (resolutionMountedRef.current && api.isAuthSessionCurrent(authGeneration) && resolutionScopeRef.current === resolutionScope) finishLoadingRequest(requestId);
    }
  }, [api, authGeneration, resolutionScope, appView.id, applyAttendanceResponse, beginLoadingRequest, cacheAttendanceOnlineResponse, clearVisibleError, date, finishLoadingRequest, isContractBootstrapPending, recordVisibleError, refreshLocalDayState, selectedContractId, status, token]);

  const refreshAfterStateUpdateSync = useCallback(async () => {
    if (!ownerKey || !selectedContractId) {
      return;
    }

    if (!isOnline || !token) {
      await refreshLocalDayState();
      return;
    }

    const requestId = ++requestSequenceRef.current;
    const requestedScope = { ownerKey, contractId: selectedContractId, appViewId: appView.id,
      targetEntityTypeId: appView.config.targetEntityTypeId, date };
    const configurationKey = attendanceConfigurationKey(appView.config);
    const isRecoveryScopeCurrent = () => resolutionMountedRef.current &&
      isAttendanceDayScopeCurrent(attendanceDayScopeRef.current, requestedScope) &&
      attendanceConfigurationKey(attendanceConfigurationRef.current) === configurationKey;

    const readScope = JSON.stringify([ownerKey, selectedContractId, appView.id, appView.config.targetEntityTypeId, date, configurationKey]);
    setRecoveryReads(current => ({ ...current, [readScope]: (current[readScope] ?? 0) + 1 }));
    try {
      setRefreshError(null);
      const refreshed = await refreshAttendanceDaySnapshot({
        api, appViewId: appView.id, config: appView.config, contractId: selectedContractId,
        date, ownerKey, store: definitionCache, token,
        isCurrent: isRecoveryScopeCurrent,
      });
      if (!refreshed) return;
      const { response } = refreshed;
      if (!isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) {
        // A newer search/config object may supersede presentation without changing
        // the day. Read persisted coverage, preserving the newer search/form state.
        await refreshLocalDayState();
        return;
      }
      applyAttendanceResponse(response, { updateLatest: false });
      await refreshLocalDayState({
        latest: response.latest,
        totalRegistered: response.summary.totalRegistered,
      }, requestId);
      setError(null);
      setRefreshError(null);
      clearVisibleError();
    } catch (nextError) {
      if (isRecoveryScopeCurrent()) {
        setRefreshError(stateUpdateRefreshErrorMessage(nextError));
        recordVisibleError({
          error: nextError,
          operation: "refresh",
          resolution: "refresh_failed",
        });
        // Preserve the primary recovery cause even if the local fallback also fails.
        let unresolvedCount;
        try { unresolvedCount = await refreshLocalDayState(); } catch { return; }
        if (unresolvedCount === 0) {
          setError(null);
        }
      }
    } finally {
      setRecoveryReads(current => {
        const next = { ...current };
        if ((next[readScope] ?? 0) <= 1) delete next[readScope];
        else next[readScope] -= 1;
        return next;
      });
    }
  }, [
    api,
    appView.config,
    appView.id,
    applyAttendanceResponse,
    clearVisibleError,
    date,
    definitionCache,
    isOnline,
    recordVisibleError,
    ownerKey,
    refreshLocalDayState,
    selectedContractId,
    setError,
    token,
  ]);

  useEffect(() => {
    const previousKey = stateUpdateRefreshKeyRef.current;

    stateUpdateRefreshKeyRef.current = stateUpdateReconnectRefreshKey;

    if (!shouldHandleStateUpdateRefresh({
      currentKey: stateUpdateReconnectRefreshKey,
      previousKey,
    })) {
      return;
    }

    void refreshAfterStateUpdateSync();
  }, [refreshAfterStateUpdateSync, stateUpdateReconnectRefreshKey]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (shouldRefreshAttendanceLatestAfterSync(lastStateUpdateSync)) {
        void refreshLocalDayState();
        return;
      }

      void refreshLocalSyncIndicators();
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [
    refreshLocalDayState,
    refreshLocalSyncIndicators,
    lastStateUpdateSync,
    stateUpdateReconnectDiagnostics.lastStateUpdateActivity?.completedAt,
  ]);

  const isPresentationReadCurrent = useCallback(() => resolutionMountedRef.current &&
    api.isAuthSessionCurrent(authGeneration) && resolutionScopeRef.current === resolutionScope,
  [api, authGeneration, resolutionScope]);
  const reportPresentationDiagnostic=useCallback((value:string|null)=>{
    if(!isPresentationReadCurrent())return;
    setPresentationDiagnostic(current=>current?.key===presentationDiagnosticKey&&current.value===value?current:{key:presentationDiagnosticKey,value});
  },[isPresentationReadCurrent,presentationDiagnosticKey]);

  const searchPeople = useCallback(async (search: string, fieldId?: string) => {
    if (!selectedContractId || !ownerKey || !api.isAuthSessionCurrent(authGeneration)) {
      return;
    }

    if(appView.config.contextFieldIds?.length && requiredContextMissing){setIsSearching(false);return;}
    const searchDate = calendar ? resolveOperationalDay(new Date(), calendar).date : date;
    const requestId = beginSearchingRequest();
    setError(null);
    setRefreshError(null);
    let remoteCompleted = false;
    const currentSearch = () => requestId === searchSequenceRef.current && isPresentationReadCurrent();

    try {
      if (!isOnline || localInteractionReady) {
        const localItems = await definitionCache.searchStateUpdateSubjects({
          ...(appView.config.repetitionPolicy && appView.config.repetitionPolicy!=="ONE_PER_DAY" ? attendanceReadScope({repetitionPolicy:appView.config.repetitionPolicy}) : {}),
          appViewId: appView.id,
          contractId: selectedContractId,
          date: searchDate,
          ownerKey,
          search,
          searchFieldId: fieldId,
          sourceEntityTypeId: appView.config.sourceEntityTypeId,
          targetEntityTypeId: appView.config.targetEntityTypeId,
        });

        if (requestId !== searchSequenceRef.current || !isPresentationReadCurrent()) {
          return;
        }

        const prepared=await definitionCache.getAppViewDefinition(ownerKey,selectedContractId,appView.id);
        if(requestId!==searchSequenceRef.current || !isPresentationReadCurrent())return;
        setComparisonMetadataAvailable(Boolean(prepared && "searchComparison" in prepared.definition && prepared.definition.searchComparison));
        setPresentationDefinition(prepared && "subjectPresentation" in prepared.definition ? prepared.definition.subjectPresentation : undefined);
        const preparedContextFields = prepared && "extraFields" in prepared.definition ? attendanceContextFieldsFromPreparedDefinition(prepared.definition.extraFields, appView.config.contextFieldIds ?? []) : [];
        setItems(localItems.map((item) => stateUpdateItemToAttendanceItem(item, appView.config.statusFieldId, appView.config.observationFieldId, preparedContextFields)));
        setLocalSearchPreview(false);
        return;
      }

      if (!token) {
        return;
      }

      // A verified local catalog can supply a clearly marked preview while Core
      // checks the query. Selection still executes the existing online identity,
      // policy and repetition validation; this is not an offline permission grant.
      void (async () => {
        const catalog = await definitionCache.getAttendanceCatalogState({ownerKey, contractId: selectedContractId,
          appViewId: appView.id, entityTypeId: appView.config.sourceEntityTypeId});
        if (!catalog?.preparationHash || remoteCompleted || !currentSearch()) return;
        const [found, prepared] = await Promise.all([
          definitionCache.searchStateUpdateSubjects({
            ...attendanceReadScope({repetitionPolicy: appView.config.repetitionPolicy}), appViewId: appView.id,
            contractId: selectedContractId, date: searchDate, ownerKey, search, searchFieldId: fieldId,
            sourceEntityTypeId: appView.config.sourceEntityTypeId, targetEntityTypeId: appView.config.targetEntityTypeId,
          }), definitionCache.getAppViewDefinition(ownerKey, selectedContractId, appView.id),
        ]);
        if (remoteCompleted || !currentSearch() || prepared?.status !== "ready") return;
        const fields = "extraFields" in prepared.definition ? attendanceContextFieldsFromPreparedDefinition(prepared.definition.extraFields, appView.config.contextFieldIds ?? []) : [];
        setItems(found.map(item => stateUpdateItemToAttendanceItem(item, appView.config.statusFieldId, appView.config.observationFieldId, fields)));
        setLocalSearchPreview(true);
      })().catch(() => undefined); // A missing/invalid preview never replaces the real API error.
      const response = await api.getAttendanceWorkflow(token, selectedContractId, appView.id, { date: searchDate, search, ...(fieldId !== undefined ? { searchFieldId: fieldId } : {}) });
      remoteCompleted = true;

      if (requestId !== searchSequenceRef.current || !isPresentationReadCurrent()) {
        return;
      }

      setComparisonMetadataAvailable(Boolean(response.searchComparison));
      if (calendar) applyAttendanceResponse(response, { updateLatest: false, updateSummary: false });
      else applyAttendanceResponse(response, { updateLatest: false, updateSummary: false });
      if (requestId !== searchSequenceRef.current || !isPresentationReadCurrent()) return;
      cacheAttendanceOnlineResponseInBackground({ ...response, latest: [] }, { complete: false, refreshCatalog: false });
      clearVisibleError();
      setItems(response.items);
      setLocalSearchPreview(false);
    } catch (nextError) {
      remoteCompleted = true;
      if (requestId === searchSequenceRef.current && isPresentationReadCurrent()) {
        if (nextError instanceof OpcoApiError && (nextError.status === 401 || nextError.status === 403)) { setItems([]); setLocalSearchPreview(false); }
        setError(nextError instanceof Error ? nextError.message : "No fue posible buscar personas.");
        recordVisibleError({
          error: nextError,
          operation: "search",
        });
      }
    } finally {
      remoteCompleted = true;
      if (api.isAuthSessionCurrent(authGeneration)) finishSearchingRequest(requestId);
    }
  }, [
    calendar,
    applyAttendanceResponse,
    api,
    authGeneration,
    appView.config.repetitionPolicy,
    appView.config.observationFieldId,
    appView.config.sourceEntityTypeId,
    appView.config.statusFieldId,
    appView.config.targetEntityTypeId,
    appView.id,
    isPresentationReadCurrent,
    beginSearchingRequest,
    cacheAttendanceOnlineResponseInBackground,
    clearVisibleError,
    date,
    definitionCache,
    finishSearchingRequest,
    localInteractionReady,
    isOnline,
    ownerKey,
    recordVisibleError,
    appView.config.contextFieldIds,
    requiredContextMissing,
    selectedContractId,
    token,
  ]);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      if (!token || !selectedContractId) {
        setError((status === "authenticated" || status === "offline") && !isContractBootstrapPending ? "Selecciona un contrato antes de abrir asistencia." : null);
        setIsLoading(isContractBootstrapPending);
        return;
      }

      const requestId = beginLoadingRequest();

      let localReady = false;
      let localReason = "Abre esta experiencia con conexión para preparar los datos locales. Los registros y pendientes se conservan.";
      try {
        if (ownerKey) {
          const [prepared, sourceDefinition, sourceTelemetry] = await Promise.all([
            definitionCache.getAppViewDefinition(ownerKey, selectedContractId, appView.id),
            definitionCache.getEntityDefinition(selectedContractId, appView.config.sourceEntityTypeId),
            definitionCache.getSyncTelemetry({
              contractId: selectedContractId,
              entityTypeId: appView.config.sourceEntityTypeId,
              ownerKey,
            }),
          ]);

          if (!isMounted || !isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) {
            if (isMounted) finishLoadingRequest(requestId);
            return;
          }

          const sourceHydrated = hasSuccessfulHydration(sourceTelemetry);
          setPresentationDefinition(prepared && "subjectPresentation" in prepared.definition ? prepared.definition.subjectPresentation : undefined);
          setDaySearchComparison(prepared && "searchComparison" in prepared.definition ? prepared.definition.searchComparison : undefined);

          if (prepared?.definition.kind === "attendance" || prepared?.definition.kind === "state-update") {
            setWriteContract(prepared.definition.workflowWriteContract);
            setCaptureContract(prepared.definition.captureTime);
            setOperationalContract(prepared.definition.operationalDayContract);
            writeContractRequiredRef.current=Boolean(prepared.definition.workflowWriteContract || writePolicyConfigured);
          }
          if (prepared?.definition.kind === "attendance") {
            setStatuses(prepared.definition.statuses);
          }

          if (prepared?.definition.kind === "state-update") {
            setStatuses(attendanceStatusesFromStateFields(
              prepared.definition.stateFields,
              appView.config.statusFieldId,
              appView.config.defaultCheckInOptionId,
            ));
          }

          const restoredContexts = prepared?.definition.kind === "state-update"
            ? attendanceContextFieldsFromPreparedDefinition(prepared.definition.extraFields, appView.config.contextFieldIds ?? []) : [];
          setContextFields(restoredContexts);
          const contextsComplete = (appView.config.contextFieldIds ?? []).every(id => restoredContexts.some(field => field.id === id));
          localReady = Boolean(hasCompatibleLocalWorkflow({cached:prepared,ownerKey,contractId:selectedContractId,appView}) && sourceDefinition && sourceHydrated && contextsComplete);
          if (!contextsComplete) localReason = "La definición guardada no incluye todos los campos de contexto. Conéctate para prepararlos; los registros y pendientes se conservan.";
        }
      } catch (localError) {
        localReady = false;
        localReason = localError instanceof Error ? localError.message : "No fue posible leer la definición local. Los pendientes se conservan.";
      }
      if (isMounted && isAttendanceRequestCurrent(requestSequenceRef.current, requestId) && localReady) {
        setLocalInteractionScope(localInteractionBasis);
        finishLoadingRequest(requestId);
      }
      // Summary/history are secondary projections. A compatible prepared view
      // need not wait for them before searching or saving its own durable command.
      // Missing metadata still preserves the existing guarded load path.
      try {
        if (ownerKey) {
          const localDay = refreshLocalDayState(undefined, requestId);
          if (localReady) void localDay.catch(localError => {
            if (isMounted && isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) {
              localReady = false;
              localReason = localError instanceof Error ? localError.message : "No se pudo leer el historial local; los pendientes se conservan.";
              setLocalInteractionScope(null);
              setLocalSearchPreview(true);
              setError(localReason);
            }
          });
          else await localDay;
        }
      } catch (localError) {
        localReady = false;
        localReason = localError instanceof Error ? localError.message : "No fue posible leer el día guardado. Los pendientes se conservan.";
      }
      if (!isMounted || !isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) {
        if (isMounted) finishLoadingRequest(requestId);
        return;
      }
      setLocalInteractionScope(localReady ? localInteractionBasis : null);
      // A prepared local view becomes interactive before any network refresh.
      if (localReady) finishLoadingRequest(requestId);
      if (connectivityStatus !== "online") {
        setError(localReady ? null : localReason);
        finishLoadingRequest(requestId);
        return;
      }

      setError(null);
      setRefreshError(null);
      setSuccessMessage(null);

      try {
        const response = await api.getAttendanceWorkflow(token, selectedContractId, appView.id, { date });

        if (!isMounted || !isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) {
          return;
        }

        await cacheAttendanceOnlineResponse(response, { completeDay: true });
        if (!isMounted || !isAttendanceRequestCurrent(requestSequenceRef.current, requestId)) {
          return;
        }
        applyAttendanceResponse(response, { updateLatest: false });
        await refreshLocalDayState({
          latest: response.latest,
          totalRegistered: response.summary.totalRegistered,
        }, requestId);
        clearVisibleError();
      } catch (nextError) {
        if (isMounted && requestId === requestSequenceRef.current) {
          if (nextError instanceof OpcoNetworkError) {
            setError(localReady ? null : localReason);
            if (localReady) setRefreshError("No se pudo conectar con Opco. Se usan los datos guardados en este dispositivo; su vigencia no está verificada.");
          } else {
            if (nextError instanceof OpcoApiError && (nextError.status === 401 || nextError.status === 403)) {
              setLocalInteractionScope(null);
              clearPersonFlow();
              setLocalSearchPreview(true);
              // An explicit authorization rejection is not an offline permission grant.
              setContextFields([]);
              setWriteContract(undefined);
              setCaptureContract(undefined);
      setOperationalContract(undefined);
      if(calendar)eventCapturedAtRef.current=null;
            }
            setError(nextError instanceof Error ? nextError.message : "No fue posible cargar asistencia.");
          }
          recordVisibleError({
            error: nextError,
            operation: "load-day",
          });
        }
      } finally {
        if (isMounted) {
          finishLoadingRequest(requestId);
        }
      }
    }

    void load();

    return () => {
      isMounted = false;
    };
  }, [
    calendar,
    writePolicyConfigured,
    api,
    appView,
    authGeneration,
    clearPersonFlow,
    localInteractionBasis,
    appView.config.defaultCheckInOptionId,
    appView.config.contextFieldIds,
    appView.config.sourceEntityTypeId,
    appView.config.statusFieldId,
    appView.id,
    applyAttendanceResponse,
    beginLoadingRequest,
    cacheAttendanceOnlineResponse,
    clearVisibleError,
    connectivityStatus,
    date,
    definitionCache,
    finishLoadingRequest,
    isContractBootstrapPending,
    ownerKey,
    recordVisibleError,
    refreshLocalDayState,
    selectedContractId,
    status,
    token,
  ]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (!shouldSearchAttendancePeople(searchText)) {
        setItems([]);
        setIsSearching(false);
        return;
      }

      void searchPeople(normalizeAttendanceSearch(searchText), searchFieldId);
    }, ATTENDANCE_SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeoutId);
  }, [searchPeople, searchText, searchFieldId, searchReadId]);

  async function readRecordGroup(subjectRecordId: string): Promise<AttendanceGroupRead | null> {
      if (!ownerKey || !selectedContractId) throw Error("Selecciona un contrato antes de consultar el detalle.");
      const capturedScope = resolutionScope, revision = draftRevisionRef.current;
      const current = () => resolutionMountedRef.current && api.isAuthSessionCurrent(authGeneration) &&
          capturedScope === resolutionScopeRef.current && revision === draftRevisionRef.current;
      if (!current()) return null;
      let readDefinition = appView.config.subjectPresentation === undefined ? undefined : presentationDefinition;
      try {
      const local = await definitionCache.getAttendanceDailyRecords({ ownerKey, contractId: selectedContractId, appViewId: appView.id,
          targetEntityTypeId: appView.config.targetEntityTypeId, date, subjectRecordId,
          historyMode: attendanceHistoryMode(appView.config), uniqueness: "subject-date" });
      recordAttendanceLocalRead({ ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date, subjectRecordId },
          "group/local-read", local.flatMap(row => [row.localRecordId, ...(row.serverRecordId ? [row.serverRecordId] : [])]), undefined, local.length);
      if (!current()) return null;
      const subject = latest.find(item => item.person.id === subjectRecordId)?.person;
      const localItems = local.map(row => stateUpdateItemToAttendanceItem({ subject: subject ?? row.subject, current: {
          ...(row.captureTime ? { captureTime: row.captureTime as import("../../../lib/capture-time").CaptureTimeRead } : {}),
          ...(row.eventOccurredAt ? { eventOccurredAt: row.eventOccurredAt } : {}), recordId: row.serverRecordId ?? row.localRecordId,
          updatedAt: row.expectedUpdatedAt ?? row.updatedAt ?? "", stateValues: row.stateValues, extraValues: row.extraValues,
      } }, appView.config.statusFieldId, appView.config.observationFieldId, contextFields));
      let items = localItems, complete = false;
      if (isOnline && token) {
          const response = await api.getAttendanceWorkflow(token, selectedContractId, appView.id, { date, personRecordId: subjectRecordId });
          if (!current()) return null;
          if (response.appView.id !== appView.id || response.date !== date ||
              (response.repetitionPolicy ?? "ONE_PER_DAY") !== (appView.config.repetitionPolicy ?? "ONE_PER_DAY"))
              throw Error("La definición cambió. Vuelve a abrir la experiencia.");
          readDefinition = response.subjectPresentation;
          const remote = appView.config.repetitionPolicy && appView.config.repetitionPolicy !== "ONE_PER_DAY" ? response.dailyRecords : response.items;
          if (!Array.isArray(remote) || remote.some(row => row.person.id !== subjectRecordId))
              throw Error("La respuesta no acredita los registros de esta persona y fecha.");
          const pending = new Set(local.filter(row => row.syncStatus !== "synced").map(row => row.serverRecordId ?? row.localRecordId));
          items = [...remote.filter(row => !row.attendance || (!pending.has(row.attendance.recordId) &&
              !local.some(localRow => localRow.syncStatus !== "synced" && attendanceCreationMatchesPending(
                row.attendance!.creationCommand, {clientRequestId:localRow.clientRequestId,subjectRecordId:localRow.subject.id,date:localRow.date},
                {contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date},
                row.attendance!.recordId)))),
              ...localItems.filter((row, index) => local[index].syncStatus !== "synced")];
          complete = true;
      } else {
          complete = hasSuccessfulAttendanceDayHydration(await definitionCache.getAttendanceDaySnapshotHydration({ ownerKey,
              contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date }));
      }
      if (!current()) return null;
      if (appView.config.subjectPresentation !== undefined) {
          const people = await readAttendancePresentedSubjects(definitionCache, {ownerKey, contractId: selectedContractId,
              appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, sourceEntityTypeId: appView.config.sourceEntityTypeId, date}, items.map(item => item.person), appView.config.subjectPresentation, readDefinition);
          if (!current()) return null;
          items = items.map((item, index) => ({...item, person: people[index]}));
          setPresentationDefinition(readDefinition);
      }
      recordAttendanceLocalRead({ ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date, subjectRecordId },
          "group/returned", items.flatMap(item => item.attendance ? [item.attendance.recordId] : []), true);
      return { records: items.flatMap(item => item.attendance ? [{ ...item.attendance, person: item.person }] : []), complete, isCurrent: current };
      } catch (error) {
          if (!current()) return null;
          throw error;
      }
  }

  async function selectRepeatedPerson(item: AttendanceItem) {
    searchSequenceRef.current += 1;
      if (!api.isAuthSessionCurrent(authGeneration)) return;
      setTemporalNotice(null);
      ++draftRevisionRef.current;
      const scope = resolutionScope;
      const reading = personReadRef.current = { observationEdited: false };
      setPersonReadPending(true);
      confirmationSequenceRef.current++;
      eventCapturedAtRef.current = null;
      const selectedDate = calendar ? resolveOperationalDay(new Date(), calendar).date : date;
      if (calendar) { registrationReadDateRef.current = null; setPersonRecordDate(null); }
      setEditingTarget(null);
      setRepeatWarning(null);
      setPersonRecords([]);
      setSelectedItem({ ...item, attendance: null });
      setError(null);
      setConflict(null);
      // Observation/context edits do not retire an identity read. Another person,
      // edit, scope or session does; never let its finally clear a newer read.
      const current = () => resolutionMountedRef.current && api.isAuthSessionCurrent(authGeneration) && resolutionScopeRef.current === scope && personReadRef.current === reading;
      // New append captures use the already displayed local day for information.
      // Only evaluation of WITH_WARNING needs a fresh scoped read at registration;
      // MULTIPLE has no repetition check. Calendar/edit identity reads stay guarded.
      if (localInteractionReady && !calendar && appView.config.repetitionPolicy && appView.config.repetitionPolicy !== "ONE_PER_DAY") {
          personReadRef.current = null;
          setPersonReadPending(false);
          setLocalSearchPreview(false);
          return;
      }
      try {
          if (!ownerKey || !selectedContractId)
              return;
          const local = await definitionCache.getAttendanceDailyRecords({ ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date: selectedDate, subjectRecordId: item.person.id });
          recordAttendanceLocalRead({ ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date: selectedDate, subjectRecordId: item.person.id },
              "person/local-read", local.flatMap(row => [row.localRecordId, ...(row.serverRecordId ? [row.serverRecordId] : [])]), current(), local.length);
          if (!current())
              return;
          let records: AttendanceItem[] = local.map(r => stateUpdateItemToAttendanceItem({ subject: item.person, current: { ...(r.captureTime ? {captureTime:r.captureTime as import("../../../lib/capture-time").CaptureTimeRead}:{}), ...(r.eventOccurredAt ? { eventOccurredAt: r.eventOccurredAt } : {}), recordId: r.serverRecordId ?? r.localRecordId, updatedAt: r.updatedAt ?? "", stateValues: r.stateValues, extraValues: r.extraValues } }, appView.config.statusFieldId, appView.config.observationFieldId, contextFields));
          if (isOnline && token && !localInteractionReady) {
              const response = await api.getAttendanceWorkflow(token, selectedContractId, appView.id, { date: selectedDate, personRecordId: item.person.id });
              if (!current())
                  return;
              if (response.appView.id !== appView.id || response.date !== selectedDate || (response.repetitionPolicy ?? "ONE_PER_DAY") !== (appView.config.repetitionPolicy ?? "ONE_PER_DAY"))
                  throw Error("La política cambió. Vuelve a abrir la experiencia.");
              setLocalSearchPreview(false);
              applyAttendanceResponse(response, calendar ? { updateLatest: false, updateSummary: false } : {});
              const remote = appView.config.repetitionPolicy && appView.config.repetitionPolicy !== "ONE_PER_DAY"
                ? response.dailyRecords ?? [] : response.items.filter(item => item.attendance);
              const remoteIds = new Set(remote.map(r => r.attendance?.recordId));
              if (calendar) {
                  const pendingIds = new Set(local.filter(row => row.syncStatus !== "synced").map(row => row.serverRecordId ?? row.localRecordId));
                  records = [...records.filter(row => pendingIds.has(row.attendance?.recordId ?? "")),
                      ...remote.filter(row => !pendingIds.has(row.attendance?.recordId ?? ""))];
                  await cacheAttendanceRemoteSnapshot({ appViewId: appView.id, config: appView.config, contractId: selectedContractId, ownerKey, response, snapshotComplete: false, store: definitionCache });
                  if (!current()) return;
              } else records = [...remote, ...records.filter(r => !remoteIds.has(r.attendance?.recordId))];
          }
          recordAttendanceLocalRead({ ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date: selectedDate, subjectRecordId: item.person.id },
              "person/returned", records.flatMap(row => row.attendance ? [row.attendance.recordId] : []), current());
          if (current()) {
              if (!isOnline || localInteractionReady) setLocalSearchPreview(false);
              if (calendar) {
                  if (resolveOperationalDay(new Date(), calendar).date !== selectedDate) {
                      clearPersonFlow();
                      setTemporalNotice("Cambió el día operativo de registro. Selecciona nuevamente la persona; no se guardó una intención.");
                      return;
                  }
                  registrationReadDateRef.current = selectedDate;
                  setPersonRecordDate(selectedDate);
                  if (!appView.config.repetitionPolicy || appView.config.repetitionPolicy === "ONE_PER_DAY") {
                      const selected = records[0] ?? { ...item, attendance: null };
                      setSelectedItem(selected);
                      setContextValues(current => current === contextValues ? attendanceEditContextValues(contextFields, selected, contextValues) : current);
                      setObservation(current => !reading.observationEdited && current === observation ? selected.attendance?.observation ?? "" : current);
                  }
              }
              setPersonRecords(records);
          }
      }
      catch (error) {
          if (current())
              setError(error instanceof Error ? error.message : "No fue posible cargar los registros diarios.");
      }
      finally {
          if (current()) {
              personReadRef.current = null;
              setPersonReadPending(false);
          }
      }
  }

  async function editRepeatedRecord(item: AttendanceItem, recordDate = date) {
      if (!item.attendance || !ownerKey || !selectedContractId || saveInFlightRef.current || !api.isAuthSessionCurrent(authGeneration))
          return;
      setTemporalNotice(null);
      personReadRef.current = null;
      setPersonReadPending(false);
      const revision = ++draftRevisionRef.current, scope = resolutionScope;
      const current = () => resolutionMountedRef.current && api.isAuthSessionCurrent(authGeneration) &&
          scope === resolutionScopeRef.current && revision === draftRevisionRef.current;
      let readDefinition = appView.config.subjectPresentation === undefined ? undefined : presentationDefinition;
      confirmationSequenceRef.current++;
      setRepeatWarning(null);
      try {
          let cached = await definitionCache.getCachedRecord({ ownerKey, contractId: selectedContractId, appViewId: appView.id, date: recordDate, entityTypeId: appView.config.targetEntityTypeId, recordId: item.attendance!.recordId });
          if (!current())
              return;
          if (isOnline && token && (!cached || (cached.syncStatus === "synced" && (!localInteractionReady || Boolean(calendar))))) {
              const response = await api.getAttendanceWorkflow(token, selectedContractId, appView.id, { date: recordDate, personRecordId: item.person.id });
              if (!current())
                  return;
              if (response.appView.id !== appView.id || response.date !== recordDate || (response.repetitionPolicy ?? "ONE_PER_DAY") !== (appView.config.repetitionPolicy ?? "ONE_PER_DAY"))
                  throw Error("La definición cambió. Vuelve a abrir la experiencia.");
              readDefinition = response.subjectPresentation;
              const candidates = appView.config.repetitionPolicy && appView.config.repetitionPolicy !== "ONE_PER_DAY" ? response.dailyRecords : response.items;
              if (!Array.isArray(candidates))
                  throw Error("La respuesta no incluyó los registros de esta persona y fecha. No se eligió otro registro.");
              // Recent OPFS rows keep their local identity, including after ACK. The
              // server lookup must use the accredited alias of that same row.
              const selectedServerId = cached?.serverId ?? item.attendance!.recordId;
              const matches = candidates.filter(r => r.person.id === item.person.id && r.attendance?.recordId === selectedServerId);
              if (matches.length !== 1) {
                  if (matches.length > 1) throw Error("La respuesta repite el registro seleccionado. No se eligió otro registro.");
                  // Diagnose only this exact ID. This read never supplies a substitute
                  // row; Core retains its explicit missing/permission errors.
                  await api.getEntityRecord(token, selectedContractId, appView.config.targetEntityTypeId, selectedServerId);
                  throw Error("El registro existe, pero ya no aparece en esta persona o fecha. Actualiza la experiencia; no se eligió otro registro.");
              }
              const selected = matches[0];
              item = selected;
              await cacheAttendanceRemoteSnapshot({ appViewId: appView.id, config: appView.config, contractId: selectedContractId, ownerKey, response: { ...response, items: [selected], latest: [] }, snapshotComplete: false, store: definitionCache });
              if (!current())
                  return;
          }
          cached = await definitionCache.getCachedRecord({ ownerKey, contractId: selectedContractId, appViewId: appView.id, date: recordDate, entityTypeId: appView.config.targetEntityTypeId, recordId: item.attendance!.recordId });
          if (!current())
              return;
          if (!cached)
              throw Error(isOnline ? "No se pudo preparar la copia local del registro seleccionado. Vuelve a abrir la experiencia antes de editarlo." : "Este registro no está disponible para editar sin conexión.");
          if (cached && ((localInteractionReady && !calendar) || !isOnline || cached.syncStatus !== "synced")) {
              const selected = normalizeStateUpdateRecord(cached);
              item = stateUpdateItemToAttendanceItem({ subject: selected.subject, current: { ...(selected.captureTime ? {captureTime:selected.captureTime as import("../../../lib/capture-time").CaptureTimeRead}:{}), ...(selected.eventOccurredAt ? { eventOccurredAt: selected.eventOccurredAt } : {}), recordId: cached.serverId ?? cached.localId, updatedAt: selected.expectedUpdatedAt ?? selected.updatedAt ?? item.attendance!.updatedAt, stateValues: selected.stateValues, extraValues: selected.extraValues } }, appView.config.statusFieldId, appView.config.observationFieldId, contextFields);
          }
          if (appView.config.subjectPresentation !== undefined) {
              const person = await readAttendancePresentedSubject(definitionCache, {ownerKey, contractId: selectedContractId,
                  appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, sourceEntityTypeId: appView.config.sourceEntityTypeId, date: recordDate}, item.person, appView.config.subjectPresentation, readDefinition);
              if (!current()) return;
              item = {...item, person};
              setPresentationDefinition(readDefinition);
          }
          if (calendar) { editingDateRef.current = recordDate; setPersonRecordDate(recordDate); }
          setEditingTarget(!appView.config.repetitionPolicy || appView.config.repetitionPolicy === "ONE_PER_DAY" ? {} : { targetLocalRecordId: cached.localId, ...(cached.serverId ? { targetRecordId: cached.serverId } : {
              ...(typeof cached.values.eventOccurredAt === "string" ? { eventOccurredAt: cached.values.eventOccurredAt } : {}),
              ...(cached.values.repetitionAcknowledged === true ? { repetitionAcknowledged: true as const } : {}),
          }) });
          setLocalSearchPreview(false);
          setSelectedItem(item);
          setContextValues(attendanceEditContextValues(contextFields, item, contextValues));
          setObservation(item.attendance!.observation ?? "");
          setConflict(null);
          setError(null);
      }
      catch (error) {
          if (current())
              setError(error instanceof Error ? error.message : "No fue posible editar el registro.");
      }
  }

  function finalizeTemporalEntry(entry:AttendanceBatchEntry,editing:boolean,instant=new Date().toISOString(), recordDate = date) {
    try {
      const result=finalizeAttendanceDay(entry,{calendar,contract:operationalContract,date:recordDate,mode:"AUTO",editing,instant:editing?instant:eventCapturedAtRef.current??instant,statuses});
      if(result.notice)setTemporalNotice(result.notice);else setTemporalNotice(null);
      if(!editing&&result.entry.eventOccurredAt)eventCapturedAtRef.current=result.entry.eventOccurredAt;
      return result;
    } catch(error){setTemporalNotice(error instanceof Error?error.message:"Revisa el calendario preparado.");return null;}
  }

  async function saveRepeatedStatus(status: AttendanceStatusOption) {
      if (personReadPending || localSearchPreview) return;
      if (confirmationBasis !== confirmationBasisRef.current)
          return;
      if (!selectedItem || !ownerKey || !selectedContractId || isSaving || saveInFlightRef.current || repeatCheckingRef.current || repeatWarning)
          return;
      setTemporalNotice(null);
      const errors = attendanceContextValidationErrors(contextFields, contextValues);
      if (errors.length) {
          setContextErrors(Object.fromEntries(errors.map(e => [e.fieldId, e.message])));
          return;
      }
      const scope = resolutionScope, revision = draftRevisionRef.current, generation = ++confirmationSequenceRef.current;
      const current = () => resolutionMountedRef.current && resolutionScopeRef.current === scope && draftRevisionRef.current === revision && confirmationSequenceRef.current === generation;
      let writeMetadata;
      let automatic:CaptureTimeCommand|undefined;
      try {
          writeMetadata = captureWorkflowWriteCommand(writeContract, writeContractRequiredRef.current);
          automatic = appView.config.captureTime ? captureTimeCommand(appView.config.captureTime,captureContract) : undefined;
      }
      catch (error) {
          setError(error instanceof Error ? error.message : "La autorización requiere revisión.");
          return;
      }
      const confirmationInstant = (automatic || calendar) && !editingTarget ? eventCapturedAtRef.current ?? new Date().toISOString() : undefined;
      const registrationDate = calendar && confirmationInstant ? resolveOperationalDay(confirmationInstant, calendar).date : date;
      if (calendar && !editingTarget && registrationReadDateRef.current === null) {
          setTemporalNotice("La fecha de registro aún no está comprobada. Vuelve a seleccionar la persona para consultar sus registros; el borrador se conserva.");
          return;
      }
      if (calendar && !editingTarget && registrationReadDateRef.current !== registrationDate) {
          clearPersonFlow();
          setTemporalNotice("Cambió el día operativo de registro. Selecciona nuevamente la persona; no se guardó una intención.");
          return;
      }
      let entry: AttendanceBatchEntry = { ...writeMetadata, ...(automatic?{captureTime:automatic}:{}), ...(!editingTarget && !automatic && !calendar ? { eventOccurredAt: eventCapturedAtRef.current ?? (eventCapturedAtRef.current = new Date().toISOString()) } : {}), repetitionPolicy: appView.config.repetitionPolicy as AttendanceRepetitionPolicy, ...editingTarget, personRecordId: selectedItem.person.id, statusOptionId: status.optionId, contextValues: { ...contextValues }, ...(supportsObservation ? { observation } : {}) };
      if (calendar && editingTarget) { const final=finalizeTemporalEntry(entry,true,undefined,editingDateRef.current ?? date);if(!final)return;entry=final.entry; }
      if (editingTarget) {
          if (editingTarget.targetRecordId && selectedItem.attendance) {
              setConflict({ result: "CONFLICT", personRecordId: entry.personRecordId, personName: selectedItem.person.displayName, existing: selectedItem.attendance, requested: { statusOptionId: status.optionId, statusLabel: status.label }, confirmedEntry: entry, confirmationScope: scope, confirmationAttemptId: generation, confirmationRevision: revision, confirmationDraftKey: attendanceCommandKey(scope, appView.config, contextFields, entry) });
              return;
          }
          // Editing an unsent creation updates its original intention, never authorizes
          // another event. Preserve its existing acknowledgement and captured instant.
          if (appView.config.repetitionPolicy === "MULTIPLE_WITH_WARNING" && !entry.repetitionAcknowledged) {
              setError("Este registro pendiente requiere revisar la confirmación de su intención original antes de editarlo.");
              return;
          }
          if (calendar) await saveEntry(entry, editingDateRef.current ?? date);
          else await saveEntry(entry);
          return;
      }
      if (appView.config.repetitionPolicy !== "MULTIPLE_WITH_WARNING") {
          const final=calendar?finalizeTemporalEntry(entry,false,confirmationInstant):automatic && !editingTarget ? {...entry,eventOccurredAt:eventCapturedAtRef.current ?? (eventCapturedAtRef.current=confirmationInstant!)}:entry;
          if(final) { if ("entry" in final) await saveEntry(final.entry, final.date, final.notice); else await saveEntry(final); }
          return;
      }
      repeatCheckingRef.current = true;
      setRepeatChecking(true);
      try {
          const local = await definitionCache.getAttendanceDailyRecords({ ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date: registrationDate, subjectRecordId: entry.personRecordId });
          if (!current())
              return;
          let remoteCount: number | undefined;
          if (isOnline && !localInteractionReady) {
              if (!token)
                  throw Error("La sesión todavía no permite comprobar los registros.");
              const response = await api.getAttendanceWorkflow(token, selectedContractId, appView.id, { date: registrationDate, personRecordId: entry.personRecordId });
              if (!current())
                  return;
              if (response.appView.id !== appView.id || response.date !== registrationDate || response.repetitionPolicy !== entry.repetitionPolicy || calendar && response.operationalDayContract?.calendarKey!==calendarKey)
                  throw Error("La política cambió. Vuelve a abrir la experiencia.");
              remoteCount = response.items.find(i => i.person.id === entry.personRecordId)?.dailyRecordCount;
              if (remoteCount === undefined)
                  throw Error("El servidor no confirmó el conteo diario.");
          }
          if (calendar && resolveOperationalDay(new Date(), calendar).date !== registrationDate) {
              clearPersonFlow();
              setTemporalNotice("Cambió el día operativo de registro. Selecciona nuevamente la persona para comprobar sus registros; no se guardó una intención.");
              return;
          }
          const count = attendanceDailyCount(local, remoteCount);
          if (remoteCount === undefined || count > 0 || local.length > 0) {
              const band = calendar?.bands.length ? attendanceRegistrationBand(calendar, new Date().toISOString(), statuses) : null;
              setRepeatWarning({ entry: band ? { ...entry, statusOptionId: band.optionId } : entry, localCount: local.length, remoteCount, scope, revision, generation, ...(calendar ? { registrationDate } : {}), ...(band ? { registrationBandOptionId: band.optionId } : {}) });
              return;
          }
          const final=calendar?finalizeTemporalEntry(entry,false,confirmationInstant):automatic ? {...entry,eventOccurredAt:eventCapturedAtRef.current ?? (eventCapturedAtRef.current=confirmationInstant!)}:entry;
          if(final) { if ("entry" in final) await saveEntry(final.entry, final.date, final.notice); else await saveEntry(final); }
      }
      catch (error) {
          if (current())
              setError(error instanceof Error ? error.message : "No fue posible comprobar los registros diarios.");
      }
      finally {
          repeatCheckingRef.current = false;
          setRepeatChecking(false);
      }
  }

  function cancelRepeatedRecord() { confirmationSequenceRef.current++; eventCapturedAtRef.current = null; setRepeatWarning(null); setTemporalNotice(null); }

  async function confirmRepeatedRecord() {
      const warning = repeatWarning;
      if (!warning || saveInFlightRef.current)
          return;
      if (!resolutionMountedRef.current || warning.scope !== resolutionScopeRef.current || warning.revision !== draftRevisionRef.current || warning.generation !== confirmationSequenceRef.current) {
          setRepeatWarning(null);
          return;
      }
      const confirmationInstant = calendar ? new Date().toISOString() : undefined;
      if (calendar && warning.registrationDate && resolveOperationalDay(confirmationInstant!, calendar).date !== warning.registrationDate) {
          cancelRepeatedRecord();
          clearPersonFlow();
          setTemporalNotice("Cambió el día operativo de registro. Selecciona nuevamente la persona para comprobar sus registros y confirmar; no se guardó una intención.");
          return;
      }
      if (calendar?.bands.length) {
          try {
              const band = attendanceRegistrationBand(calendar, confirmationInstant!, statuses)!;
              if (warning.registrationBandOptionId !== band.optionId) {
                  setRepeatWarning({ ...warning, entry: { ...warning.entry, statusOptionId: band.optionId }, registrationBandOptionId: band.optionId });
                  setTemporalNotice("Cambió la franja de registro. Revisa la información actualizada y confirma nuevamente; todavía no se guardó una intención.");
                  return;
              }
          } catch (error) {
              cancelRepeatedRecord();
              setTemporalNotice(error instanceof Error ? error.message : "No se pudo comprobar la franja vigente.");
              return;
          }
      }
      setRepeatWarning(null);
      const final=calendar?finalizeTemporalEntry(warning.entry,false,confirmationInstant):{...warning.entry,...(warning.entry.captureTime?{eventOccurredAt:eventCapturedAtRef.current??(eventCapturedAtRef.current=new Date().toISOString())}:{})};
      if(final) {
          if ("entry" in final) await saveEntry({ ...final.entry, repetitionAcknowledged: true }, final.date, final.notice);
          else await saveEntry({ ...final, repetitionAcknowledged: true });
      }
  }

  async function selectPerson(item: AttendanceItem) {
    searchSequenceRef.current += 1;
    if (calendar || appView.config.repetitionPolicy && appView.config.repetitionPolicy!=="ONE_PER_DAY") return selectRepeatedPerson(item);
    const requestId = ++requestSequenceRef.current;
    const revision = ++draftRevisionRef.current;
    const requestedScope = resolutionScope;
    setConfirmationError(null);
    setResolutionFeedback(null);
    let restoredContext;
    try {
      restoredContext = attendanceEditContextValues(contextFields, item, contextValues);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "No fue posible restaurar el contexto. Los valores conservados requieren revisión.");
      return;
    }
    setSelectedItem(item);
    setContextValues(restoredContext);
    setObservation(item.attendance?.observation ?? "");
    setObservationExpanded(false);
    setConflict(null);
    setError(null);
    setRefreshError(null);
    setSuccessMessage(null);

    if (!isOnline || localInteractionReady) {
      setLocalSearchPreview(false);
      return;
    }

    if (!token || !selectedContractId) {
      return;
    }

    try {
      const response = await api.getAttendanceWorkflow(token, selectedContractId, appView.id, {
        date,
        personRecordId: item.person.id,
      });

      if (!resolutionMountedRef.current || requestedScope !== resolutionScopeRef.current || requestId !== requestSequenceRef.current || revision !== draftRevisionRef.current) {
        return;
      }

      const restoredContext = attendanceEditContextValues(response.contextFields ?? contextFields, response.items[0] ?? item, contextValues);
      setLocalSearchPreview(false);
      applyAttendanceResponse(response);
      clearVisibleError();
      setSelectedItem(response.items[0] ?? item);
      setContextValues(restoredContext);
      setObservation(response.items[0]?.attendance?.observation ?? "");
    } catch (nextError) {
      if (resolutionMountedRef.current && requestedScope === resolutionScopeRef.current && requestId === requestSequenceRef.current && revision === draftRevisionRef.current) {
        setError(nextError instanceof Error ? nextError.message : "No fue posible cargar la persona.");
        recordVisibleError({
          error: nextError,
          operation: "source-load",
        });
      }
    }
  }

  async function saveStatus(status: AttendanceStatusOption) {
    if (personReadPending || localSearchPreview) return;
    if (appView.config.repetitionPolicy && appView.config.repetitionPolicy!=="ONE_PER_DAY") return saveRepeatedStatus(status);
    if (!selectedContractId || !selectedItem || isSaving || saveInFlightRef.current) {
      return;
    }
    setTemporalNotice(null);

    const validationErrors = attendanceContextValidationErrors(contextFields, contextValues);
    if (validationErrors.length > 0) {
      setContextErrors(Object.fromEntries(validationErrors.map((item) => [item.fieldId, item.message])));
      return;
    }

    const confirmationInstant = calendar ? eventCapturedAtRef.current ?? new Date().toISOString() : undefined;
    const registrationDate = calendar ? resolveOperationalDay(confirmationInstant!, calendar).date : date;
    if (calendar && !editingTarget && registrationReadDateRef.current === null) {
      setTemporalNotice("La fecha de registro aún no está comprobada. Vuelve a seleccionar la persona para consultar sus registros; el borrador se conserva.");
      return;
    }
    if (calendar && !editingTarget && registrationReadDateRef.current !== registrationDate) {
      clearPersonFlow();
      setTemporalNotice("Cambió el día operativo de registro. Selecciona nuevamente la persona; no se guardó una intención.");
      return;
    }
    let writeDate = calendar && editingTarget ? editingDateRef.current ?? date : registrationDate;
    let writeMetadata;
    try { writeMetadata={...captureWorkflowWriteCommand(writeContract,writeContractRequiredRef.current),...(appView.config.captureTime?{captureTime:captureTimeCommand(appView.config.captureTime,captureContract)}:{})}; }
    catch(error) { setError(error instanceof Error ? error.message : "Actualiza la experiencia antes de guardar.");return; }
    let entry: AttendanceBatchEntry = {
      ...writeMetadata,
      ...(calendar && editingTarget ? editingTarget : {}),
      ...(appView.config.captureTime && !selectedItem.attendance ? {eventOccurredAt:eventCapturedAtRef.current ?? (eventCapturedAtRef.current=confirmationInstant ?? new Date().toISOString())}:{}),
      contextValues: { ...contextValues },
      observation: supportsObservation ? observation : undefined,
      personRecordId: selectedItem.person.id,
      statusOptionId: status.optionId,
    };
    let confirmationNotice: string | null = null;
    if(calendar){const final=finalizeTemporalEntry(entry,!!selectedItem.attendance,confirmationInstant,writeDate);if(!final)return;entry=final.entry;writeDate=final.date;confirmationNotice=final.notice;}
    const existing = selectedItem.attendance;
    const revision = draftRevisionRef.current;
    const confirmationAttemptId = ++confirmationSequenceRef.current;
    const confirmationScope = resolutionScope;
    const isConfirmationCurrent = () => resolutionMountedRef.current &&
      confirmationAttemptId === confirmationSequenceRef.current &&
      confirmationScope === resolutionScopeRef.current && revision === draftRevisionRef.current;
    if (!isOnline && ownerKey && existing) {
      // Retire older subject GETs, without making later reads own this confirmation.
      requestSequenceRef.current += 1;
      searchSequenceRef.current += 1;
      let cached;
      try {
        cached = await definitionCache.getCachedRecord({ ownerKey, contractId: selectedContractId, appViewId: appView.id, date: writeDate,
          entityTypeId: appView.config.targetEntityTypeId, recordId: existing.recordId });
      } catch (nextError) {
        if (isConfirmationCurrent()) {
          setError(nextError instanceof Error ? nextError.message : "No fue posible comprobar la asistencia local.");
          recordVisibleError({ error: nextError, operation: "save" });
        }
        return;
      }
      if (!isConfirmationCurrent()) return;
      const operation = cached?.serverId && cached.syncStatus === "pending_update"
        ? (await definitionCache.listPendingStateUpdateOperations(ownerKey)).map((item) => ({ ...item, payload: item.payload as OfflineStateUpdatePayload })).find((item) =>
            item.localRecordId === cached.localId && item.serverRecordId === cached.serverId &&
            item.contractId === selectedContractId && item.entityTypeId === appView.config.targetEntityTypeId &&
            item.payload.appViewId === appView.id && item.payload.subjectRecordId === entry.personRecordId && item.payload.date === writeDate)
        : undefined;
      if (!isConfirmationCurrent()) return;
      const confirmedPending = operation?.payload.overwrite === true && operation.payload.expectedUpdatedAt;
      const sameConfirmedIntent = confirmedPending && stateUpdateIntentsEqual(operation.payload, {
        ...operation.payload,
        stateValues: buildOfflineStateValues(attendanceStateFields(statuses, appView.config), [{ fieldId: appView.config.statusFieldId, optionId: entry.statusOptionId }]),
        extraValues: attendanceEntryExtraValues(entry, appView.config, contextFields),
      });
      if (sameConfirmedIntent) {
        if (calendar) await saveEntry({ ...entry, expectedUpdatedAt: operation.payload.expectedUpdatedAt! }, writeDate);
        else await saveEntry({ ...entry, expectedUpdatedAt: operation.payload.expectedUpdatedAt! });
        return;
      }
      // Only a synced remote snapshot can authorize a new offline replacement.
      // Pending/failed/conflict intents retain their existing explicit resolution path.
      if (((cached?.syncStatus === "synced" && attendanceContentChanged(appView.config, contextFields, selectedItem, entry)) || confirmedPending) && cached?.serverId && cached.remoteUpdatedAt === existing.updatedAt &&
          cached.values.appViewId === appView.id && cached.values.subjectRecordId === entry.personRecordId &&
          cached.values.date === writeDate) {
        setConflict({ result: "CONFLICT", personRecordId: entry.personRecordId,
          personName: selectedItem.person.displayName, existing: { ...existing, updatedAt: confirmedPending ? operation!.payload.expectedUpdatedAt! : existing.updatedAt },
          writeDate: calendar ? writeDate : undefined,
          requested: { statusOptionId: status.optionId, statusLabel: status.label },
          confirmationScope, confirmationAttemptId, confirmedEntry: copyAttendanceEntry(entry),
          confirmationDraftKey: attendanceCommandKey(confirmationScope, appView.config, contextFields, entry), confirmationRevision: revision });
        setConfirmationError(null);
        return;
      }
    }
    if (calendar) await saveEntry(entry, writeDate, confirmationNotice);
    else await saveEntry(entry);
  }

  async function confirmConflict() {
    if (!conflict || isSaving || saveInFlightRef.current) return;
    const captured = conflict.confirmedEntry;
    if (!captured || !selectedItem || !conflict.confirmationScope || !conflict.confirmationDraftKey ||
        !resolutionMountedRef.current || conflict.confirmationScope !== resolutionScopeRef.current ||
        conflict.confirmationAttemptId !== confirmationSequenceRef.current ||
        conflict.confirmationRevision !== draftRevisionRef.current || captured.personRecordId !== selectedItem.person.id) {
      setConflict(null);
      setConfirmationError(null);
      setError("El formulario cambió. Revisa los datos y vuelve a guardar para confirmar ese cambio.");
      return;
    }
    const validationErrors = attendanceContextValidationErrors(contextFields, contextValues);
    if (validationErrors.length > 0) {
      setContextErrors(Object.fromEntries(validationErrors.map(item => [item.fieldId, item.message])));
      setConfirmationError("Revisa los campos de contexto antes de confirmar.");
      return;
    }
    if (conflict.confirmationDraftKey !== attendanceCommandKey(resolutionScope, appView.config, contextFields, {
      ...captured, contextValues, observation: supportsObservation ? observation : undefined,
    })) {
      setConflict(null);
      setError("El formulario cambió. Revisa los datos y vuelve a guardar para confirmar ese cambio.");
      return;
    }
    setConfirmationError(null);
    const entry = { ...copyAttendanceEntry(captured), ...(calendar && captured.operationalDay ? {operationalDay:{...captured.operationalDay,mode:"PRESERVE" as const}} : {}), expectedUpdatedAt: conflict.existing.updatedAt, overwrite: true };
    if (calendar) await saveEntry(entry, conflict.writeDate ?? editingDateRef.current ?? date);
    else await saveEntry(entry);
  }

  function observeAttendanceIntentDelivery(
    intent: { localRecordId: string; clientRequestId?: string | null },
    writeDate: string,
    committedRevision: number,
    confirmationNotice?: string | null,
  ) {
    if (!isOnline || !ownerKey || !selectedContractId || !intent.clientRequestId) return;
    const scope = resolutionScope;
    const generation = authGeneration;
    const current = () => resolutionMountedRef.current && api.isAuthSessionCurrent(generation) && resolutionScopeRef.current === scope;
    if (!current()) return;
    const key = JSON.stringify([ownerKey, selectedContractId, appView.id, writeDate, intent.localRecordId, intent.clientRequestId]);
    if (deliveryObserversRef.current.has(key)) return;
    const controller = new AbortController();
    deliveryObserversRef.current.set(key, controller);
    deliveryAbortRef.current = controller;
    const draftCurrent = () => current() && draftRevisionRef.current === committedRevision;
    return awaitAttendanceDelivery({
      sync: () => syncPendingRecords(),
      readOutcome: () => definitionCache.getStateUpdateResolutionOutcome({ ownerKey, contractId: selectedContractId, appViewId: appView.id,
        targetEntityTypeId: appView.config.targetEntityTypeId, date: writeDate, localRecordId: intent.localRecordId, clientRequestId: intent.clientRequestId! }),
      subscribe: listener => subscribeLocalDatabaseCacheChanges(listener, { ownerKey, contractId: selectedContractId, kinds: ["sync"] }),
      signal: controller.signal,
    }).then(({ delivery, syncFailure }) => {
      if (!current()) return;
      if (draftCurrent()) {
        if (delivery === "confirmed") {
          if (confirmationNotice) setTemporalNotice(savedAttendanceBandNotice(confirmationNotice, "server-confirmed"));
          reportWriteFeedback({ appViewId: appView.id, appViewTitle: appView.name, contractId: selectedContractId, kind: "server-confirmed", ownerKey });
        } else if (delivery !== "pending") {
          setError(stateUpdateResolutionFeedback(delivery).message);
        } else if (syncFailure) {
          setRefreshError("El registro sigue guardado localmente y pendiente de sincronización.");
        }
      }
      void Promise.resolve().then(() => refreshLocalDayState(undefined, undefined, current)).catch(() => {
        if (current()) setRefreshError("No se pudo actualizar la lista. El retiro guardado se conserva.");
      });
    }).catch(error => {
      if (draftCurrent() && !controller.signal.aborted) {
        setRefreshError("No se pudo comprobar la confirmación. El registro local se conserva.");
        recordVisibleError({ error, operation: "sync" });
      }
    }).finally(() => {
      if (deliveryObserversRef.current.get(key) === controller) deliveryObserversRef.current.delete(key);
      if (deliveryAbortRef.current === controller) deliveryAbortRef.current = null;
    });
  }

  async function saveEntry(entry: AttendanceBatchEntry, writeDate = date, confirmationNotice?: string | null) {
    if (localSearchPreview || !api.isAuthSessionCurrent(authGeneration) || !selectedContractId || !selectedItem || !ownerKey || isSaving || saveInFlightRef.current || entry.personRecordId !== selectedItem.person.id) {
      return;
    }

    const requestedScope = resolutionScope;
    const action = { generation: authGeneration, scope: requestedScope };
    const ownsAction = () => saveInFlightRef.current === action;
    const currentScope = () => api.isAuthSessionCurrent(action.generation) && resolutionMountedRef.current && resolutionScopeRef.current === requestedScope;
    const revision = draftRevisionRef.current;
    const confirmationAttemptId = confirmationSequenceRef.current;
    const isCurrent = () => currentScope() && ownsAction() &&
      draftRevisionRef.current === revision && confirmationSequenceRef.current === confirmationAttemptId;
    const capturedEntry = copyAttendanceEntry(entry);
    let wireEntry: ReturnType<typeof attendanceEntryToStateUpdateEntry>;
    try { wireEntry = attendanceEntryToStateUpdateEntry(capturedEntry, appView.config, contextFields); }
    catch (error) {
      const message = error instanceof Error ? error.message : "Revisa los campos de la asistencia.";
      setError(message);
      if (conflict) setConfirmationError(message);
      return;
    }
    const commandKey = attendanceAttemptKey(requestedScope, { date: writeDate, ...wireEntry });
    if (!isOnline && onlineAttemptsRef.current.get(commandKey)?.uncertain) {
      const message = "No se conoce el resultado del envío anterior. Reconecta para comprobar o reintentar la misma operación.";
      setError(message);
      if (conflict) setConfirmationError(message);
      return;
    }
    const focusTicket = captureFocus.arm();
    saveInFlightRef.current = action;
    setIsSaving(true);
    setError(null);
    setRefreshError(null);
    setSuccessMessage(null);

    let directAttempt: { clientRequestId: string; uncertain: boolean } | undefined;
    try {
      if (isOnline && !localInteractionReady && (!entry.repetitionPolicy || entry.repetitionPolicy === "ONE_PER_DAY") && !entry.overwrite) {
        const local = await definitionCache.getAttendanceDailyRecords({ ownerKey, contractId: selectedContractId, appViewId: appView.id,
          targetEntityTypeId: appView.config.targetEntityTypeId, date: writeDate, subjectRecordId: entry.personRecordId });
        if (!isCurrent()) return;
        if (local.some(record => record.syncStatus !== "synced")) {
          throw Error("Esta persona ya tiene una intención pendiente para ese día. Espera su resultado o resuelve su incidencia antes de cambiarla.");
        }
      }
      if ((localInteractionReady && !calendar && !onlineAttemptsRef.current.get(commandKey)?.uncertain) || (!selectedItem.attendance && !entry.targetRecordId && !onlineAttemptsRef.current.get(commandKey)?.uncertain) || isOperationalFact(appView.config) || entry.operationalDay || entry.captureTime || !isOnline || (entry.repetitionPolicy && entry.repetitionPolicy!=="ONE_PER_DAY") || (entry.targetLocalRecordId && !entry.targetRecordId)) {
        const extraValues = attendanceEntryExtraValues(entry, appView.config, contextFields);
        let selectedLocalIntentId:string|undefined;
        let expectedUpdatedAt = entry.targetLocalRecordId && !entry.targetRecordId ? null : entry.expectedUpdatedAt ?? selectedItem.attendance?.updatedAt ?? null;
        if ((calendar || isOperationalFact(appView.config)) && (!entry.repetitionPolicy || entry.repetitionPolicy === "ONE_PER_DAY") && selectedItem.attendance) {
          const selected = await definitionCache.getCachedRecord({ ownerKey, contractId: selectedContractId, appViewId: appView.id,
            date: writeDate, entityTypeId: appView.config.targetEntityTypeId, recordId: selectedItem.attendance.recordId });
          if (!isCurrent()) return;
          if (!selected) throw Error("No se pudo comprobar la base del registro seleccionado; su pendiente se conserva.");
          if (!selected.serverId && selected.values.__opcoStateUpdateIntent === 1) {
            // A local updatedAt is not a server version. Keep the unsent creation's
            // original base, identity and request key rather than turning it into UPDATE.
            expectedUpdatedAt = typeof selected.values.expectedUpdatedAt === "string" ? selected.values.expectedUpdatedAt : null;
            if(selected.values.independentOperation)selectedLocalIntentId=selected.localId;
          }
        }

        const localIntent = await definitionCache.saveStateUpdateLocally({
          ...(isOperationalFact(appView.config)?{independentOperation:{version:1 as const,kind:expectedUpdatedAt?"UPDATE" as const:"CREATE" as const,policyKey:operationPolicyKey(appView.config)}}:{}),
          ...workflowWriteMetadata(capturedEntry),
          ...(entry.operationalDay ? {operationalDay:entry.operationalDay} : {}),
          ...(entry.captureTime ? {captureTime:entry.captureTime} : {}),
          ...(entry.eventOccurredAt ? {eventOccurredAt:entry.eventOccurredAt} : {}),
          ...(entry.repetitionPolicy ? {repetitionPolicy:entry.repetitionPolicy} : {}),
          ...(entry.repetitionAcknowledged ? {repetitionAcknowledged:true} : {}),
          ...(entry.targetRecordId ? {targetRecordId:entry.targetRecordId} : {}),
          ...(entry.targetLocalRecordId ? {targetLocalRecordId:entry.targetLocalRecordId} : {}),
          ...(selectedLocalIntentId?{targetLocalRecordId:selectedLocalIntentId,editLocalIntent:true as const}:{}),
          appViewId: appView.id,
          contractId: selectedContractId,
          date: writeDate,
          expectedUpdatedAt,
          extraValues,
          historyMode: entry.repetitionPolicy && entry.repetitionPolicy!=="ONE_PER_DAY" ? "append" : "update-current",
          overwrite: entry.overwrite,
          preserveIdenticalConfirmedIntent: true,
          ownerKey,
          stateFields: attendanceStateFields(statuses, appView.config),
          stateValues: [{ fieldId: appView.config.statusFieldId, optionId: entry.statusOptionId }],
          subjectDisplayName: selectedItem.person.displayName,
          subjectRecordId: selectedItem.person.id,
          targetEntityTypeId: appView.config.targetEntityTypeId,
          uniqueness: "subject-date",
        });
        if (!isCurrent()) return;
        clearPersonFlow();
        captureFocus.restore(focusTicket);
        const committedRevision = draftRevisionRef.current;
        clearVisibleError();
        if (confirmationNotice) setTemporalNotice(savedAttendanceBandNotice(confirmationNotice, "local-saved"));
        reportWriteFeedback({ appViewId: appView.id, appViewTitle: appView.name, contractId: selectedContractId, kind: "local-saved", ownerKey });
        // The command is durable. Delivery owns neither this form nor its next draft.
        observeAttendanceIntentDelivery(localIntent, writeDate, committedRevision, confirmationNotice);
        const refreshCurrent = () => currentScope() && draftRevisionRef.current === committedRevision;
        void Promise.resolve().then(() => refreshLocalDayState(undefined, undefined, currentScope)).catch(() => {
          if (refreshCurrent()) setRefreshError("No se pudo actualizar la lista. El retiro guardado se conserva.");
        });
        void Promise.resolve().then(() => refreshRecordsSyncSummary()).catch(() => undefined);
        return;
      }

      if (!token) {
        return;
      }

      let attempt = onlineAttemptsRef.current.get(commandKey);
      if (!attempt) {
        attempt = { clientRequestId: createClientRequestId(), uncertain: false };
        onlineAttemptsRef.current.set(commandKey, attempt);
      }
      directAttempt = attempt;
      attempt.uncertain = true;
      const response = await api.saveStateUpdateWorkflow(token, selectedContractId, appView.id, {
        clientRequestId: attempt.clientRequestId, date: writeDate, ...wireEntry,
      });
      attempt.uncertain = false;
      if (onlineAttemptsRef.current.get(commandKey) === attempt) onlineAttemptsRef.current.delete(commandKey);
      if (!isCurrent()) return;
      const attendanceResults = response.results.map((result) =>
        stateUpdateResultToAttendanceResult(result, appView.config.statusFieldId, statuses),
      );
      const blockingResult = firstBlockingAttendanceResult(attendanceResults);

      if (blockingResult?.result === "ERROR") {
        setError(blockingResult.message);
        if (conflict) setConfirmationError(blockingResult.message);
        return;
      }

      if (blockingResult?.result === "CONFLICT") {
        const requestedStatus = statuses.find(status => status.optionId === capturedEntry.statusOptionId);
        const remoteConflict = response.results.find((result): result is Extract<StateUpdateBatchResult, {result: "CONFLICT"}> => result.result === "CONFLICT" && result.subjectRecordId === capturedEntry.personRecordId);
        setConflict({ ...blockingResult, personName: selectedItem.person.displayName,
          requested: { statusOptionId: capturedEntry.statusOptionId, statusLabel: requestedStatus?.label ?? blockingResult.requested.statusLabel },
          writeDate: calendar ? writeDate : undefined,
          remoteSnapshot: remoteConflict?.existing,
          confirmedEntry: capturedEntry, confirmationScope: requestedScope, confirmationAttemptId,
          confirmationDraftKey: attendanceCommandKey(requestedScope, appView.config, contextFields, capturedEntry), confirmationRevision: revision });
        setConfirmationError(entry.overwrite ? "La asistencia cambió en Opco. Revisa la versión actual antes de confirmar nuevamente." : null);
        return;
      }

      if (hasSuccessfulAttendanceResult(attendanceResults)) {
        clearPersonFlow();
        captureFocus.restore(focusTicket);
        const clearedRevision = draftRevisionRef.current;
        // The server has confirmed the write. Release the form without waiting for
        // an unrelated day/catalog refresh or diagnostic summary.
        const mayPublish = () => currentScope() && draftRevisionRef.current === clearedRevision;
        clearVisibleError();
        reportWriteFeedback({ appViewId: appView.id, appViewTitle: appView.name, contractId: selectedContractId, kind: "server-confirmed", ownerKey });
        void Promise.resolve().then(() => loadDay({ operation: "refresh", isCurrent: mayPublish })).catch(() => {
          if (mayPublish()) setRefreshError("No se pudo actualizar la lista. El retiro guardado se conserva.");
        });
        void Promise.resolve().then(() => refreshRecordsSyncSummary()).catch(() => undefined);
      }
    } catch (nextError) {
      if (nextError instanceof OpcoApiError && nextError.status >= 400 && nextError.status < 500 && nextError.code !== "INVALID_API_ENVELOPE") {
        if (directAttempt) directAttempt.uncertain = false;
      }
      if (!isCurrent()) return;
      const message = nextError instanceof Error ? nextError.message : "No fue posible registrar asistencia.";
      setError(message);
      if (conflict) setConfirmationError(message);
      recordVisibleError({
        error: nextError,
        operation: "save",
      });
    } finally {
      if (ownsAction()) {
        captureFocus.finish();
        saveInFlightRef.current = null;
        if (currentScope()) setIsSaving(false);
      }
    }
  }

  function cancelConflict() {
    confirmationSequenceRef.current += 1;
    setConfirmationError(null);
    setConflict(null);
    setError(null);
  }

  async function handleIndependentDecision(record: CachedAttendanceRecord, action: IndependentResolutionCommand["action"]) {
    if (!ownerKey || !selectedContractId || !definitionCache.queueIndependentResolution) throw new Error("La resolución no está disponible.");
    const generation=api.getAuthSessionGeneration(),selectedScope=resolutionScope;
    await definitionCache.queueIndependentResolution({
      ownerKey, contractId: selectedContractId, appViewId: appView.id,
      targetEntityTypeId: appView.config.targetEntityTypeId, localRecordId: record.localRecordId,
      subjectRecordId: record.person.id, date: record.date, conflictIdentity: record.conflictIdentity ?? "", action,
    });
    if(!api.isAuthSessionCurrent(generation)||resolutionScopeRef.current!==selectedScope||!resolutionMountedRef.current)return;
    // The durable decision uses the shared background engine. Never clear or lock a new capture.
    if (isOnline) void syncPendingRecords().catch(() => undefined);
    void refreshRecordsSyncSummary().catch(() => undefined);
  }

  async function handleUseLocalConflictChange(record: CachedAttendanceRecord) {
    if (!ownerKey || !selectedContractId || !record.statusOptionId || isSaving || resolutionInFlightRef.current) {
      return;
    }

    resolutionInFlightRef.current = true;
    const selectedScope = resolutionScope;
    const isCurrent = () => resolutionMountedRef.current && resolutionScopeRef.current === selectedScope;
    requestSequenceRef.current += 1;
      searchSequenceRef.current += 1;
    setIsSaving(true);
    setSuccessMessage(null);
    setResolutionFeedback(null);
    setError(null);
    setRefreshError(null);

    try {
      const extraValues = attendanceEntryExtraValues({
        contextValues: record.contextValues as Record<string, string | null> | undefined,
        observation: record.observation,
        overwrite: true,
        personRecordId: record.person.id,
        statusOptionId: record.statusOptionId,
      }, appView.config, contextFields);

      const saved = await definitionCache.resolveStateUpdateConflictWithLocal({
        ...workflowWriteMetadata(record),
        ...(record.repetitionPolicy ? {repetitionPolicy:record.repetitionPolicy} : {}),
        ...(record.targetRecordId ? {targetRecordId:record.targetRecordId} : {}),
        ...(record.repetitionAcknowledged ? {repetitionAcknowledged:true} : {}),
        localRecordId: record.localRecordId,
        conflictIdentity: record.conflictIdentity ?? "",
        appViewId: appView.id,
        contractId: selectedContractId,
        date,
        expectedUpdatedAt: record.conflictRemoteUpdatedAt,
        extraValues,
        historyMode: record.repetitionPolicy && record.repetitionPolicy!=="ONE_PER_DAY" ? "append" : "update-current",
        overwrite: true,
        ownerKey,
        stateFields: attendanceStateFields(statuses, appView.config),
        stateValues: [{ fieldId: appView.config.statusFieldId, optionId: record.statusOptionId }],
        subjectDisplayName: record.person.displayName,
        subjectRecordId: record.person.id,
        targetEntityTypeId: appView.config.targetEntityTypeId,
        uniqueness: "subject-date",
      });

      if (!isCurrent()) return;
      clearPersonFlow();
      const feedback = stateUpdateResolutionFeedback("pending");
      setResolutionFeedback({ ...feedback, scope: selectedScope });
      setSuccessMessage(feedback.message);
      reportWriteFeedback({ appViewId: appView.id, appViewTitle: appView.name, contractId: selectedContractId, kind: "local-saved", ownerKey });
      observeAttendanceIntentDelivery(saved, date, draftRevisionRef.current);
      void Promise.resolve().then(() => refreshLocalDayState(undefined, undefined, isCurrent)).catch(() => {
        if (isCurrent()) setRefreshError("No se pudo actualizar la lista. El cambio local se conserva.");
      });
      void Promise.resolve().then(() => refreshRecordsSyncSummary()).catch(() => undefined);
    } catch (nextError) {
      if (!isCurrent()) return;
      setError(nextError instanceof Error ? nextError.message : "No fue posible resolver el conflicto.");
      recordVisibleError({
        error: nextError,
        operation: "sync",
      });
    } finally {
      resolutionInFlightRef.current = false;
      if (isCurrent()) setIsSaving(false);
    }
  }

  async function handleUseRemoteConflictChange(record: CachedAttendanceRecord) {
    if (!ownerKey || !selectedContractId || isSaving) {
      return;
    }

    const scope = resolutionScope;
    const generation = authGeneration;
    const current = () => resolutionMountedRef.current && api.isAuthSessionCurrent(generation) && resolutionScopeRef.current === scope;
    setIsSaving(true);
    setError(null);
    setRefreshError(null);

    try {
      await definitionCache.discardStateUpdateLocalChange({
        localRecordId: record.localRecordId,
        conflictIdentity: record.conflictIdentity ?? "",
        appViewId: appView.id,
        contractId: selectedContractId,
        date,
        ownerKey,
        subjectRecordId: record.person.id,
        targetEntityTypeId: appView.config.targetEntityTypeId,
      });
      if (!current()) return;
      clearPersonFlow();
      void Promise.resolve().then(() => refreshLocalDayState(undefined, undefined, current)).catch(() => {
        if (current()) setRefreshError("No se pudo actualizar la lista. La resolución se conserva.");
      });
      void Promise.resolve().then(() => refreshRecordsSyncSummary()).catch(() => undefined);
      clearVisibleError();
      setSuccessMessage("Se uso el estado de Opco.");
    } catch (nextError) {
      if (!current()) return;
      setError(nextError instanceof Error ? nextError.message : "No fue posible resolver el conflicto.");
      recordVisibleError({
        error: nextError,
        operation: "sync",
      });
    } finally {
      if (current()) setIsSaving(false);
    }
  }

  function changeDate(amount: number) {
    if (amount > 0 && date >= (calendar?civilToday:today)) return;
    clearPersonFlow();
    setDate((current) => shiftLocalDate(current, amount));
  }

  function handleContextChange(fieldId: string, optionId: string | null) {
    setTemporalNotice(null);
    draftRevisionRef.current += 1;
    if (!ownerKey || !selectedContractId) {
      return;
    }

    const nextValues = { ...contextValues, [fieldId]: optionId };
    const sanitized = sanitizeAttendanceContextSelections(contextFields, nextValues);

    setContextValues(sanitized);
    setContextErrors((current) => {
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    void definitionCache.setAttendanceContextSelection(ownerKey, selectedContractId, appView.id, fieldId, sanitized[fieldId] ?? null)
      .catch(() => undefined);
  }

  useExperienceOpeningTelemetry(appView, useMemo(() => ({
    errorCode: error && !isLoading ? "ATTENDANCE_LOAD_FAILED" : null,
    firstUseful: !isLoading && statuses.length > 0,
    processedCount: latest.length,
    ready: !isLoading,
    result: isLoading ? "in_progress" as const : error && statuses.length === 0 ? "error" as const : "completed" as const,
    shownCount: latest.length,
    source: connectivityStatus === "offline" ? "local" as const : "remote" as const,
  }), [connectivityStatus, error, isLoading, latest.length, statuses.length]));

  function changeSearchText(value: string, fieldId?: string) {
    personReadRef.current = null;
    setPersonReadPending(false);
    setTemporalNotice(null);
    draftRevisionRef.current += 1;
    setConfirmationError(null);
    setLocalSearchPreview(false);
    setSearchText(value);
    setSearchFieldId(fieldId);
    if (fieldId !== undefined) setSearchReadId(current => current + 1);
    requestSequenceRef.current += 1;
      searchSequenceRef.current += 1;
    setItems([]);
    setIsSearching(Boolean(normalizeAttendanceSearch(value)));
    setSelectedItem(null);
    setConflict(null);
    setSuccessMessage(null);
  }

  const repeatConfirmation = repeatWarning
    ? attendanceRepeatConfirmationPresentation({ ...repeatWarning, dateLabel: formatDisplayDate(repeatWarning.registrationDate ?? date), ...(calendar ? { registration: { date: repeatWarning.registrationDate ?? today, timeZone: calendar.timeZone, ...(repeatWarning.registrationBandOptionId ? { bandLabel: statuses.find(status => status.optionId === repeatWarning.registrationBandOptionId)?.label } : {}) } } : {}) }) : null;

  const visiblePersonRecords: AttendanceItem[] = historyOpen && localInteractionReady && !calendar && !editingTarget && selectedItem
    ? (hasCompatibleDay ? latest.filter(record => record.person.id === selectedItem.person.id)
      .map(record => ({ person: record.person, attendance: { ...record, recordId: record.attendanceRecordId, observation: record.observation ?? null } })) : [])
    : personRecords;

  return (
    <ScrollView onTouchStart={captureFocus.onTouchStart} testID={isDesktop ? "desktop-attendance" : "compact-attendance"} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: Math.max(32, insets?.bottom ?? 0) }]} style={styles.screen}>
      <ExperienceHeading><View style={styles.header}>
        <View style={styles.icon}>
          <AppIcon icon={appView.icon} size={26} color={colors.primary} />
        </View>
        <View style={styles.headerText}>
          <Text accessibilityRole="header" style={styles.title}>{appView.name}</Text>
          {!isDesktop ? <Text style={styles.meta}>{formatDisplayDate(date)}</Text> : null}
        </View>
      </View></ExperienceHeading>

      <View testID="attendance-workspace" style={[styles.workspace, parallel && styles.workspaceParallel]}>
      <View testID="attendance-registration-column" style={[styles.registrationColumn, parallel && styles.registrationColumnParallel]}>
      <View testID="attendance-controls" style={styles.controlsGroup}>
      <AttendanceContextSelectors
        relations={contextRelations}
        errors={{ ...contextErrors, ...unavailableContextErrors }}
        fields={contextFields}
        onChange={handleContextChange}
        values={contextValues}
      />
      </View>

      {calendar ? <View style={styles.registrationDate}>
        <View style={styles.registrationCell}><Text style={styles.searchLabel}>{editingTarget || selectedItem?.attendance && (!appView.config.repetitionPolicy || appView.config.repetitionPolicy === "ONE_PER_DAY") ? "Fecha del registro en edición" : "Día operativo de la nueva alta"}</Text><Text style={styles.personName}>{formatDisplayDate(editingTarget ? personRecordDate ?? date : selectedItem?.attendance && (!appView.config.repetitionPolicy || appView.config.repetitionPolicy === "ONE_PER_DAY") ? date : today)}</Text></View>
        {automaticRegistration && registrationBand.value?.label ? <View style={styles.registrationCell}><Text style={styles.searchLabel}>Franja configurada</Text><Text style={styles.personName}>{registrationBand.value.label}</Text></View> : null}
        <Text style={styles.meta}>{calendar.timeZone}</Text>
      </View> : null}

      {independentRecoveryError ? <Text style={styles.statusMeta}>{independentRecoveryError}</Text> : null}
      {localConflicts.length > 0 ? (
        <IndependentConflictDisclosure defer={localConflicts.some(record=>record.independentOperation?.kind==="CREATE")} count={localConflicts.length} scope={resolutionScope}>
        <View style={styles.latestBlock}>
          <Text style={styles.sectionTitle}>Conflictos por resolver</Text>
          {[...localConflicts].sort((a, b) => Number(b.localRecordId === attentionParams.attentionRecordId) - Number(a.localRecordId === attentionParams.attentionRecordId)).map((record) => (
            record.independentOperation?.kind === "CREATE" ? <IndependentOperationConflict
              key={record.localRecordId} subject={record.person.displayName} date={record.date}
              pendingError={record.syncErrorCode&&record.syncErrorCode!=="CONFLICT"?record.syncErrorMessage:null} otherDecision={record.independentResolutionDisagreement?.action} reviewRequired={record.independentReviewRequired} capturedAt={record.eventOccurredAt} remoteCapturedAt={record.conflictRemoteCaptureTime?.value??record.conflictRemoteEventOccurredAt} remoteUpdatedAt={record.conflictRemoteUpdatedAt}
              presentation={appView.config.operationIntegrity?.presentation}
              allowAdditional={appView.config.operationIntegrity?.allowAdditionalResolution === true}
              onDecision={action => handleIndependentDecision(record, action)}>
              {contextFields.map(field => {
                const display = (value: import("../../../lib/opco-api").EntityRecordValue | undefined) => {
                  if(value === undefined || value === null) return "Sin selección";
                  if(field.type === "SELECT") return field.options.find(option=>option.optionId===value||option.value===value)?.label ?? "Valor conservado";
                  return contextRelations.catalogs[field.id]?.options.find(option=>option.id===value)?.displayName ?? (typeof value==="object" && !Array.isArray(value) && "displayName"in value ? String(value.displayName) : "Valor conservado");
                };
                return <View key={field.id}><Text>{field.name} · tu captura: {display(record.contextValues?.[field.id])}</Text><Text>{field.name} · registro existente: {display(record.conflictRemoteContextValues?.[field.id])}</Text></View>;
              })}
              {record.observation ? <Text>Tu observación: {record.observation}</Text> : null}
              {record.conflictRemoteObservation ? <Text>Observación existente: {record.conflictRemoteObservation}</Text> : null}
            </IndependentOperationConflict> : <View key={record.localRecordId} style={[styles.latestRow, isDesktop && styles.conflictRow]}>
              <View style={[styles.personText, isDesktop && { flexDirection: "column", alignItems: "stretch" }]} >
                <Text style={styles.personName}>{record.person.displayName}</Text>
                {record.localRecordId === attentionParams.attentionRecordId ? <Text>Conflicto seleccionado</Text> : null}
                <Text style={[styles.statusMeta, isDesktop && { width: "auto" }]}>Registraste sin conexion: {record.statusLabel ?? "Sin estado"}</Text>
                <Text style={[styles.statusMeta, isDesktop && { width: "auto" }]}>En Opco existe: {record.conflictRemoteStatusLabel ?? "Sin estado"}</Text>
              </View>
              <View style={styles.conflictActions}>
                <Pressable disabled={isSaving} onPress={() => void handleUseLocalConflictChange(record)} style={styles.smallPrimaryButton}>
                  <Text style={styles.smallPrimaryText}>Usar mi cambio</Text>
                </Pressable>
                <Pressable disabled={isSaving} onPress={() => void handleUseRemoteConflictChange(record)} style={styles.smallSecondaryButton}>
                  <Text style={styles.smallSecondaryText}>Usar Opco</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
        </IndependentConflictDisclosure>
      ) : null}

      <View testID="attendance-search" style={{ gap: 8, width: "100%" }}>
        <Text nativeID={searchA11y.labelId} style={styles.searchLabel}>Buscar persona</Text>
        {requiredContextMissing ? <Text style={styles.statusMeta}>Selecciona los campos de contexto obligatorios antes de buscar.</Text> : null}
        <View style={styles.searchBlock}>
        <TextInput
          ref={captureSearchInputRef}
          {...searchA11y.controlProps}
          autoCapitalize="words"
          onChangeText={value => changeSearchText(value)}
          editable={!requiredContextMissing}
          placeholder="Buscar persona"
          style={styles.searchInput}
          value={searchText}
        />
        {appView.config.codeSearch ? <CodeReader scopeKey={JSON.stringify([resolutionScope, appView.config.sourceEntityTypeId, appView.config.codeSearch.fieldId])}
          disabled={requiredContextMissing || !cameraIsActive || !!selectedItem || !!conflict || isSaving || isSearching || !ownerKey || !selectedContractId}
          onRead={value => changeSearchText(value, appView.config.codeSearch!.fieldId)} /> : null}
        </View>
      </View>
        {searchFieldId && normalizedSearch ? <Text>Búsqueda del lector en el campo configurado. Edita el texto para volver a la búsqueda manual global.</Text> : null}


      {localInteractionReady ? <Text>Datos guardados en este dispositivo; pueden existir cambios aún no sincronizados en Opco.</Text> : isOnline && localSearchPreview ? <Text>Copia local; comprobación en Opco pendiente.</Text> : null}
      {!isOnline && normalizedSearch && comparisonMetadataAvailable===false ? <Text>La copia usa la comparación anterior; las reglas actuales necesitan verificarse con conexión.</Text> : null}
      {isSearching && !(hasCompatibleDay && (!normalizedSearch || items.length > 0)) ? <ReadLoadingState mode="initial" /> : null}
      {!selectedItem && normalizedSearch ? (
        <View style={styles.list}>
          {!isSearching && items.length === 0 ? <Text style={styles.empty}>Sin resultados.</Text> : null}
          {items.map((item) => (
            <Pressable testID="attendance-person-row" accessibilityRole="button" key={item.person.id} onPress={() => void selectPerson(item)} style={styles.personRow}>
              <View style={styles.personText}>
                <SubjectIdentity subject={item.person} config={appView.config.subjectPresentation} definition={presentationDefinition} titleStyle={styles.personName} showIssue={false}/>
                <Text style={styles.statusMeta}>{item.attendance?.statusLabel ?? "Sin registrar"}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {selectedItem ? (
        <View testID="attendance-form" style={styles.checkInPanel}>
          <View style={[styles.personText, isDesktop && { flexDirection: "column", alignItems: "stretch" }]} >
            <SubjectIdentity subject={selectedItem.person} config={appView.config.subjectPresentation} definition={presentationDefinition} titleStyle={styles.panelName} showIssue={false}/>
            <Text style={[styles.statusMeta, isDesktop && { width: "auto" }]}>Actual: {selectedItem.attendance?.statusLabel ?? "Sin registrar"}</Text>
          </View>

          {supportsObservation ? (
            <View style={styles.observationBlock}>
              <Pressable
                accessibilityRole="button" accessibilityState={{ expanded: observationExpanded }}
                onPress={() => setObservationExpanded((current) => !current)}
                style={styles.observationToggle}
              >
                <Text style={styles.observationToggleText}>
                  {observationExpanded ? "Ocultar observación" : observation ? "Editar observación" : "Agregar observación"}
                </Text>
              </Pressable>
              {!observationExpanded && observation ? <Text style={styles.statusMeta}>{observation}</Text> : null}
              {observationExpanded ? (
                <View style={{ gap: 8 }}>
                <Text nativeID={observationA11y.labelId} style={styles.searchLabel}>Observación</Text>
                <TextInput
                  {...observationA11y.controlProps}
                  multiline
                  onChangeText={value => {
                    draftRevisionRef.current += 1;
                    // Editing back to the original value is still an explicit edit.
                    if (personReadRef.current) personReadRef.current.observationEdited = true;
                    setObservation(value);
                  }}
                  placeholder="Observación"
                  style={styles.observationInput}
                  value={observation}
                />
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.formActions}>
          {primaryStatus || automaticRegistration ? (
            <Pressable
              accessibilityRole="button" accessibilityState={{ disabled: isSaving || personReadPending || localSearchPreview || !primaryStatus, busy: isSaving || personReadPending }}
              disabled={isSaving || personReadPending || localSearchPreview || !primaryStatus}
              onPress={event => { if (primaryStatus) { captureFocus.activate(event?.currentTarget); void saveStatus(primaryStatus); } }}
              style={[styles.primaryStatusButton, isSaving && styles.disabledButton]}
            >
              {isSaving ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Text style={styles.primaryStatusText}>{selectedItem.attendance ? "Actualizar" : "Registrar"} {primaryStatus?.label}</Text>
              )}
            </Pressable>
          ) : (
            <Text style={styles.error}>No hay estados de asistencia configurados.</Text>
          )}

          {shouldShowAttendanceStatusActions({ hasSelectedItem: Boolean(selectedItem), statusesCount: secondaryStatuses.length }) ? (
            <View style={styles.statusGrid}>
              {secondaryStatuses.map((status) => (
                <Pressable
                  accessibilityRole="button" accessibilityState={{ disabled: isSaving || personReadPending || localSearchPreview, busy: isSaving || personReadPending }}
                  disabled={isSaving || personReadPending || localSearchPreview}
                  key={status.optionId}
                  onPress={event => { captureFocus.activate(event?.currentTarget); void saveStatus(status); }}
                  style={[styles.secondaryStatusButton, isSaving && styles.disabledButton]}
                >
                  <Text style={styles.secondaryStatusText}>{status.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          </View>
        </View>
      ) : null}

      <View testID="attendance-communications" style={styles.communications}>
      {!isSaving && resolutionFeedback?.scope === resolutionScope && resolutionFeedback.message !== operationFeedback.message ? (
        <Text style={resolutionFeedback.outcome === "conflict" || resolutionFeedback.outcome === "failed" || resolutionFeedback.outcome === "superseded"
          ? styles.error : resolutionFeedback.outcome === "pending" ? styles.offline : styles.success}>
          {resolutionFeedback.message}
        </Text>
      ) : null}
      {operationFeedback.message && operationFeedback.message !== visibleError && shouldRenderAttendanceInlineFeedback(operationFeedback.phase) ? (
        <Text style={operationFeedback.phase === "FAILED" || operationFeedback.phase === "UNRESOLVED_ERROR" ? styles.error : operationFeedback.phase === "SUCCESS" ? styles.success : styles.offline}>
          {operationFeedback.message}
        </Text>
      ) : null}
      {visibleError && !isLoading ? <Text accessibilityRole="alert" style={styles.error}>{visibleError}</Text> : null}
      {visibleError && !isLoading ? <Pressable accessibilityRole="button" onPress={() => void loadDay()} style={styles.smallSecondaryButton}><Text style={styles.smallSecondaryText}>Reintentar</Text></Pressable> : null}
      {showVisibleErrorDiagnostics && visibleErrorDiagnostics ? (
        <Text style={styles.diagnostic}>
          Visible UI error source: {visibleErrorDiagnostics.operation} {visibleErrorDiagnostics.method ?? "unknown"} {visibleErrorDiagnostics.pathTemplate ?? "unknown"} timeout={String(visibleErrorDiagnostics.timeoutOccurred)} status={visibleErrorDiagnostics.httpStatus ?? "none"} durationMs={visibleErrorDiagnostics.durationMs ?? "none"} run={visibleErrorDiagnostics.syncRunId ?? "none"} code={visibleErrorDiagnostics.errorCode}
        </Text>
      ) : null}

      </View>

      {selectedItem && (historyOpen || editingTarget) && appView.config.repetitionPolicy && appView.config.repetitionPolicy!=="ONE_PER_DAY" ? <View style={styles.latestBlock}>
        <Text style={styles.sectionTitle}>{editingTarget ? "Editando el registro seleccionado" : "Registros de esta persona"}</Text>
        {editingTarget ? <Pressable accessibilityRole="button" onPress={()=>void selectRepeatedPerson(selectedItem)} style={styles.modalSecondaryButton}><Text style={styles.modalSecondaryText}>Registrar uno nuevo</Text></Pressable> : null}
        {localInteractionReady && !calendar && !editingTarget && !hasCompatibleDay ? <Text>Los antecedentes locales todavía se están actualizando. Las advertencias se comprobarán antes de guardar.</Text> : <AttendanceRecordList records={[
          ...visiblePersonRecords.flatMap(item => item.attendance ? [{ ...item.attendance, person: item.person }] : []),
          ...(editingTarget && selectedItem.attendance && !visiblePersonRecords.some(item => item.attendance?.recordId === selectedItem.attendance?.recordId)
            ? [{ ...selectedItem.attendance, person: selectedItem.person }] : []),
        ]}
          compact fields={contextFields} statuses={statuses} store={definitionCache}
          onReadError={setError} isCurrent={isPresentationReadCurrent}
          scope={ownerKey && selectedContractId ? { ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, sourceEntityTypeId: appView.config.sourceEntityTypeId, date: calendar ? personRecordDate ?? today : date } : null}
          selectedRecordId={editingTarget ? selectedItem.attendance?.recordId : undefined}
          onEdit={record => { const original = visiblePersonRecords.find(item => item.attendance?.recordId === record.recordId)
            ?? (selectedItem.attendance?.recordId === record.recordId ? selectedItem : undefined); if (original) void editRepeatedRecord(original, calendar ? editingTarget ? editingDateRef.current ?? date : registrationReadDateRef.current ?? today : date); }} />}
      </View> : null}
      </View>
      <View testID="attendance-records-column" style={[styles.recordsColumn, parallel && styles.recordsColumnParallel]}>
      <AttendanceDaySection onDemand={historyOnDemand} open={historyOpen} onToggle={() => historyOpen ? closeHistory() : void queryHistory()} onRefresh={() => void queryHistory()} loading={historyState.scope===historyScope && historyState.loading} error={historyState.scope===historyScope?historyState.error:null} compact={compactRecords} count={hasCompatibleDay ? daySnapshotHydrated ? totalRegistered : latest.length : null} complete={daySnapshotHydrated && hasCompatibleDay}>
      <View style={styles.dateSummary}>
      <View><Text style={styles.meta}>Consulta · {formatDisplayDate(date)}{calendar ? ` · ${calendar.timeZone}` : ""}</Text>
        {calendar && !automaticDate ? <Pressable style={styles.dateButton} accessibilityRole="button" onPress={()=>{clearPersonFlow();setDateSelection({routeDate:targetDate,value:today,mode:"AUTO"});}}><Text style={styles.dateButtonText}>Ver día operativo actual</Text></Pressable>:null}</View>
      <View style={styles.dateBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fecha anterior" onPress={() => changeDate(-1)} style={styles.dateButton}>
          <Text style={styles.dateButtonText}>Anterior</Text>
        </Pressable>
        <View style={{ maxWidth: 220, flexShrink: 1 }}><DateFieldInput label={calendar?"Fecha de consulta":"Fecha de asistencia"} required value={date} max={calendar?civilToday:today} onChange={value => { clearPersonFlow(); setDate(value); }} /></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Fecha siguiente" accessibilityState={{ disabled: date >= (calendar?civilToday:today) }} disabled={date >= (calendar?civilToday:today)} onPress={() => changeDate(1)} style={[styles.dateButton, date >= (calendar?civilToday:today) && styles.disabledButton]}>
          <Text style={styles.dateButtonText}>Siguiente</Text>
        </Pressable>
      </View>

      </View>
      {hasCompatibleDay ? <View testID="attendance-day-records">
        <LatestAttendanceList latest={latest} fields={contextFields} statuses={statuses} store={definitionCache}
        searchComparison={daySearchComparison} totalCount={daySnapshotHydrated ? totalRegistered : undefined} onLoadGroup={readRecordGroup} subjectConfig={appView.config.subjectPresentation} subjectDefinition={presentationDefinition} onReadError={setError} isCurrent={isPresentationReadCurrent}
        onPresentationDiagnostic={reportPresentationDiagnostic}
        scope={ownerKey && selectedContractId ? { ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, sourceEntityTypeId: appView.config.sourceEntityTypeId, date } : null} onEdit={calendar || appView.config.repetitionPolicy && appView.config.repetitionPolicy!=="ONE_PER_DAY" ? item => editRepeatedRecord(item) : undefined} />
      </View> : null}

      {!hasCompatibleDay && isLoading ? <ReadLoadingState mode="initial" /> : null}
      </AttendanceDaySection>
      </View>
      </View>

      <Modal animationType="fade" transparent visible={!!repeatWarning} onRequestClose={cancelRepeatedRecord}>
        <View style={styles.modalBackdrop}><View accessibilityViewIsModal style={styles.modalPanel}>
          <Text accessibilityRole="header" style={styles.modalTitle}>{repeatConfirmation?.title}</Text>
          <Text style={styles.modalMessage}>{repeatConfirmation?.message}</Text>
          {repeatConfirmation?.dateSummary ? <Text style={styles.modalMessage}>{repeatConfirmation.dateSummary}</Text> : null}
          <Text style={styles.modalMessage}>{repeatConfirmation?.consequence}</Text>
          <View style={styles.modalActions}>
            <Pressable accessibilityRole="button" onPress={cancelRepeatedRecord} style={styles.modalSecondaryButton}><Text style={styles.modalSecondaryText}>Cancelar</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={isSaving} onPress={event=>{captureFocus.activate(event?.currentTarget);void confirmRepeatedRecord();}} style={styles.modalPrimaryButton}><Text style={styles.modalPrimaryText}>{repeatConfirmation?.confirmLabel}</Text></Pressable>
          </View>
        </View></View>
      </Modal>
      {repeatChecking ? <Text accessibilityLiveRegion="polite" style={styles.statusMeta}>Comprobando registros de esta persona…</Text> : null}
      <ConflictModal
        experienceName={appView.name}
        date={date}
        rows={conflict ? attendanceConfirmationRows({
          config: appView.config, fields: contextFields, entry: conflict.confirmedEntry,
          current: selectedItem?.attendance?.updatedAt === conflict.existing.updatedAt ? selectedItem.attendance : undefined,
          currentExtras: conflict.remoteSnapshot?.extraValues,
          currentStatus: conflict.existing.statusLabel, currentStatusOptionId: conflict.existing.statusOptionId, requestedStatus: conflict.requested.statusLabel,
          relationLabel: (fieldId, id) => contextRelations.catalogs[fieldId]?.options.find(option => option.id === id)?.displayName,
        }) : []}
        conflict={conflict}
        isSaving={isSaving}
        error={confirmationError}
        onCancel={cancelConflict}
        onConfirm={confirmConflict}
      />
    </ScrollView>
  );
}

function AttendanceContextSelectors({
  relations,
  errors,
  fields,
  onChange,
  values,
}: {
  errors: Record<string, string>;
  fields: AttendanceContextField[];
  relations: ReturnType<typeof useAttendanceContextRelations>;
  onChange(fieldId: string, optionId: string | null): void;
  values: Record<string, string | null>;
}) {
  const labelPrefix = useId();
  if (fields.length === 0) {
    return null;
  }

  return (
    <FormLayout>
      <FormGrid appearance="plain" slots={fields.map((field) => ({
        key: field.id,
        content: field.type === "RELATION" ? <RecordFieldInput presentation="form" field={attendanceRelationField(field)} value={values[field.id] ?? ""}
            error={errors[field.id]} onChange={value => { if (typeof value === "string") onChange(field.id, value || null); }}
            relationTargetEntityTypeId={getRelationTargetEntityTypeId(attendanceRelationField(field))}
            relationOptions={relations.catalogs[field.id]?.options ?? []}
            relationOptionsNoticeHandled={Boolean(relations.dependencyNotice)}
            relationOptionsError={relations.catalogs[field.id]?.error ?? null}
            relationOptionsLoading={relations.catalogs[field.id]?.loading}
            onRelationSearch={search => relations.search(field.id, search)}
            onRelationLoadMore={relations.catalogs[field.id]?.hasMore ? () => relations.more(field.id) : undefined} /> : <FieldFrame
              label={field.name} labelId={`${labelPrefix}-${field.id}-label`} required={field.required}
              error={errors[field.id]} errorId={`${labelPrefix}-${field.id}-error`}>
          <CompactSelect indicatorPlacement="end" labelledBy={`${labelPrefix}-${field.id}-label`} describedBy={errors[field.id] ? `${labelPrefix}-${field.id}-error` : undefined} invalid={Boolean(errors[field.id])} label={field.name} required={field.required} value={values[field.id] ?? ""}
            options={field.options.map(option => ({ value: option.optionId, label: option.label }))}
            onChange={value => onChange(field.id, String(value) || null)} />
          </FieldFrame>,
      }))} />
    </FormLayout>
  );
}

function LatestAttendanceList({ latest, onEdit, ...presentation }: Pick<Parameters<typeof AttendanceRecordList>[0], "fields" | "statuses" | "scope" | "store" | "onLoadGroup" | "totalCount" | "searchComparison" | "subjectConfig" | "subjectDefinition" | "onReadError" | "onPresentationDiagnostic" | "isCurrent"> & {
  latest: AttendanceLatestItem[]; onEdit?:(item:AttendanceItem)=>void;
}) {
  const styles = useWindowDimensions().width >= APP_SHELL_WIDE_BREAKPOINT ? desktopStyles : baseStyles;
  return <View style={styles.latestBlock}>
    {latest.length === 0 ? <Text style={styles.empty}>{presentation.totalCount === 0 ? "Sin registros para esta fecha." : "No hay registros disponibles en esta copia del día."}</Text> : null}
    <AttendanceRecordList {...presentation} grouped daySearch records={latest.map(item => ({ ...item, recordId: item.attendanceRecordId }))}
      onEdit={onEdit ? record => {
        const { person, ...attendance } = record;
        onEdit({ person, attendance: { ...attendance, observation: record.observation ?? null } });
      } : undefined} />
  </View>;
}

function ConflictModal({
  experienceName, date, rows,
  conflict,
  isSaving,
  error,
  onCancel,
  onConfirm,
}: {
  experienceName: string;
  date: string;
  rows: ConfirmationRow[];
  conflict: ConflictState | null;
  isSaving: boolean;
  error: string | null;
  onCancel(): void;
  onConfirm(): void;
}) {
  const styles = useWindowDimensions().width >= APP_SHELL_WIDE_BREAKPOINT ? desktopStyles : baseStyles;
  return (
    <Modal animationType="fade" onRequestClose={onCancel} transparent visible={Boolean(conflict)}>
      <View style={styles.modalBackdrop}>
        <View accessibilityViewIsModal style={[styles.modalPanel, { maxHeight: "90%" }]}>
          <ScrollView contentContainerStyle={{ gap: 12 }}>
          <Text accessibilityRole="header" style={styles.modalTitle}>Corregir registro existente</Text>
          <Text style={styles.conflictText}>{experienceName}</Text>
          <Text style={styles.conflictText}>{conflict?.personName ?? "Persona"} · {formatDisplayDate(date)}</Text>
          <Text style={styles.modalMessage}>Se actualizará este registro; no se creará uno nuevo. Revisa los valores antes de confirmar.</Text>
          {rows.map((row, index) => <View key={index} style={{ gap: 4 }}>
            <Text style={styles.conflictText}>{row.label}{row.changed === true ? " · Se modificará" : row.changed === false ? " · Sin cambios" : ""}</Text>
            <Text style={styles.modalMessage}>Actual: {row.current}</Text>
            <Text style={styles.conflictText}>Solicitado: {row.requested}</Text>
          </View>)}
          </ScrollView>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <View style={styles.modalActions}>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: isSaving }} disabled={isSaving} onPress={onCancel} style={interaction => [styles.modalSecondaryButton, actionSurface(false, interaction, Boolean(isSaving))]}>
              <Text style={[styles.modalSecondaryText, Boolean(isSaving) && { color: colors.onDisabled }]}>Cancelar</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: isSaving, busy: isSaving }} disabled={isSaving} onPress={onConfirm} style={interaction => [styles.modalPrimaryButton, actionSurface(true, interaction, Boolean(isSaving))]}>
              <Text style={[styles.modalPrimaryText, Boolean(isSaving) && { color: colors.onDisabled }]}>{isSaving ? "Confirmando…" : "Confirmar corrección"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function stateUpdateResultToAttendanceResult(
  result: StateUpdateBatchResult,
  statusFieldId: string,
  statuses: AttendanceStatusOption[],
): AttendanceBatchResult {
  if (result.result === "ERROR") {
    return {
      code: result.code,
      message: result.message,
      personRecordId: result.subjectRecordId,
      result: "ERROR",
    };
  }

  if (result.result === "CONFLICT") {
    const existingStatus = result.existing.stateValues.find((value) => value.fieldId === statusFieldId);
    const requestedStatus = result.requested.stateValues.find((value) => value.fieldId === statusFieldId);

    return {
      existing: {
        recordId: result.existing.recordId,
        statusLabel: existingStatus?.label ?? getAttendanceStatusLabel(statuses, existingStatus?.optionId ?? ""),
        statusOptionId: existingStatus?.optionId ?? null,
        updatedAt: result.existing.updatedAt,
      },
      personRecordId: result.subjectRecordId,
      requested: {
        statusLabel: requestedStatus?.label ?? getAttendanceStatusLabel(statuses, requestedStatus?.optionId ?? "") ?? "",
        statusOptionId: requestedStatus?.optionId ?? "",
      },
      result: "CONFLICT",
    };
  }

  return {
    personRecordId: result.subjectRecordId,
    recordId: result.recordId,
    result: result.result,
  };
}


export function createAttendanceBaseStyles(p: ThemeColors = colors) {
  return StyleSheet.create({
  workspace: { gap: 32, minWidth: 0, width: "100%" },
  workspaceParallel: { flexDirection: "row", alignItems: "flex-start" },
  registrationColumn: { gap: 24, minWidth: 0 },
  registrationColumnParallel: { flex: 1.1, minWidth: 0 },
  recordsColumn: { gap: 20, minWidth: 0 },
  recordsColumnParallel: { flex: 1, minWidth: 0 },
  registrationDate: { flexDirection: "row", flexWrap: "wrap", gap: 16, alignItems: "flex-start" },
  registrationCell: { gap: 6, minWidth: 0 },
  communications: { gap: 10, minWidth: 0 },
  controlsGroup: { gap: 14 },
  dateSummary: { gap: 14 },
  formActions: { gap: 14 },
  conflictRow: {},
  searchLabel: { color: p.textSecondary, fontSize: 14, fontWeight: "700" },
  checkInPanel: {
    backgroundColor: "transparent",
    borderWidth: 0,
    gap: 16,
    minWidth: 0,
  },
  conflictRows: {
    gap: 6,
  },
  conflictActions: {
    gap: 8,
    minWidth: 132,
  },
  conflictText: {
    color: p.text,
    fontSize: 15,
  },
  content: {
    gap: 24,
    padding: 20,
    paddingBottom: 32,
    width: "100%",
    maxWidth: 1480,
    alignSelf: "center",
  },
  contextBlock: {
    backgroundColor: p.surface,
    borderColor: p.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
    padding: 12,
  },
  contextField: {
    gap: 8,
    minWidth: 0,
  },
  contextLabel: {
    color: p.textSecondary,
    fontSize: 14,
    fontWeight: "800",
  },
  contextOption: {
    alignItems: "center",
    backgroundColor: p.surface,
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  contextOptionSelected: {
    backgroundColor: p.primary,
    borderColor: p.selectionBorder,
  },
  contextOptionSelectedText: {
    color: p.onPrimary,
  },
  contextOptionText: {
    color: p.onSecondary,
    fontSize: 14,
    fontWeight: "800",
  },
  contextOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  dateBar: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    justifyContent: "space-between",
    maxWidth: "100%",
    minWidth: 0,
  },
  dateButton: {
    alignItems: "center",
    backgroundColor: p.selection,
    borderRadius: 8,
    flexShrink: 1,
    minHeight: metrics.controlMinHeight,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  dateButtonText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  dateLabel: {
    color: p.textSecondary,
    flexShrink: 1,
    fontWeight: "800",
  },
  diagnostic: {
    color: p.textSecondary,
    fontFamily: "monospace",
    fontSize: 12,
    lineHeight: 16,
  },
  disabledButton: {
    opacity: 0.55,
  },
  empty: {
    color: p.textSecondary,
    lineHeight: 20,
  },
  error: {
    color: p.danger,
    lineHeight: 20,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    maxWidth: "100%",
    minWidth: 0,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  icon: {
    alignItems: "center",
    backgroundColor: p.selection,
    borderRadius: 8,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  latestBlock: {
    gap: 10,
  },
  latestRow: {
    alignItems: "center",
    backgroundColor: "transparent",
    borderColor: p.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 10,
    maxWidth: "100%",
    minWidth: 0,
    padding: 12,
  },
  latestTime: {
    color: p.textSecondary,
    flexShrink: 0,
    fontWeight: "700",
  },
  list: {
    gap: 10,
  },
  meta: {
    color: p.textSecondary,
    marginTop: 2,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
  },
  modalBackdrop: {
    alignItems: "center",
    backgroundColor: p.overlay,
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  modalMessage: {
    color: p.textSecondary,
    lineHeight: 20,
  },
  modalPanel: {
    backgroundColor: p.surface,
    borderRadius: 8,
    gap: 16,
    maxWidth: 420,
    padding: 18,
    width: "100%",
  },
  modalPrimaryButton: {
    alignItems: "center",
    backgroundColor: p.primary,
    borderRadius: 8,
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  modalPrimaryText: {
    color: p.onPrimary,
    fontWeight: "800",
  },
  modalSecondaryButton: {
    alignItems: "center",
    backgroundColor: p.secondary,
    borderRadius: 8,
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  modalSecondaryText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  modalTitle: {
    color: p.text,
    fontSize: 20,
    fontWeight: "800",
  },
  observationBlock: {
    gap: 8,
  },
  observationInput: {
    backgroundColor: p.surfaceSubtle,
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    color: p.text,
    fontSize: 16,
    minHeight: 72,
    padding: 10,
    textAlignVertical: "top",
  },
  observationToggle: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
  observationToggleText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  offline: {
    backgroundColor: p.warningSurface,
    borderColor: p.warningBorder,
    borderRadius: 8,
    borderWidth: 1,
    color: p.warning,
    lineHeight: 20,
    padding: 10,
  },
  panelName: {
    color: p.text,
    fontSize: 19,
    fontWeight: "800",
  },
  personName: {
    color: p.text,
    fontSize: 16,
    fontWeight: "800",
  },
  personRow: {
    backgroundColor: "transparent",
    borderColor: p.border,
    borderBottomWidth: 1,
    paddingVertical: 14,
    minWidth: 0,
  },
  personText: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  primaryStatusButton: {
    alignItems: "center",
    backgroundColor: p.primary,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16,
  },
  primaryStatusText: {
    color: p.onPrimary,
    fontWeight: "800",
  },
  screen: {
    backgroundColor: p.canvas,
    flex: 1,
  },
  searchBlock: {
    ...manualSearchControlsStyle,
    maxWidth: "100%",
  },
  searchInput: {
    backgroundColor: p.surfaceSubtle,
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    color: p.text,
    ...manualSearchInputLayout,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  secondaryStatusButton: {
    alignItems: "center",
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    flexGrow: 1,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 112,
    paddingHorizontal: 12,
  },
  secondaryStatusText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  smallPrimaryButton: {
    alignItems: "center",
    backgroundColor: p.primary,
    borderRadius: 8,
    minHeight: metrics.controlMinHeight,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  smallPrimaryText: {
    color: p.onPrimary,
    fontWeight: "800",
  },
  smallSecondaryButton: {
    alignItems: "center",
    backgroundColor: p.canvas,
    borderRadius: 8,
    minHeight: metrics.controlMinHeight,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  smallSecondaryText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  sectionTitle: {
    color: p.text,
    fontSize: 16,
    fontWeight: "800",
  },
  statusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    maxWidth: "100%",
  },
  statusMeta: {
    color: p.textSecondary,
  },
  success: {
    color: p.success,
    lineHeight: 20,
  },
  summaryBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  summaryLabel: {
    color: p.textSecondary,
    fontWeight: "700",
    flexShrink: 1,
  },
  summaryValue: {
    color: p.text,
    fontSize: 22,
    fontWeight: "800",
  },
  title: {
    color: p.text,
    fontSize: 24,
    fontWeight: "800",
    flexShrink: 1,
  },
});
}
const baseStyles = createAttendanceBaseStyles();

export function createAttendanceDesktopStyles(p: ThemeColors = colors) {
  const base = createAttendanceBaseStyles(p);
  return StyleSheet.create({
  ...desktopStyleColors(base),
  content: { ...base.content, padding: 24 },
  controlsGroup: { ...base.controlsGroup, width: "100%", borderWidth: 0, padding: 0 },
  dateSummary: { ...base.dateSummary },
  dateBar: { ...base.dateBar, gap: 8 },
  summaryBar: { ...base.summaryBar, padding: 0, borderWidth: 0, gap: 12, flexShrink: 1 },
  contextBlock: { ...base.contextBlock, padding: 0, borderWidth: 0 },
  contextField: { ...base.contextField, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 16 },
  contextLabel: { ...base.contextLabel, color: p.textSecondary },
  checkInPanel: { ...base.checkInPanel, width: "100%" },
  searchBlock: { ...base.searchBlock, alignItems: "stretch", flexDirection: "column", gap: 8, width: "100%", maxWidth: "100%" },
  searchInput: { ...base.searchInput, borderColor: p.controlBorder, color: p.text },
  observationInput: { ...base.observationInput, backgroundColor: p.surfaceSubtle, color: p.text, borderColor: p.controlBorder },
  formActions: { flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "flex-start" },
  primaryStatusButton: { ...base.primaryStatusButton, backgroundColor: p.primary, minWidth: 200 },
  secondaryStatusButton: { ...base.secondaryStatusButton, flexGrow: 0, minWidth: 150, borderColor: p.controlBorder },
  statusGrid: { ...base.statusGrid, flexShrink: 1 },
  personRow: { ...base.personRow, borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, borderColor: p.border, backgroundColor: "transparent", minHeight: 56, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 12 },
  latestRow: { ...base.latestRow, borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, borderColor: p.border, backgroundColor: "transparent", minHeight: 56 },
  personText: { ...base.personText, flexDirection: "column", alignItems: "stretch", gap: 6 },
  personName: { ...base.personName, color: p.text, flex: 1 },
  statusMeta: { ...base.statusMeta, color: p.textSecondary, flexShrink: 1 },
  list: { ...base.list, gap: 0 },
  latestBlock: { ...base.latestBlock, width: "100%" },
  conflictRow: { flexWrap: "wrap", alignItems: "flex-start" },
  conflictActions: { ...base.conflictActions, flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start" },
});
}
const desktopStyles = createAttendanceDesktopStyles();
