import { useIndependentIntentionRecovery } from "../../../lib/use-independent-intention-recovery";
import { IndependentConflictDisclosure, IndependentOperationConflict } from "../../../components/independent-operation-conflict";
import { operationPolicyKey, isOperationalFact, type IndependentResolutionCommand } from "../../../lib/operation-integrity";
import { ExperienceHeading } from "../../../components/shell-experience-heading";
import { actionSurface } from "../../../theme/operational-presentation";
import { metrics, type ThemeColors } from "../../../theme/tokens";
import { colors } from "../../../theme/paint";
import { useFieldAccessibility } from "../../../components/field-accessibility";
import { FormLayout, FormGrid } from "../../../components/form-layout";
import { FieldFrame } from "../../../components/field-frame";
import { FormAction, FormActions } from "../../../components/form-actions";
import {captureWorkflowWriteCommand,workflowWriteMetadata} from "../../../lib/workflow-write-contract";
import {SubjectIdentity} from "../../../components/subject-identity";
import { CodeSearchCacheError } from "../../../lib/workflow-code-search";
import { CodeReader } from "../../../components/code-reader";
import { stateUpdateScheduleMetadata, stateUpdateSchedulesEqual, scheduleForStateUpdateEdit, formatAppliedSchedule, type StateUpdateScheduleMetadata } from "@/lib/state-update-schedule";
import { LocalReportCancellation } from "./local-report-cancellation";
import { useExtraRelations } from "./use-extra-relations";
import { relationValueLabels } from "@/lib/state-update-relations";
import { buildStateUpdateExtraForm, buildStateUpdateExtraSubmit, stateUpdateExtraMetadataErrors, reviewStateUpdateMultipleSelection, unavailableStateUpdateExtraInput } from "@/lib/state-update-extras";
import { CompactSelect, activateCompactCheckboxFromKeyboard } from "@/components/compact-select";
import { DateFieldInput, DateTimeFieldInput, TimeFieldInput } from "@/renderers/records/temporal-input";
import { compositeIdentityKey, selectCompositeIdentity, parseCompositeContextValues, compositeConfirmationKey, hasVerifiedCompositeAbsence } from "@/lib/state-update-identity";
import { StateUpdateFormGrid, StateUpdateReadRows, stateUpdateSubmitLabel } from "./state-update-presentation";
import { StateUpdateConflictValues } from "./state-update-conflict-values";
import { APP_SHELL_WIDE_BREAKPOINT } from "@/lib/app-shell-layout";
import { desktopStyleColors } from "@/lib/desktop-presentation";
import { useContextPreparation } from "./use-context-preparation";
import { usePathname, useLocalSearchParams, useRouter } from "expo-router";
import { attentionDate } from "@/lib/sync-attention";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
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
import { buildStateUpdateCoverageScope, hasSuccessfulHydration, hasCompatibleLocalWorkflow } from "@/lib/app-view-definitions-cache";
import { createClientRequestId } from "@/lib/client-request-id";
import {
  getRelationTargetEntityTypeId,
  buildInitialFormValues,
  RecordFormErrors,
  RecordFormValues,
  validateFormFields,
} from "@/lib/record-form";
import { manualSearchControlsStyle, manualSearchInputLayout, stableSubmitButtonStyle, stableTextInputStyle } from "@/lib/visual-stability";
import {
  EntityDefinition,
  OpcoNetworkError,
  OpcoApiError,
  StateUpdateBatchResult,
  StateUpdateEntry,
  StateUpdateField,
  StateUpdateItem,
  StateUpdateLatestItem,
  StateUpdateResponse,
  StateUpdateWorkflowConfig,
  WorkflowAppView,
} from "@/lib/opco-api";
import { RecordFieldInput } from "@/renderers/records/RecordFieldInput";
import {
  buildEffectiveStateSnapshot,
  stateFieldValidationErrors,
  buildStateUpdateLatestRows,
  buildStateUpdateConflictRows,
  currentStateValue,
  compositeContextInstruction,
  defaultStateValues,
  firstBlockingStateUpdateResult,
  formValueFromStateValue,
  formatLocalDateInput,
  formatStateValueLabel,
  hasSuccessfulStateUpdateResult,
  isStateUpdateVisualRequestCurrent,
  mergeStateUpdateLatestUpdates,
  mergeStateUpdateResponseWithLocalConflicts,
  normalizeStateUpdateSearch,
  resolveStateUpdateOfflineHistoryState,
  shouldSearchStateUpdateSubjects,
  STATE_UPDATE_SEARCH_DEBOUNCE_MS,
  StateUpdateFormValues,
  stateFieldType,
  stateUpdateLatestMatchesSearch,
  stateUpdateConflictLatestItem,
  stateUpdateResolutionFeedback,
  stateUpdateOfflineHistoryMessage,
  StateUpdateOfflineHistoryState,
} from "@/renderers/workflows/state-update/state-update-workflow-logic";
import { AppViewRendererProps } from "@/renderers/types";
import { useExperienceOpeningTelemetry } from "@/renderers/experience-opening";
import { useExperienceActivityReporter } from "@/renderers/use-experience-activity";
import { useSession } from "@/state/session";
import { shouldHandleStateUpdateRefresh } from "@/state/state-update-refresh";
import { stateUpdateRecordToItem, type RejectedStateUpdateCandidate, normalizeStateUpdateLogicalDate, type CachedStateUpdateRecord, type StateUpdateVisibleErrorResolution } from "@/lib/state-update-offline";
import { reportWriteFeedback } from "@/lib/write-feedback";
import {
  createStateUpdateVisibleErrorDiagnostics,
  hideStateUpdateTimeoutAfterConfirmedSync,
  resolveStateUpdateOperationFeedback,
  shouldRenderStateUpdateInlineFeedback,
  shouldShowStateUpdateVisibleErrorDiagnostics,
  stateUpdateLoadErrorMessage,
  stateUpdateRefreshErrorMessage,
  stateUpdateStaleCacheMessage,
  StateUpdateVisibleErrorDiagnostics,
  StateUpdateVisibleErrorOperation,
} from "./state-update-operation-feedback";

type ConflictState = Extract<StateUpdateBatchResult, { result: "CONFLICT" }> & {
  confirmationKey?: string;
  durableRecord?: CachedStateUpdateRecord;
  subjectName: string;
};

type StateValues = StateUpdateFormValues;
const STATE_UPDATE_LATEST_PAGE_SIZE = 20;

export function StateUpdateWorkflow({ appView }: AppViewRendererProps<WorkflowAppView & { config: StateUpdateWorkflowConfig }>) {
  const styles = useStateUpdateStyles();
  const {
    api,
    connectivityStatus,
    definitionCache,
    isAuthSessionRestoring,
    isOperationalCoreReadinessChecking,
    isPendingWorkSyncing,
    ownerKey,
    refreshRecordsSyncSummary,
    selectedContractId,
    stateUpdateReconnectDiagnostics,
    stateUpdateReconnectRefreshKey,
    syncPendingRecords,
    token,
  } = useSession();
  const attentionParams = useLocalSearchParams<{ attentionDate?: string; attentionRecordId?: string; reportDate?: string; reportContext?: string }>();
  const router = useRouter();
  const compositeMode = (typeof appView.config.uniqueness === "object" ? appView.config.uniqueness.mode : appView.config.uniqueness) === "subject-date-fields";
  const targetDate = attentionDate(compositeMode ? attentionParams.reportDate ?? attentionParams.attentionDate : attentionParams.attentionDate);
  const [dateSelection, setDateSelection] = useState({ routeDate: targetDate, value: targetDate ?? (compositeMode ? "" : formatLocalDateInput(new Date())) });
  const date = dateSelection.routeDate === targetDate ? dateSelection.value : targetDate ?? dateSelection.value;
  const cameraIsActive = usePathname() === `/view/${appView.id}`;
  const searchA11y = useFieldAccessibility("Buscar");
  const contextLabelPrefix = useId();
  const [searchText, setSearchText] = useState("");
  const [searchFieldId, setSearchFieldId] = useState<string>();
  const [searchReadId, setSearchReadId] = useState(0);
  const [response, setResponse] = useState<StateUpdateResponse | null>(null);
  const [scheduleReview,setScheduleReview]=useState<import("@/lib/state-update-offline").ReviewStateUpdateScheduleInput|null>(null);
  const [contextSelection, setContextSelection] = useState({ route: attentionParams.reportContext, value: parseCompositeContextValues(attentionParams.reportContext) });
  const identityValues = contextSelection.route === attentionParams.reportContext ? contextSelection.value : parseCompositeContextValues(attentionParams.reportContext);
  function setIdentityValues(next: (current: Record<string,string>) => Record<string,string>) {
    const value = next(identityValues);
    setContextSelection({route: attentionParams.reportContext, value});
    router.setParams({reportContext: JSON.stringify(value)});
  }
  const selectedIdentityJson = JSON.stringify(response?.appView.id === appView.id ? selectCompositeIdentity(response?.identityDefinition, response?.identityFields, identityValues) : undefined);
  const identity = useMemo(() => selectedIdentityJson ? JSON.parse(selectedIdentityJson) as import("@/lib/opco-api").CompositeStateIdentity : undefined, [selectedIdentityJson]);
  const identityKey = compositeIdentityKey(identity);
  const contextReady = !compositeMode || Boolean(identity && attentionDate(date));
  const preparationSourceId = response?.sourceEntityType.id;
  const preparationTargetId = response?.targetEntityType.id;
  const preparationDateFieldId = response?.dateFieldId;
  const preparationUniqueness = response?.uniqueness;
  const preparationHistoryMode = response?.historyMode;
  const writeContractRequirementRef = useRef({scope:"",required:false});
  const writePolicyScope = JSON.stringify([ownerKey,selectedContractId,appView.id]);
  useLayoutEffect(()=>{if(writeContractRequirementRef.current.scope!==writePolicyScope)writeContractRequirementRef.current={scope:writePolicyScope,required:false};},[writePolicyScope]);
  useEffect(()=>{if(response?.workflowWriteContract)writeContractRequirementRef.current.required=true;else if(response?.workflowWriteContract===null)writeContractRequirementRef.current.required=false;},[response?.workflowWriteContract]);
  const preparationScheduleBindingId = response?.schedulePolicy?.bindingId;
  const preparationBatchFingerprint = response?.currentBatchCapabilities?.configurationFingerprint;
  const preparationBatchMax = response?.currentBatchCapabilities?.maxSubjects;
  const preparationInput = useMemo(() => compositeMode && contextReady && identity && preparationSourceId && preparationTargetId && token && ownerKey && selectedContractId
    ? { api, token, store: definitionCache,
        currentBatchCapabilities: preparationBatchFingerprint && preparationBatchMax ? { version:1 as const, maxSubjects:preparationBatchMax, configurationFingerprint:preparationBatchFingerprint } : undefined, scope: { identity, ownerKey, contractId: selectedContractId,
        appViewId: appView.id, sourceEntityTypeId: preparationSourceId, targetEntityTypeId: preparationTargetId,
        date, scheduleBindingId:preparationScheduleBindingId, dateFieldId: preparationDateFieldId, uniqueness: preparationUniqueness, historyMode: preparationHistoryMode } }
    : null, [compositeMode, contextReady, identity, preparationSourceId, preparationTargetId,
      preparationDateFieldId, preparationUniqueness, preparationHistoryMode, preparationScheduleBindingId, preparationBatchFingerprint, preparationBatchMax, api, token, ownerKey, selectedContractId, appView.id, date, definitionCache]);
  const contextPreparation = useContextPreparation({ input: preparationInput, connectivityStatus,
    canPrepare: !isAuthSessionRestoring && !isOperationalCoreReadinessChecking && !isPendingWorkSyncing,
    refreshKey: stateUpdateReconnectRefreshKey });
  const isPreparingContext = contextPreparation.isPreparing;
  const [verifiedOfflineAbsences, setVerifiedOfflineAbsences] = useState<{scope:string;ids:string[]}>({scope:"",ids:[]});
  const [confirmContextExit, setConfirmContextExit] = useState(false);
  const [items, setItems] = useState<StateUpdateItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<(StateUpdateItem & {scheduleSelection?:StateUpdateScheduleMetadata}) | null>(null);
  const [latestPage, setLatestPage] = useState(1);
  const [stateValues, setStateValues] = useState<StateValues>({});
  const [extraValues, setExtraValues] = useState<RecordFormValues>({});
  const [stateErrors, setStateErrors] = useState<Record<string,string>>({});
  const [rejectedCorrection, setRejectedCorrection] = useState<(RejectedStateUpdateCandidate & {scope:string}) | null>(null);
  const [correctionEnabled, setCorrectionEnabled] = useState(false);
  const [extraErrors, setExtraErrors] = useState<RecordFormErrors>({});
  const [unresolvedExtraValues, setUnresolvedExtraValues] = useState<Record<string, string[]>>({});
  const [extraReadIssues, setExtraReadIssues] = useState<RecordFormErrors>({});
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const [durableConflicts, setDurableConflicts] = useState<CachedStateUpdateRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [resolutionFeedback, setResolutionFeedback] = useState<(ReturnType<typeof stateUpdateResolutionFeedback> & { scope: string }) | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [visibleErrorDiagnostics, setVisibleErrorDiagnostics] =
    useState<StateUpdateVisibleErrorDiagnostics | null>(null);
  const [readRequests, setReadRequests] = useState<Record<string, number>>({});
  const contextDefinitionLoads = useRef(new Map<string, Promise<StateUpdateResponse>>());
  const readScope = JSON.stringify([ownerKey, selectedContractId, appView.id, date, ...(compositeMode ? [identityKey] : [])]);
  const activeReadCount = (readRequests[readScope] ?? 0) + Number(isPreparingContext);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [offlineHistoryState, setOfflineHistoryState] = useState<StateUpdateOfflineHistoryState>(null);
  const requestSequenceRef = useRef(0);
  const resolutionScope = JSON.stringify([ownerKey, selectedContractId, appView.id, appView.config.targetEntityTypeId, date, ...(compositeMode ? [identityKey] : [])]);
  const resolutionScopeRef = useRef(resolutionScope);
  useLayoutEffect(() => { resolutionScopeRef.current = resolutionScope; }, [resolutionScope]);
  const resolutionInFlightRef = useRef(false);
  const saveInFlightRef = useRef<object | null>(null);
  const revokedLocalScopeRef = useRef<string | null>(null);
  const resolutionMountedRef = useRef(false);
  useLayoutEffect(() => {
    resolutionMountedRef.current = true;
    return () => { resolutionMountedRef.current = false; };
  }, []);
  const stateUpdateRefreshKeyRef = useRef(stateUpdateReconnectRefreshKey);
  const isOnline = connectivityStatus === "online";
  const independentRecoveryError = useIndependentIntentionRecovery({api, store:definitionCache, online:isOnline,
    ownerKey, token, contractId:selectedContractId, appViewId:appView.id, config:appView.config});

  const visibleResponse = response && response.appView.id === appView.id && (!compositeMode || (contextReady && compositeIdentityKey(response.identityContext) === identityKey)) && (!response.date || normalizeStateUpdateLogicalDate(response.date) === date) ? response : null;
  const relationCatalogs = useExtraRelations({ appView, authGeneration:api.getAuthSessionGeneration(), api, store: definitionCache, token, ownerKey, contractId: selectedContractId,
    fields: visibleResponse?.extraFields ?? [], online: isOnline, scope: resolutionScope });
  const relationReadCount = Object.values(relationCatalogs.catalogs).filter(catalog => catalog.loading).length;
  const presentationExtraFields = (visibleResponse?.extraFields ?? []).map(field => field.type !== "RELATION" ? field : ({ ...field,
    options: (relationCatalogs.catalogs[field.id]?.options ?? []).map((option, order) => ({ ...option, value: option.id, label: option.displayName, active: true, order })),
  }));
  const showVisibleErrorDiagnostics = shouldShowStateUpdateVisibleErrorDiagnostics();
  const currentStateUpdateSyncRunId =
    stateUpdateReconnectDiagnostics.lastStateUpdateActivity?.syncRunId ??
    stateUpdateReconnectDiagnostics.lastStateUpdateSync?.syncRunId ??
    null;
  // Diagnostic writes observe reads; they must not invalidate the read callbacks.
  const currentStateUpdateSyncRunIdRef = useRef(currentStateUpdateSyncRunId);
  useLayoutEffect(() => {
    currentStateUpdateSyncRunIdRef.current = currentStateUpdateSyncRunId;
  }, [currentStateUpdateSyncRunId]);

  const hasDate = Boolean(visibleResponse?.dateFieldId ?? appView.config.dateFieldId);
  const normalizedSearch = normalizeStateUpdateSearch(searchText);
  const submitLabel = stateUpdateSubmitLabel(visibleResponse?.historyMode, Boolean(selectedItem?.current));
  const latest = visibleResponse?.latest ?? [];
  const latestPagination = visibleResponse?.latestPagination;
  const unresolvedCount = visibleResponse
    ? readSummaryCount(visibleResponse, "pendingCount") +
      readSummaryCount(visibleResponse, "failedCount") +
      readSummaryCount(visibleResponse, "conflictCount") +
      readSummaryCount(visibleResponse, "syncingCount")
    : 0;
  const visibleError = hideStateUpdateTimeoutAfterConfirmedSync({
    error,
    lastSync: stateUpdateReconnectDiagnostics.lastStateUpdateSync,
    pendingCount: unresolvedCount,
  }) ? null : error;
  const operationFeedback = resolveStateUpdateOperationFeedback({
    connectivityStatus,
    hasConflict: Boolean(conflict || readSummaryCount(visibleResponse, "conflictCount") > 0),
    isAuthSessionRestoring,
    isReadinessChecking: isOperationalCoreReadinessChecking,
    isSaving,
    isSyncing: isPendingWorkSyncing,
    lastActivity: stateUpdateReconnectDiagnostics.lastStateUpdateActivity,
    lastSync: stateUpdateReconnectDiagnostics.lastStateUpdateSync,
    pendingCount: unresolvedCount,
    successMessage,
    visibleError,
  });
  const experienceErrorCode = contextPreparation.error ? "STATE_UPDATE_CONTEXT_PREPARATION_FAILED" : refreshError
    ? "STATE_UPDATE_REFRESH_FAILED"
    : error && !visibleResponse
      ? "STATE_UPDATE_ACTIVITY_FAILED"
      : null;
  const stateUpdateCoverage = useMemo(() => {
    if (!ownerKey || !selectedContractId || !visibleResponse || visibleResponse.appView.id !== appView.id) return null;
    return {
      scope: buildStateUpdateCoverageScope({
        appViewId: appView.id,
        identity,
        contractId: selectedContractId,
        ownerKey,
        date,
      }, {
        dateFieldId: visibleResponse.dateFieldId,
        historyMode: visibleResponse.historyMode,
        uniqueness: visibleResponse.uniqueness,
        targetEntityTypeId: visibleResponse.targetEntityType.id,
        schedulePolicy:visibleResponse.schedulePolicy,
      }),
      sourceEntityTypeId: visibleResponse.sourceEntityType.id,
    };
  }, [appView.id, date, identity, ownerKey, selectedContractId, visibleResponse]);
  useExperienceActivityReporter(appView, {
    stateUpdateCoverage,
    activeCount: relationReadCount + Math.max(activeReadCount, Number(isLoading) + Number(isSearching)) + Number(isLoadingMore) + Number(isSaving),
    readCount: relationReadCount + activeReadCount + Number(!isOnline && isLoading && !isLoadingMore),
    readMode: visibleResponse ? "refresh" : "initial",
    errorCode: experienceErrorCode,
    result: experienceErrorCode ? "error" : !isLoading && !isSearching && !isLoadingMore && !isSaving ? "success" : null,
  });
  const extraDefinition = useMemo<EntityDefinition | null>(() => {
    if (!response) {
      return null;
    }

    return {
      active: true,
      fields: response.extraFields,
      icon: null,
      id: response.targetEntityType.id,
      name: response.targetEntityType.name,
      slug: response.targetEntityType.id,
    };
  }, [response]);

  const clearVisibleError = useCallback((resolution: StateUpdateVisibleErrorResolution = "cleared_after_success") => {
    setVisibleErrorDiagnostics(null);

    if (ownerKey) {
      void definitionCache.resolveStateUpdateVisibleErrorEvent(ownerKey, resolution).catch(() => undefined);
    }
  }, [definitionCache, ownerKey, setVisibleErrorDiagnostics]);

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
      syncRunId: operation === "refresh" || operation === "sync" ? currentStateUpdateSyncRunIdRef.current : null,
    });

    setVisibleErrorDiagnostics(event);

    if (ownerKey) {
      void definitionCache.recordStateUpdateVisibleErrorEvent(ownerKey, event).catch(() => undefined);
    }
  }, [definitionCache, ownerKey, setVisibleErrorDiagnostics]);

  const recordedPreparationError = useRef<unknown>(null);
  useEffect(() => {
    if (!contextPreparation.error || recordedPreparationError.current === contextPreparation.error) return;
    recordedPreparationError.current = contextPreparation.error;
    recordVisibleError({ error: contextPreparation.error, operation: "refresh", resolution: "refresh_failed" });
  }, [contextPreparation.error, recordVisibleError]);

  const loadOfflineWorkflow = useCallback(async (query: { appendLatest?: boolean; fallbackReason?: "network-load"; page?: number; requestId?: number; search?: string; searchFieldId?: string; subjectRecordId?: string } = {}) => {
    if (!ownerKey || !selectedContractId) {
      setError("Selecciona un contrato antes de abrir este workflow.");
      return false;
    }

    const generation = api.getAuthSessionGeneration();
    const capturedScope = resolutionScope;
    const current = () => api.isAuthSessionCurrent(generation) && resolutionMountedRef.current && resolutionScopeRef.current === capturedScope && isStateUpdateVisualRequestCurrent(requestSequenceRef.current, query.requestId);
    if (revokedLocalScopeRef.current === JSON.stringify([capturedScope,generation])) return false;
    const prepared = await definitionCache.getAppViewDefinition(ownerKey, selectedContractId, appView.id);
    if (!current()) return false;

    if (prepared?.definition.kind !== "state-update") {
      setError(query.fallbackReason === "network-load"
        ? "No fue posible cargar la información. Reintentar"
        : "Abre este workflow con conexion para preparar su uso sin conexion.");
      setResponse(null);
      setItems([]);
      return false;
    }
    const definition = prepared.definition;
    if (compositeMode && !contextReady) {
      setResponse({ appView: { id: appView.id, name: appView.name, slug: appView.slug }, date, dateFieldId: definition.dateFieldId,
        workflowWriteContract:definition.workflowWriteContract,
      ...(definition.schedulePolicy ? {schedulePolicy:definition.schedulePolicy} : {}),
        identityFields: definition.identityFields, identityDefinition: definition.identityDefinition, identityContext: null, contextRequired: true,
        codeSearchField: definition.codeSearchField,
        searchComparison: definition.searchComparison, subjectPresentation:definition.subjectPresentation,
        extraFields: definition.extraFields, stateFields: definition.stateFields, subjectFieldId: definition.subjectFieldId,
        historyMode: definition.historyMode, uniqueness: definition.uniqueness, items: [], latest: [],
        sourceEntityType: { id: definition.sourceEntityTypeId, name: definition.sourceEntityTypeName ?? "Registros" }, targetEntityType: { id: definition.targetEntityTypeId, name: definition.targetEntityTypeName ?? "Registros" } });
      setItems([]);return true;
    }

    const sourceTelemetry = await definitionCache.getSyncTelemetry({
      contractId: selectedContractId,
      entityTypeId: definition.sourceEntityTypeId,
      ownerKey,
    });
    const sourceHydrated = hasSuccessfulHydration(sourceTelemetry);

    const scope = buildStateUpdateCoverageScope({
      appViewId: appView.id,
      identity,
      contractId: selectedContractId,
      date,
      ownerKey,
    }, definition);
    const scheduleContext=definition.schedulePolicy ? await definitionCache.getStateUpdateScheduleContext?.({...scope,policy:definition.schedulePolicy}) : null;
    const latestPageToLoad = query.page ?? 1;
    const [summary, latestResult, localConflicts, storedCoverage, currentCoverage] = await Promise.all([
      definitionCache.getStateUpdateSummary(scope),
      definitionCache.listStateUpdateLatest({
        ...scope,
        page: latestPageToLoad,
        pageSize: STATE_UPDATE_LATEST_PAGE_SIZE,
        search: query.search,
        searchFieldId: query.searchFieldId,
      }),
      definitionCache.listStateUpdateConflicts(scope),
      definitionCache.getStateUpdateSnapshotCoverage(scope),
      compositeMode ? definitionCache.getStateUpdateCurrentCoverage({...scope,sourceEntityTypeId:definition.sourceEntityTypeId}) : null,
    ]);
    const effectiveCoverage = resolveStateUpdateOfflineHistoryState({
      cachedRecordCount: Math.max(latestResult.items.length, summary.totalRegistered),
      storedCoverage: storedCoverage?.status,
    });
    let nextItems: StateUpdateItem[] = [];

    if (sourceHydrated && query.search) {
      nextItems = await definitionCache.searchStateUpdateSubjects({
        ...scope,
        search: query.search,
        searchFieldId: query.searchFieldId,
        sourceEntityTypeId: definition.sourceEntityTypeId,
      });
    }

    if (sourceHydrated && query.subjectRecordId) {
      nextItems = await definitionCache.searchStateUpdateSubjects({
          ...scope,
          search: "",
          sourceEntityTypeId: definition.sourceEntityTypeId,
        })
        .then((results) => results.filter((item) => item.subject.id === query.subjectRecordId));
    }

    if (!current()) {
      return false;
    }

    if (compositeMode) setVerifiedOfflineAbsences({scope:readScope,ids:Object.entries(currentCoverage?.subjects ?? {}).filter(([,authority])=>hasVerifiedCompositeAbsence(authority)).map(([id])=>id)});
    const nextResponse: StateUpdateResponse = {
      appView: {
        id: appView.id,
        name: appView.name,
        slug: appView.slug,
      },
      workflowWriteContract:definition.workflowWriteContract,
      ...(definition.schedulePolicy ? {schedulePolicy:definition.schedulePolicy,scheduleResolution:scheduleContext?.resolution} : {}),
      date: scope.date,
      dateField: definition.dateFieldId
        ? [...definition.stateFields.map((field) => ({
            id: field.fieldId,
            key: field.fieldId,
            name: field.label,
            options: [],
            order: 0,
            required: field.required,
            type: field.type ?? "DATE",
          })), ...definition.extraFields].find((field) => field.id === definition.dateFieldId) ?? null
        : null,
      codeSearchField: definition.codeSearchField,
        searchComparison: definition.searchComparison, subjectPresentation:definition.subjectPresentation,
      dateFieldId: definition.dateFieldId,
      ...(definition.schedulePolicy ? {schedulePolicy:definition.schedulePolicy} : {}),
        identityFields: definition.identityFields, identityDefinition: definition.identityDefinition, identityContext: identity,
      extraFields: definition.extraFields,
      historyMode: definition.historyMode,
      items: nextItems,
      latest: latestResult.items,
      latestPagination: latestResult.pagination,
      sourceEntityType: {
        id: definition.sourceEntityTypeId,
        name: definition.sourceEntityTypeName ?? "Registros",
      },
      stateFields: definition.stateFields,
      subjectFieldId: definition.subjectFieldId,
      summary: {
        conflictCount: summary.conflictCount,
        failedCount: summary.failedCount,
        pendingCount: summary.pendingCount,
        syncingCount: summary.syncingCount,
        totalRegistered: summary.totalRegistered,
      },
      targetEntityType: {
        id: definition.targetEntityTypeId,
        name: definition.targetEntityTypeName ?? "Actualizaciones",
      },
      uniqueness: definition.uniqueness,
    };
    const visibleLocalConflicts = filterStateUpdateConflictsForQuery(localConflicts, query, nextResponse);
    const nextVisibleResponse = mergeStateUpdateResponseWithLocalConflicts(nextResponse, visibleLocalConflicts);
    setResponse((current) => {
      const local = query.appendLatest && current
        ? {...nextVisibleResponse,latest:mergeStateUpdateLatestUpdates(current.latest ?? [],nextVisibleResponse.latest ?? [])}
        : nextVisibleResponse;
      // A local projection is not a new capability negotiation. Retain the last
      // compatible remote batch hint; Core still verifies its fingerprint.
      return current?.appView.id === appView.id && current.sourceEntityType.id === local.sourceEntityType.id && current.targetEntityType.id === local.targetEntityType.id
        ? {...local,currentBatchCapabilities:current.currentBatchCapabilities} : local;
    });
    setDurableConflicts(query.searchFieldId ? localConflicts : visibleLocalConflicts);
    setItems(nextItems);
    setLatestPage(latestPageToLoad);
    setOfflineHistoryState(effectiveCoverage);

    const hasCachedWorkflowData = sourceHydrated || (nextResponse.latest ?? []).length > 0 || summary.totalRegistered > 0;

    if (!hasCachedWorkflowData) {
      setError(query.fallbackReason === "network-load"
        ? "No fue posible cargar la información. Reintentar"
        : "Abre este workflow con conexion para preparar sus datos sin conexion.");
      return false;
    } else if (visibleLocalConflicts.length > 0) {
      setError(`${visibleLocalConflicts.length} conflictos por resolver.`);
    }

    return true;
  }, [api, resolutionScope, identity, contextReady, compositeMode, appView.id, appView.name, appView.slug, date, definitionCache, ownerKey, selectedContractId, setError, setItems, setDurableConflicts, setLatestPage, setOfflineHistoryState, readScope, setVerifiedOfflineAbsences]);

  const loadWorkflow = useCallback(async (query: { appendLatest?: boolean; operation?: StateUpdateVisibleErrorOperation; page?: number; search?: string; searchFieldId?: string; subjectRecordId?: string } = {}) => {
    if (!token || !selectedContractId) {
      setError("Selecciona un contrato antes de abrir este workflow.");
      setIsLoading(false);
      return;
    }

    const generation = api.getAuthSessionGeneration(), capturedScope = resolutionScope;
    const current = () => api.isAuthSessionCurrent(generation) && resolutionMountedRef.current && resolutionScopeRef.current === capturedScope && isStateUpdateVisualRequestCurrent(requestSequenceRef.current, requestId);
    let localPresented = false;
    const activityScope = JSON.stringify([ownerKey, selectedContractId, appView.id, date, ...(compositeMode ? [identityKey] : [])]);
    if (!query.appendLatest) setReadRequests(current => ({ ...current, [activityScope]: (current[activityScope] ?? 0) + 1 }));
    const requestId = ++requestSequenceRef.current;
    const hasSearch = Boolean(query.search);
    const latestPageToLoad = query.page ?? 1;
    const operation = query.operation ?? (hasSearch ? "search" : query.subjectRecordId ? "source-load" : "load-workflow");

    if (hasSearch) {
      setIsSearching(true);
    } else {
      setIsLoading(true);
    }
    if (query.appendLatest) {
      setIsLoadingMore(true);
    }

    if (operation === "refresh") {
      setRefreshError(null);
    } else {
      setError(null);
      setRefreshError(null);
    }

    try {
      if (!isOnline) {
        await loadOfflineWorkflow({ ...query, requestId });
        return;
      }

      const prepared = ownerKey ? await definitionCache.getAppViewDefinition(ownerKey, selectedContractId, appView.id) : null;
      if (!current()) return;
      if (ownerKey && hasCompatibleLocalWorkflow({cached:prepared,ownerKey,contractId:selectedContractId,appView})) {
        localPresented = await loadOfflineWorkflow({...query,requestId});
        if (!current()) return;
        if (localPresented) { setIsLoading(false); setIsSearching(false); setIsLoadingMore(false); }
      }

      const queryInput = {
        date: hasDate && date && contextReady ? date : undefined,
        identity: contextReady ? identity : undefined,
        page: latestPageToLoad,
        pageSize: STATE_UPDATE_LATEST_PAGE_SIZE,
        search: contextReady ? query.search : undefined,
        ...(contextReady && query.search && query.searchFieldId !== undefined ? { searchFieldId: query.searchFieldId } : {}),
        subjectRecordId: contextReady ? query.subjectRecordId : undefined,
      };
      const definitionKey = JSON.stringify([ownerKey, selectedContractId, appView.id, appView.config]);
      let definitionLoad = compositeMode && !contextReady ? contextDefinitionLoads.current.get(definitionKey) : undefined;
      if (!definitionLoad) {
        definitionLoad = api.getStateUpdateWorkflow(token, selectedContractId, appView.id, queryInput);
        if (compositeMode && !contextReady) {
          contextDefinitionLoads.current.set(definitionKey, definitionLoad);
          void definitionLoad.catch(() => contextDefinitionLoads.current.delete(definitionKey));
        }
      }
      const nextResponse = await definitionLoad;

      if (!current()) {
        return;
      }

      revokedLocalScopeRef.current = null;
      if (nextResponse.uniqueness === "subject-date-fields" && nextResponse.contextRequired) {
        setResponse(nextResponse);setItems([]);
        if (ownerKey) await definitionCache.upsertAppViewDefinition({ appViewId: appView.id, appViewType: "WORKFLOW", workflowKey: "state-update", ownerKey, contractId: selectedContractId,
          status: "ready", lastPreparedAt: new Date().toISOString(), definition: { appView, kind: "state-update", codeSearchField: nextResponse.codeSearchField, subjectPresentation:nextResponse.subjectPresentation, searchComparison:nextResponse.searchComparison, sourceEntityTypeId: nextResponse.sourceEntityType.id,
            sourceEntityTypeName: nextResponse.sourceEntityType.name, targetEntityTypeId: nextResponse.targetEntityType.id, targetEntityTypeName: nextResponse.targetEntityType.name,
            dateFieldId: nextResponse.dateFieldId, subjectFieldId: nextResponse.subjectFieldId, stateFields: nextResponse.stateFields, extraFields: nextResponse.extraFields,
            workflowWriteContract:nextResponse.workflowWriteContract,schedulePolicy:nextResponse.schedulePolicy, identityFields: nextResponse.identityFields, identityDefinition: nextResponse.identityDefinition, historyMode: nextResponse.historyMode, uniqueness: nextResponse.uniqueness } });
        return;
      }
      const localConflicts = ownerKey
        ? await definitionCache.listStateUpdateConflicts({
            appViewId: appView.id,
            identity,
            contractId: selectedContractId,
            date: normalizeStateUpdateLogicalDate(nextResponse.date),
            ownerKey,
            targetEntityTypeId: nextResponse.targetEntityType.id,
          })
        : [];

      if (!current()) {
        return;
      }

      const visibleLocalConflicts = filterStateUpdateConflictsForQuery(localConflicts, query, nextResponse);
      const nextVisibleResponse = mergeStateUpdateResponseWithLocalConflicts(nextResponse, visibleLocalConflicts);

      if (!localPresented) {
      setResponse((current) => query.appendLatest && current
        ? {
            ...nextVisibleResponse,
            latest: mergeStateUpdateLatestUpdates(current.latest ?? [], nextVisibleResponse.latest ?? []),
          }
        : nextVisibleResponse);
      setDurableConflicts(query.searchFieldId ? localConflicts : visibleLocalConflicts);
      setItems(nextVisibleResponse.items);
      setLatestPage(latestPageToLoad);
      setOfflineHistoryState(null);
      setRefreshError(null);
      clearVisibleError();
      }
      if (ownerKey) {
        if(nextResponse.workflowWriteContract !== undefined || nextResponse.schedulePolicy || nextResponse.codeSearchField || nextResponse.searchComparison) await definitionCache.upsertAppViewDefinition({appViewId:appView.id,appViewType:"WORKFLOW",workflowKey:"state-update",ownerKey,contractId:selectedContractId,status:"ready",lastPreparedAt:new Date().toISOString(),definition:{appView,kind:"state-update",codeSearchField:nextResponse.codeSearchField,subjectPresentation:nextResponse.subjectPresentation, searchComparison:nextResponse.searchComparison,sourceEntityTypeId:nextResponse.sourceEntityType.id,sourceEntityTypeName:nextResponse.sourceEntityType.name,targetEntityTypeId:nextResponse.targetEntityType.id,targetEntityTypeName:nextResponse.targetEntityType.name,subjectFieldId:nextResponse.subjectFieldId,dateFieldId:nextResponse.dateFieldId,stateFields:nextResponse.stateFields,extraFields:nextResponse.extraFields,identityFields:nextResponse.identityFields,identityDefinition:nextResponse.identityDefinition,historyMode:nextResponse.historyMode,uniqueness:nextResponse.uniqueness,workflowWriteContract:nextResponse.workflowWriteContract,schedulePolicy:nextResponse.schedulePolicy}});
        const pagination = nextResponse.latestPagination ?? {
          hasMore: false,
          page: latestPageToLoad,
          pageSize: Math.max(1, nextResponse.latest?.length ?? 0),
          total: nextResponse.latest?.length ?? 0,
        };
        const snapshotResult = await definitionCache.upsertStateUpdateSnapshot({
          subjectPresentation:nextResponse.subjectPresentation,
          appViewId: appView.id,
          identity,
          schedulePolicy:nextResponse.schedulePolicy, scheduleResolution:nextResponse.scheduleResolution,
          complete: !query.search && !query.subjectRecordId && pagination.page === 1 && !pagination.hasMore,
          expectedRemoteEventCount: pagination.page === 1 && !pagination.hasMore ? pagination.total : undefined,
          contractId: selectedContractId,
          date: normalizeStateUpdateLogicalDate(nextResponse.date),
          dateFieldId: nextResponse.dateFieldId,
          historyMode: nextResponse.historyMode,
          uniqueness: nextResponse.uniqueness,
          projectionDefinition: {
            sourceEntityTypeId: nextResponse.sourceEntityType.id, subjectFieldId: nextResponse.subjectFieldId,
            identityFields: nextResponse.identityFields, identityDefinition: nextResponse.identityDefinition,
            dateFieldId: nextResponse.dateFieldId, stateFields: nextResponse.stateFields, extraFields: nextResponse.extraFields,
          },
          items: nextResponse.items,
          latest: nextResponse.latest ?? [],
          ownerKey,
          targetEntityTypeId: nextResponse.targetEntityType.id,
        });
        if (!query.search && !query.subjectRecordId) {
          await definitionCache.markStateUpdateSnapshotCoverage({
            dateFieldId: nextResponse.dateFieldId,
            historyMode: nextResponse.historyMode,
            uniqueness: nextResponse.uniqueness,
            snapshotResult,
            appViewId: appView.id,
            identity,
            contractId: selectedContractId,
            date: normalizeStateUpdateLogicalDate(nextResponse.date),
            ownerKey,
            pagination,
            targetEntityTypeId: nextResponse.targetEntityType.id,
          });
        }
      }
      if (localPresented && current()) {
        await loadOfflineWorkflow({...query,requestId});
        if (current()) setResponse(value => value?.appView.id === appView.id ? {...value,currentBatchCapabilities:nextResponse.currentBatchCapabilities} : value);
      }
    } catch (nextError) {
      if (current()) {
        if (nextError instanceof OpcoApiError && (nextError.status === 401 || nextError.status === 403)) {
          revokedLocalScopeRef.current = JSON.stringify([capturedScope,generation]);
          setSelectedItem(null); setResponse(null); setItems([]);
          setError(stateUpdateLoadErrorMessage(nextError, connectivityStatus));
          return;
        }
        recordVisibleError({
          error: nextError,
          operation,
          resolution: operation === "refresh" ? "refresh_failed" : "unresolved",
        });

        if (isOnline && nextError instanceof OpcoNetworkError && isStateUpdateReadOperation(operation)) {
          let loadedFromCache: boolean;
          try { loadedFromCache = await loadOfflineWorkflow({ ...query, fallbackReason: "network-load", requestId }); }
          catch (cacheError) {
            if (!(cacheError instanceof CodeSearchCacheError)) throw cacheError;
            if (current()) { setError(cacheError.message); setRefreshError(null); }
            return;
          }

          if (loadedFromCache) {
            setError(null);
            setRefreshError(stateUpdateStaleCacheMessage(nextError));
          } else {
            setError(stateUpdateLoadErrorMessage(nextError, connectivityStatus));
            setRefreshError(null);
          }
        } else if (operation === "refresh") {
          setRefreshError(stateUpdateRefreshErrorMessage(nextError));
        } else {
          setError(stateUpdateLoadErrorMessage(nextError, connectivityStatus));
        }
      }
    } finally {
      if (!query.appendLatest) setReadRequests(current => {
        const next = { ...current };
        if ((next[activityScope] ?? 0) <= 1) delete next[activityScope];
        else next[activityScope] -= 1;
        return next;
      });
      if (current()) {
        setIsLoading(false);
        setIsSearching(false);
        setIsLoadingMore(false);
      }
    }
  }, [resolutionScope, api, appView, identity, identityKey, contextReady, compositeMode, clearVisibleError, connectivityStatus, date, definitionCache, hasDate, isOnline, loadOfflineWorkflow, ownerKey, recordVisibleError, selectedContractId, token, setDurableConflicts, setError, setIsLoading, setIsLoadingMore, setIsSearching, setItems, setLatestPage, setOfflineHistoryState, setReadRequests, setRefreshError, setResponse]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      void loadWorkflow();
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [loadWorkflow]);

  useEffect(() => {
    const previousKey = stateUpdateRefreshKeyRef.current;

    stateUpdateRefreshKeyRef.current = stateUpdateReconnectRefreshKey;

    if (!shouldHandleStateUpdateRefresh({
      currentKey: stateUpdateReconnectRefreshKey,
      previousKey,
    })) {
      return;
    }

    const timeoutId = setTimeout(() => {
      if (shouldSearchStateUpdateSubjects(searchText)) {
        void loadWorkflow({ operation: "refresh", search: normalizeStateUpdateSearch(searchText), searchFieldId });
        return;
      }

      void loadWorkflow({ operation: "refresh" });
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [loadWorkflow, searchText, searchFieldId, stateUpdateReconnectRefreshKey]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (!shouldSearchStateUpdateSubjects(searchText)) {
        setItems([]);
        setIsSearching(false);
        void loadWorkflow({ operation: "search", page: 1 });
        return;
      }

      void loadWorkflow({ operation: "search", page: 1, search: normalizeStateUpdateSearch(searchText), searchFieldId });
    }, STATE_UPDATE_SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeoutId);
  }, [loadWorkflow, searchText, searchFieldId, searchReadId]);

  function setDate(next: string | ((current: string) => string)) {
    const value = typeof next === "function" ? next(date) : next;
    if (compositeMode && value === date) return;
    setDateSelection({ routeDate: targetDate, value });
    if (compositeMode) {
      requestSequenceRef.current += 1;
      setItems([]);setSelectedItem(null);setConflict(null);setDurableConflicts([]);
      setSuccessMessage(null);setError(null);setRefreshError(null);setResolutionFeedback(null);
      router.setParams({ reportDate: value });
    }
  }

  function clearEditor() {
    setStateErrors({});setRejectedCorrection(null);setCorrectionEnabled(false);
    setItems([]);
    setSelectedItem(null);
    setStateValues(response ? defaultStateValues(response.stateFields) : {});
    setExtraValues(extraDefinition ? buildInitialFormValues(extraDefinition) : {});
    setExtraReadIssues({}); setUnresolvedExtraValues({});
    setExtraErrors({});
    setConflict(null);
  }

  function unavailableCompositeAbsence(item: StateUpdateItem) {
    return compositeMode && !item.current &&
      !(verifiedOfflineAbsences.scope === readScope && verifiedOfflineAbsences.ids.includes(item.subject.id)) &&
      !hasVerifiedCompositeAbsence(contextPreparation.coverage?.subjects[item.subject.id]);
  }
  async function selectSubject(item: StateUpdateItem) {
    const selectedScope = resolutionScope;
    const candidate = attentionParams.attentionRecordId && ownerKey && selectedContractId && definitionCache.getRejectedStateUpdateCandidate
      ? await definitionCache.getRejectedStateUpdateCandidate({ownerKey,contractId:selectedContractId,appViewId:appView.id,targetEntityTypeId:appView.config.targetEntityTypeId,
          date:hasDate?date:undefined,identity,historyMode:response?.historyMode,uniqueness:response?.uniqueness,subjectRecordId:item.subject.id,
          ...(attentionParams.attentionRecordId?{localRecordId:attentionParams.attentionRecordId}:{})}) : null;
    if (resolutionScopeRef.current !== selectedScope || !resolutionMountedRef.current) return;
    setRejectedCorrection(candidate ? {...candidate,scope:selectedScope} : null);setCorrectionEnabled(false);setStateErrors({});
    if (candidate) item=stateUpdateRecordToItem(candidate.record);
    if (unavailableCompositeAbsence(item)) { setError("Prepara este contexto con conexión antes de crear un reporte sin conexión.");return; }
    if(response?.schedulePolicy && isOnline && !item.current && ownerKey && selectedContractId && definitionCache.getStateUpdateScheduleReviewCandidate) {
      const capturedScope=resolutionScope;
      const local=await definitionCache.getStateUpdateScheduleReviewCandidate({ownerKey,contractId:selectedContractId,appViewId:appView.id,targetEntityTypeId:response.targetEntityType.id,
        date,dateFieldId:response.dateFieldId,uniqueness:response.uniqueness,historyMode:response.historyMode,identity,subjectRecordId:item.subject.id});
      if(resolutionScopeRef.current!==capturedScope || !resolutionMountedRef.current)return;
      if(local)item=local;
    }
    let scheduleSelection:StateUpdateScheduleMetadata;
    try { scheduleSelection=scheduleForStateUpdateEdit(response??{},item.current); }
    catch(error){setError(error instanceof Error?error.message:"Horario no disponible.");return;}
    setSelectedItem({...item,scheduleSelection});
    setConflict(null);
    setError(null);
    setRefreshError(null);
    setSuccessMessage(null);
    setResolutionFeedback(null);
    setStateValues(initialStateValues(response, item));
    const extras = extraDefinition ? buildStateUpdateExtraForm(extraDefinition, item.current?.extraValues, item.current?.extraValuesFormat) : { values: {}, issues: {}, unresolvedValues: {} };
    setExtraValues(extras.values);
    setExtraReadIssues(extras.issues); setUnresolvedExtraValues(extras.unresolvedValues ?? {});
    setExtraErrors(extras.issues);

    await loadWorkflow({ operation: "source-load", subjectRecordId: item.subject.id });
  }

  function setExtraValue(key: string, value: string | boolean | string[]) {
    const field = response?.extraFields.find(field => field.key === key);
    let unresolved = unresolvedExtraValues[key] ?? [];
    if (field?.type === "MULTISELECT" && Array.isArray(value)) {
      const reviewed = reviewStateUpdateMultipleSelection(field, value, unresolved);
      value = reviewed.values; unresolved = reviewed.unresolved;
      setUnresolvedExtraValues(current => ({ ...current, [key]: reviewed.unresolved }));
    }
    setExtraValues((current) => ({ ...current, [key]: value }));
    setExtraReadIssues(current => { const next = { ...current }; if (!unresolved.length) delete next[key]; return next; });
    setExtraErrors((current) => {
      const next = { ...current };
      delete next[key];

      return next;
    });
  }

  async function openScheduleReview() {
    if(!ownerKey || !selectedContractId || !selectedItem?.current || !visibleResponse?.schedulePolicy || !definitionCache.reviewStateUpdateSchedule) return;
    const capturedScope=resolutionScope;
    const record=await definitionCache.getCachedRecord({ownerKey,contractId:selectedContractId,entityTypeId:visibleResponse.targetEntityType.id,recordId:selectedItem.current.recordId});
    const clientRequestId=record?.values.clientRequestId;
    if(resolutionScopeRef.current!==capturedScope || !resolutionMountedRef.current) return;
    try {
      const previous=stateUpdateScheduleMetadata(selectedItem.current).scheduleApplication;
      const next=scheduleForStateUpdateEdit(visibleResponse,null).scheduleApplication;
      if(!record || record.syncStatus!=="failed" || record.syncErrorCode!=="SCHEDULE_REVISION_CHANGED" || typeof clientRequestId!=="string" || !clientRequestId || !previous || !next) throw new Error("Sólo puede revisarse una alta rechazada explícitamente por un cambio de horario. Los envíos inciertos se conservan.");
      if(stateUpdateSchedulesEqual({scheduleApplication:previous},{scheduleApplication:next}))throw new Error("No hay una revisión diferente preparada. Actualiza el contexto con conexión; la intención original se conserva.");
      setScheduleReview({ownerKey,contractId:selectedContractId,appViewId:appView.id,targetEntityTypeId:visibleResponse.targetEntityType.id,date,dateFieldId:visibleResponse.dateFieldId,identity,
        localRecordId:record.localId,subjectRecordId:selectedItem.subject.id,clientRequestId,previousApplication:previous,application:next});
    }catch(error){setError(error instanceof Error?error.message:"No fue posible revisar el horario.");}
  }
  async function confirmScheduleReview() {
    if(!scheduleReview || isSaving || resolutionInFlightRef.current || !definitionCache.reviewStateUpdateSchedule) return;
    const selected=scheduleReview, capturedScope=resolutionScope;
    if(selected.ownerKey!==ownerKey || selected.contractId!==selectedContractId || selected.appViewId!==appView.id || selected.date!==date || compositeIdentityKey(selected.identity)!==identityKey) {setScheduleReview(null);return;}
    resolutionInFlightRef.current=true;
    setIsSaving(true);
    try {
      await definitionCache.reviewStateUpdateSchedule(selected);
      if(resolutionScopeRef.current!==capturedScope || !resolutionMountedRef.current) return;
      setScheduleReview(null);clearEditor();await refreshRecordsSyncSummary();
      if(isOnline){await syncPendingRecords();await loadWorkflow({operation:"refresh"});}
    }catch(error){if(resolutionScopeRef.current===capturedScope)setError(error instanceof Error?error.message:"El cambio se conserva para revisión.");}
    finally{resolutionInFlightRef.current=false;if(resolutionMountedRef.current)setIsSaving(false);}
  }

  async function saveSelected(overwrite = false, expectedUpdatedAt?: string) {
    if (!response || !selectedItem || !selectedContractId || isSaving || saveInFlightRef.current || !contextReady) {
      return;
    }

    if (rejectedCorrection && (!correctionEnabled || rejectedCorrection.scope !== resolutionScope)) {
      setError("Selecciona Corregir registro para revisar la intención rechazada.");return;
    }
    let selectedSchedule:StateUpdateScheduleMetadata;
    try {
      selectedSchedule=selectedItem.scheduleSelection ?? scheduleForStateUpdateEdit(response,selectedItem.current);
    } catch (error) {
      setError(error instanceof Error ? error.message : "El horario guardado requiere revisión.");
      return;
    }

    const stateSnapshot = buildEffectiveStateSnapshot({
      currentStateValues: selectedItem.current?.stateValues,
      fields: response.stateFields,
      formValues: stateValues,
    });
    setStateErrors(stateFieldValidationErrors({currentStateValues:selectedItem.current?.stateValues,fields:response.stateFields,formValues:stateValues}));
    const nextExtraErrors = { ...validateFormFields(response.extraFields, extraValues), ...extraReadIssues, ...stateUpdateExtraMetadataErrors(response.extraFields) };

    if (stateSnapshot.error || Object.keys(nextExtraErrors).length > 0) {
      setExtraErrors(nextExtraErrors);
      setError(stateSnapshot.error);
      return;
    }

    if (!stateSnapshot.hasChanges && response.extraFields.length === 0) {
      setError("No hay cambios para guardar.");
      return;
    }

    const selectedScope = resolutionScope;
    const savingScope = resolutionScope, savingAuth = api.getAuthSessionGeneration();
    if (!api.isAuthSessionCurrent(savingAuth) || revokedLocalScopeRef.current === JSON.stringify([savingScope,savingAuth])) return;
    const action = {};
    saveInFlightRef.current = action;
    const current = () => saveInFlightRef.current === action && resolutionMountedRef.current && resolutionScopeRef.current === savingScope && api.isAuthSessionCurrent(savingAuth);
    setIsSaving(true);
    try {
    if (compositeMode && selectedItem.current && !overwrite && !rejectedCorrection) {
      const cached = ownerKey ? await definitionCache.getCachedRecord({ ownerKey, contractId: selectedContractId, entityTypeId: response.targetEntityType.id, recordId: selectedItem.current.recordId }) : null;
      if (resolutionScopeRef.current !== selectedScope || !resolutionMountedRef.current) return;
      if (!cached || cached.serverId) {
        setConflict({ confirmationKey: compositeConfirmationKey(selectedScope, selectedItem.subject.id, selectedItem.current.updatedAt, stateSnapshot.stateValues, buildStateUpdateExtraSubmit(response.extraFields, extraValues), selectedItem.current), result: "CONFLICT", subjectRecordId: selectedItem.subject.id, subjectName: selectedItem.subject.displayName,
          existing: selectedItem.current, requested: { extraValuesFormat: "field-value", stateValues: stateSnapshot.stateValues.map(v => ({ ...v, label: null, optionId: v.optionId ?? null })), extraValues: buildStateUpdateExtraSubmit(response.extraFields, extraValues) } });
        return;
      }
    }
    let writeMetadata;
    try { writeMetadata = overwrite && conflict ? workflowWriteMetadata(conflict.requested) : captureWorkflowWriteCommand(response.workflowWriteContract,Boolean(appView.config.workflowWritePolicy)||writeContractRequirementRef.current.required); }
    catch(error) { setError(error instanceof Error ? error.message : "Actualiza la experiencia antes de guardar.");return; }
    const entry: StateUpdateEntry = {
      ...writeMetadata,
      ...selectedSchedule,
      identity,
      expectedUpdatedAt,
      extraValues: buildStateUpdateExtraSubmit(response.extraFields, extraValues),
      overwrite,
      stateValues: stateSnapshot.stateValues,
      subjectRecordId: selectedItem.subject.id,
    };

    setIsSaving(true);
    setError(null);
    setRefreshError(null);
    setSuccessMessage(null);
    setResolutionFeedback(null);

      const knownFact = isOperationalFact(appView.config) || Boolean(ownerKey && await definitionCache.hasIndependentPolicyFence?.({ownerKey,contractId:selectedContractId,appViewId:appView.id,targetEntityTypeId:response.targetEntityType.id}));
      const prepared = isOnline && !compositeMode && !knownFact && !rejectedCorrection && ownerKey
        ? await definitionCache.getAppViewDefinition(ownerKey,selectedContractId,appView.id) : null;
      if (!current()) return;
      const localCompatible = Boolean(ownerKey && hasCompatibleLocalWorkflow({cached:prepared,ownerKey,contractId:selectedContractId,appView}));
      if (!isOnline || compositeMode || knownFact || rejectedCorrection || localCompatible) {
        if (!ownerKey) {
          return;
        }

        const localRecord = await definitionCache.saveStateUpdateLocally({
          ...(isOperationalFact(appView.config)?{independentOperation:{version:1 as const,kind:expectedUpdatedAt?"UPDATE" as const:"CREATE" as const,policyKey:operationPolicyKey(appView.config)}}:{}),
          ...(!rejectedCorrection&&knownFact&&selectedItem.current?.localExpectedUpdatedAt===null?{targetLocalRecordId:selectedItem.current.recordId,editLocalIntent:true as const}:{}),
          ...(rejectedCorrection ? {targetLocalRecordId:rejectedCorrection.record.localRecordId, correctRejectedRequestId:rejectedCorrection.record.clientRequestId,
            assertCorrectionActive:()=>resolutionMountedRef.current && resolutionScopeRef.current===savingScope && api.isAuthSessionCurrent(savingAuth)} : {}),
          ...selectedSchedule,
      ...workflowWriteMetadata(entry),
          appViewId: appView.id,
          identity,
          contractId: selectedContractId,
          date: hasDate ? date : undefined,
          expectedUpdatedAt: rejectedCorrection ? null : !overwrite && selectedItem.current?.localExpectedUpdatedAt !== undefined
            ? selectedItem.current.localExpectedUpdatedAt : expectedUpdatedAt ?? selectedItem.current?.updatedAt ?? null,
          preserveIdenticalConfirmedIntent: compositeMode,
          extraValues: buildStateUpdateExtraSubmit(response.extraFields, extraValues),
          historyMode: response.historyMode,
          overwrite,
          ownerKey,
          stateFields: response.stateFields,
          stateValues: stateSnapshot.stateValues,
          subjectDisplayName: selectedItem.subject.displayName,
          subjectRecordId: selectedItem.subject.id,
          targetEntityTypeId: response.targetEntityType.id,
          uniqueness: response.uniqueness,
        });
        if (!current()) return;
        reportWriteFeedback({ appViewId: appView.id, appViewTitle: appView.name, contractId: selectedContractId, kind: "local-saved", ownerKey });
        insertSavedLatestItem({
          ...stateUpdateScheduleMetadata(localRecord),
          recordId: localRecord.localRecordId,
          stateValues: stateSnapshot.stateValues,
          subject: selectedItem.subject,
          updatedAt: new Date().toISOString(),
        });
        clearVisibleError();
        clearEditor();
        // SQLite and outbox have committed. Delivery and indicators do not own
        // this editor; the shared sync lifecycle publishes its current refresh.
        void Promise.resolve().then(() => refreshRecordsSyncSummary()).catch(() => undefined);
        if (isOnline) void syncPendingRecords().catch(() => undefined);
        return;
      }

      if (!token) {
        return;
      }

      const result = await api.saveStateUpdateWorkflow(token, selectedContractId, appView.id, {
        clientRequestId: createClientRequestId(),
        date: hasDate ? date : undefined,
        ...entry,
      });
      if (!current()) return;
      const blockingResult = firstBlockingStateUpdateResult(result.results);

      if (blockingResult?.result === "ERROR") {
        setError(blockingResult.message);
        return;
      }

      if (blockingResult?.result === "CONFLICT") {
        setConflict({ ...blockingResult, subjectName: selectedItem.subject.displayName });
        return;
      }

      if (hasSuccessfulStateUpdateResult(result.results)) {
        if (ownerKey) {
          reportWriteFeedback({ appViewId: appView.id, appViewTitle: appView.name, contractId: selectedContractId, kind: "server-confirmed", ownerKey });
        }
        const successfulResult = result.results.find((item): item is Extract<StateUpdateBatchResult, { result: "CREATED" | "UPDATED" | "UNCHANGED" }> =>
          item.result === "CREATED" || item.result === "UPDATED" || item.result === "UNCHANGED"
        );

        if (successfulResult) {
          insertSavedLatestItem({
            ...stateUpdateScheduleMetadata(successfulResult),
            recordId: successfulResult.recordId,
            stateValues: stateSnapshot.stateValues,
            subject: selectedItem.subject,
            updatedAt: successfulResult.updatedAt,
          });
        }
        clearVisibleError();
        clearEditor();
      }
    } catch (nextError) {
      if (!current()) return;
      setError(nextError instanceof Error ? nextError.message : "No fue posible guardar el cambio.");
      recordVisibleError({
        error: nextError,
        operation: "save",
      });
    } finally {
      if (saveInFlightRef.current === action) {
        saveInFlightRef.current = null;
        if (resolutionMountedRef.current) setIsSaving(false);
      }
    }
  }

  function insertSavedLatestItem({
    schedule,
    scheduleApplication,
    recordId,
    stateValues: savedStateValues,
    subject,
    updatedAt,
  }: StateUpdateScheduleMetadata & {
    recordId: string;
    stateValues: StateUpdateEntry["stateValues"];
    subject: StateUpdateItem["subject"];
    updatedAt: string;
  }) {
    if (!searchFieldId && !stateUpdateLatestMatchesSearch({ recordId, stateValues: [], subject, updatedAt }, searchText)) {
      return;
    }

    setResponse((current) => {
      if (!current) {
        return current;
      }

      const item: StateUpdateLatestItem = {
        ...stateUpdateScheduleMetadata({ schedule, scheduleApplication }),
        date: hasDate ? date : null,
        extraValues: buildStateUpdateExtraSubmit(current.extraFields, extraValues),
        extraValuesFormat: "field-value",
        recordId,
        stateValues: savedStateValues.map((value) => {
          const field = current.stateFields.find((candidate) => candidate.fieldId === value.fieldId);
          const optionLabel = value.optionId && field
            ? field.options.find((option) => option.optionId === value.optionId)?.label ?? null
            : null;

          return {
            fieldId: value.fieldId,
            label: optionLabel,
            optionId: value.optionId ?? null,
            value: value.value,
          };
        }),
        subject,
        updatedAt,
      };
      const latest = mergeStateUpdateLatestUpdates([item], current.latest ?? []);
      const currentTotal = current.latestPagination?.total ?? latest.length;

      return {
        ...current,
        latest,
        latestPagination: current.latestPagination
          ? { ...current.latestPagination, total: Math.max(currentTotal, latest.length) }
          : { hasMore: false, page: 1, pageSize: STATE_UPDATE_LATEST_PAGE_SIZE, total: latest.length },
      };
    });
  }

  async function confirmConflict() {
    if (!conflict) {
      return;
    }

    if (conflict.durableRecord) {
      await handleUseLocalConflictChange(conflict.durableRecord);
      return;
    }

    if (compositeMode && (!selectedItem || !response || conflict.confirmationKey !== compositeConfirmationKey(resolutionScope, selectedItem.subject.id, selectedItem.current?.updatedAt ?? "", buildEffectiveStateSnapshot({currentStateValues:selectedItem.current?.stateValues,fields:response.stateFields,formValues:stateValues}).stateValues, buildStateUpdateExtraSubmit(response.extraFields,extraValues), selectedItem.current ?? undefined))) {
      setConflict(null);setError("El contexto o el cambio mostrado cambió. Revisa y confirma nuevamente.");return;
    }
    await saveSelected(true, conflict.existing.updatedAt);
  }

  function openDurableConflict(record: CachedStateUpdateRecord) {
    setConflict(stateUpdateDurableConflictState(record));
    setError(null);
    setSuccessMessage(null);
    setResolutionFeedback(null);
  }

  async function handleIndependentDecision(record: CachedStateUpdateRecord, action: IndependentResolutionCommand["action"]) {
    if (!ownerKey || !selectedContractId || !definitionCache.queueIndependentResolution) throw new Error("La resolución no está disponible.");
    const generation=api.getAuthSessionGeneration(),selectedScope=resolutionScope;
    await definitionCache.queueIndependentResolution({
      ownerKey, contractId: selectedContractId, appViewId: appView.id,
      targetEntityTypeId: appView.config.targetEntityTypeId, localRecordId: record.localRecordId,
      subjectRecordId: record.subject.id, date: record.date, conflictIdentity: record.conflictIdentity ?? "", action,
    });
    if(!api.isAuthSessionCurrent(generation)||resolutionScopeRef.current!==selectedScope||!resolutionMountedRef.current)return;
    // The durable decision uses the shared background engine. Never clear or lock a new capture.
    if (isOnline) void syncPendingRecords().catch(() => undefined);
    void refreshRecordsSyncSummary().catch(() => undefined);
  }

  async function handleUseLocalConflictChange(record: CachedStateUpdateRecord) {
    if (!ownerKey || !selectedContractId || !response || isSaving || resolutionInFlightRef.current) {
      return;
    }

    resolutionInFlightRef.current = true;
    const selectedScope = resolutionScope;
    const isCurrent = () => resolutionMountedRef.current && resolutionScopeRef.current === selectedScope;
    requestSequenceRef.current += 1;
    setIsSaving(true);
    setError(null);
    setRefreshError(null);
    setSuccessMessage(null);
    setResolutionFeedback(null);

    try {
      const saved = await definitionCache.resolveStateUpdateConflictWithLocal({
        ...workflowWriteMetadata(record),
        ...(record.schedule ? { schedule: record.schedule } : {}),
        ...(record.scheduleApplication ? { scheduleApplication: record.scheduleApplication } : {}),
        conflictIdentity: record.conflictIdentity ?? "",
        appViewId: appView.id,
        identity,
        contractId: selectedContractId,
        date: hasDate ? date : undefined,
        expectedUpdatedAt: record.conflictRemoteUpdatedAt,
        extraValues: record.extraValues,
        historyMode: response.historyMode,
        localRecordId: record.localRecordId,
        overwrite: true,
        ownerKey,
        stateFields: response.stateFields,
        stateValues: record.stateValues,
        subjectDisplayName: record.subject.displayName,
        subjectRecordId: record.subject.id,
        targetEntityTypeId: response.targetEntityType.id,
        uniqueness: response.uniqueness,
      });

      let syncError: unknown;
      if (isOnline) {
        try { await syncPendingRecords(); } catch (error) { syncError = error; }
      }
      if (!isCurrent()) return;
      await loadWorkflow({ operation: "refresh" });
      if (!isCurrent()) return;
      await refreshRecordsSyncSummary();
      if (!isCurrent()) return;
      const outcome = await definitionCache.getStateUpdateResolutionOutcome({
        appViewId: appView.id, contractId: selectedContractId, identity, ownerKey,
        targetEntityTypeId: response.targetEntityType.id, date: hasDate ? date : undefined,
        localRecordId: saved.localRecordId, clientRequestId: saved.clientRequestId!,
      });
      if (!isCurrent()) return;
      setConflict(null);
      setResolutionFeedback({ ...stateUpdateResolutionFeedback(outcome), scope: selectedScope });
      if (outcome === "confirmed" || outcome === "pending") {
        setSuccessMessage(outcome === "confirmed" ? "Cambio confirmado por Opco." : "Cambio guardado; envio pendiente.");
        reportWriteFeedback({ appViewId: appView.id, appViewTitle: appView.name, contractId: selectedContractId,
          kind: outcome === "confirmed" ? "server-confirmed" : "local-saved", ownerKey });
      } else {
        setError(outcome === "conflict" ? "Opco devolvio un nuevo conflicto. Revisa ambas versiones." :
          outcome === "failed" ? "El envio del cambio fallo. La intencion se conserva." :
            "La intencion seleccionada cambio durante la resolucion. Revisa el estado actual.");
      }
      if (syncError) recordVisibleError({ error: syncError, operation: "sync" });
    } catch (nextError) {
      if (!isCurrent()) return;
      setError(nextError instanceof Error ? nextError.message : "No fue posible resolver el conflicto.");
      recordVisibleError({ error: nextError, operation: "sync" });
    } finally {
      resolutionInFlightRef.current = false;
      setIsSaving(false);
    }
  }

  async function handleUseRemoteConflictChange(record: CachedStateUpdateRecord) {
    if (!ownerKey || !selectedContractId || !response || isSaving || resolutionInFlightRef.current) {
      return;
    }

    resolutionInFlightRef.current = true;
    const selectedScope = resolutionScope;
    const isCurrent = () => resolutionMountedRef.current && resolutionScopeRef.current === selectedScope;
    requestSequenceRef.current += 1;
    setIsSaving(true);
    setError(null);
    setRefreshError(null);
    setSuccessMessage(null);
    setResolutionFeedback(null);

    try {
      await definitionCache.discardStateUpdateLocalChange({
        localRecordId: record.localRecordId,
        conflictIdentity: record.conflictIdentity ?? "",
        appViewId: appView.id,
        identity,
        contractId: selectedContractId,
        date: hasDate ? date : undefined,
        ownerKey,
        subjectRecordId: record.subject.id,
        targetEntityTypeId: response.targetEntityType.id,
      });
      if (!isCurrent()) return;
      await refreshRecordsSyncSummary();
      if (!isCurrent()) return;
      setConflict(null);
      setResolutionFeedback({ ...stateUpdateResolutionFeedback("local"), scope: selectedScope });
      setSuccessMessage("Resolucion local guardada con el estado de Opco.");
      await loadWorkflow({ operation: "refresh" });
    } catch (nextError) {
      if (!isCurrent()) return;
      setError(nextError instanceof Error ? nextError.message : "No fue posible resolver el conflicto.");
      recordVisibleError({ error: nextError, operation: "sync" });
    } finally {
      resolutionInFlightRef.current = false;
      setIsSaving(false);
    }
  }

  function loadMoreLatest() {
    if (isLoadingMore || !latestPagination?.hasMore) {
      return;
    }

    void loadWorkflow({
      appendLatest: true,
      operation: "refresh",
      page: latestPage + 1,
      search: shouldSearchStateUpdateSubjects(searchText) ? normalizeStateUpdateSearch(searchText) : undefined,
      searchFieldId,
    });
  }

  useExperienceOpeningTelemetry(appView, useMemo(() => ({
    errorCode: error && !isLoading ? "STATE_UPDATE_LOAD_FAILED" : null,
    firstUseful: Boolean(visibleResponse) && !isLoading,
    processedCount: (visibleResponse?.items.length ?? 0) + (visibleResponse?.latest?.length ?? 0),
    ready: !isLoading,
    result: isLoading ? "in_progress" as const : error && !visibleResponse ? "error" as const : "completed" as const,
    shownCount: (visibleResponse?.items.length ?? 0) + (visibleResponse?.latest?.length ?? 0),
    source: connectivityStatus === "offline" ? "local" as const : "remote" as const,
  }), [connectivityStatus, error, isLoading, visibleResponse]));

  function changeSearchText(value: string, fieldId?: string) {
    setSearchText(value);
    setSearchFieldId(fieldId);
    if (fieldId !== undefined) setSearchReadId(current => current + 1);
    requestSequenceRef.current += 1;
    setItems([]);
    setIsSearching(Boolean(normalizeStateUpdateSearch(value)));
    setSelectedItem(null);
    setConflict(null);
    setSuccessMessage(null);
    setResolutionFeedback(null);
  }

  return (
    <ScrollView testID="state-update-workflow" contentContainerStyle={styles.content} style={styles.screen}>
      {Platform.OS === "web" ? <style>{`@media (min-width: ${APP_SHELL_WIDE_BREAKPOINT}px) {
        [data-testid="state-update-workflow"] input:focus-visible,
        [data-testid="state-update-workflow"] textarea:focus-visible,
        [data-testid="state-update-workflow"] select:focus-visible,
        [data-testid="state-update-workflow"] [role="button"]:focus-visible { outline: 3px solid ${colors.focus}; outline-offset: 2px; }
      }
      [data-testid="state-update-modal"] :focus-visible { outline: 3px solid ${colors.focus}; outline-offset: 2px; }`}</style> : null}
      <ExperienceHeading><View style={styles.header}>
        <View style={styles.icon}>
          <AppIcon icon={appView.icon} size={26} />
        </View>
        <View style={styles.headerText}>
          <Text accessibilityRole="header" style={styles.title}>{appView.name}</Text>
          <Text style={styles.meta}>{visibleResponse?.targetEntityType.name ?? "Workflow"}</Text>
        </View>
      </View></ExperienceHeading>

      {relationCatalogs.dependencyNotice ? <Text style={styles.offline}>{relationCatalogs.dependencyNotice}</Text> : null}
      {!isSaving && resolutionFeedback?.scope === resolutionScope && resolutionFeedback.message !== operationFeedback.message ? (
        <Text style={resolutionFeedback.outcome === "conflict" || resolutionFeedback.outcome === "failed" || resolutionFeedback.outcome === "superseded"
          ? styles.error : resolutionFeedback.outcome === "pending" ? styles.offline : styles.success}>
          {resolutionFeedback.message}
        </Text>
      ) : null}
      {operationFeedback.message && shouldRenderStateUpdateInlineFeedback(operationFeedback.phase) ? (
        <Text style={operationFeedback.phase === "FAILED" || operationFeedback.phase === "UNRESOLVED_ERROR" ? styles.error : operationFeedback.phase === "SUCCESS" ? styles.success : styles.offline}>
          {operationFeedback.message}
        </Text>
      ) : null}
      {operationFeedback.phase === "FAILED" && visibleError ? (
        <Pressable onPress={() => void loadWorkflow()} style={styles.secondaryButton}>
          <Text style={styles.secondaryText}>Reintentar</Text>
        </Pressable>
      ) : null}
      {refreshError ? <Text style={styles.offline}>{refreshError}</Text> : null}
      {showVisibleErrorDiagnostics && visibleErrorDiagnostics ? (
        <Text style={styles.diagnostic}>
          Visible UI error source: {visibleErrorDiagnostics.operation} {visibleErrorDiagnostics.method ?? "unknown"} {visibleErrorDiagnostics.pathTemplate ?? "unknown"} timeout={String(visibleErrorDiagnostics.timeoutOccurred)} status={visibleErrorDiagnostics.httpStatus ?? "none"} durationMs={visibleErrorDiagnostics.durationMs ?? "none"} run={visibleErrorDiagnostics.syncRunId ?? "none"} code={visibleErrorDiagnostics.errorCode}
        </Text>
      ) : null}

      {independentRecoveryError ? <Text style={styles.offline}>{independentRecoveryError}</Text> : null}
      {durableConflicts.length > 0 && visibleResponse ? (
        <IndependentConflictDisclosure defer={durableConflicts.some(record=>record.independentOperation?.kind==="CREATE")} count={durableConflicts.length} scope={resolutionScope}>
        <DurableConflictList
          conflicts={[...durableConflicts].sort((a, b) => Number(b.localRecordId === attentionParams.attentionRecordId) - Number(a.localRecordId === attentionParams.attentionRecordId))}
          extraFields={presentationExtraFields}
          fields={visibleResponse.stateFields}
          isSaving={isSaving}
          presentation={appView.config.operationIntegrity?.presentation}
          allowAdditional={appView.config.operationIntegrity?.allowAdditionalResolution === true}
          onIndependentDecision={handleIndependentDecision}
          onUseLocal={openDurableConflict}
          onUseRemote={(record) => void handleUseRemoteConflictChange(record)}
        />
        </IndependentConflictDisclosure>
      ) : null}

      {compositeMode ? <FormLayout><View style={styles.contextPanel}>
        <Text style={styles.label}>Contexto del reporte</Text>
        <FormGrid appearance="plain" maxColumns={3} slots={[
          { key: "context-date", content: <FieldFrame label="Fecha operacional" labelId={`${contextLabelPrefix}-date`} errorId={`${contextLabelPrefix}-date-error`} required>
            <DateFieldInput labelledBy={`${contextLabelPrefix}-date`} label="Fecha operacional" required disabled={!!selectedItem || isSaving} value={date} onChange={setDate} />
          </FieldFrame> },
        ...(response?.identityFields ?? []).map(field => ({ key: field.fieldId, content: <FieldFrame
          label={field.label} labelId={`${contextLabelPrefix}-${field.fieldId}`} errorId={`${contextLabelPrefix}-${field.fieldId}-error`} required>
          <CompactSelect indicatorPlacement="end" labelledBy={`${contextLabelPrefix}-${field.fieldId}`} label={field.label} required disabled={!!selectedItem || isSaving} value={identityValues[field.fieldId] ?? ""}
            options={field.options.map(option => ({ value: option.optionId, label: option.label, disabled: option.active === false }))}
            onChange={value => { const optionId = String(value); if(identityValues[field.fieldId]===optionId)return;requestSequenceRef.current++;setIdentityValues(v=>({...v,[field.fieldId]:optionId}));setItems([]);setConflict(null);setSuccessMessage(null); }} />
        </FieldFrame> })),
        ]} />
        {visibleResponse?.schedulePolicy ? <Text accessibilityLiveRegion="polite">{selectedItem?.scheduleSelection?.scheduleApplication
          ? formatAppliedSchedule(selectedItem.scheduleSelection.scheduleApplication)
          : visibleResponse.scheduleResolution?.status==="resolved" ? `Horario para nuevas altas: ${formatAppliedSchedule(visibleResponse.scheduleResolution.application)}`
          : "Sin horario aplicable preparado para nuevas altas. Los reportes existentes conservan su horario registrado."}</Text> : null}
        {!contextReady ? <Text>{compositeContextInstruction(date, response?.identityFields ?? [], identityValues)}</Text> : null}
        {contextReady && contextPreparation.phase === "ready" ? <Text>Copia del contexto actualizada para uso sin conexión.</Text> : null}
        {contextReady && contextPreparation.phase === "partial" ? <Text>Preparación parcial: faltan sujetos o reportes por verificar. Puedes reintentar.</Text> : null}
        {contextPreparation.error ? <Text style={styles.error}>{stateUpdateRefreshErrorMessage(contextPreparation.error)}</Text> : null}
        {contextReady && contextPreparation.phase === "failed" && contextPreparation.coverage ? <Text>La actualización falló. Se conservan los datos guardados; su cobertura no acredita que estén actualizados.</Text> : null}
        {contextReady && !isOnline ? <Text>{contextPreparation.coverage?.status === "complete"
          ? "Sin conexión. Contexto verificado disponible; el historial puede estar incompleto."
          : "Sin conexión. Disponibilidad del contexto no verificada por completo; sólo se muestran los datos guardados."}</Text> : null}
        {contextReady && isOnline && (contextPreparation.phase === "failed" || contextPreparation.phase === "partial") ? <Pressable accessibilityRole="button" disabled={isPreparingContext || !!selectedItem} onPress={()=>void contextPreparation.prepare()} style={styles.secondaryButton}><Text style={styles.secondaryText}>Reintentar</Text></Pressable> : null}
      </View></FormLayout> : null}
      {!isOnline && normalizedSearch && !visibleResponse?.searchComparison ? <Text>La copia usa la comparación anterior; las reglas actuales necesitan verificarse con conexión.</Text> : null}
      <Text nativeID={searchA11y.labelId} style={styles.label}>Buscar</Text>
      <View style={styles.searchBlock}>
        <TextInput
          {...searchA11y.controlProps}
          autoCapitalize="words"
          onChangeText={value => changeSearchText(value)}
          editable={contextReady}
          placeholder="Buscar"
          style={styles.searchInput}
          value={searchText}
        />
        {appView.config.codeSearch ? <CodeReader scopeKey={JSON.stringify([readScope, appView.config.sourceEntityTypeId, appView.config.codeSearch.fieldId])}
          disabled={!cameraIsActive || !contextReady || !!selectedItem || !!conflict || isSaving || isSearching || !ownerKey || !selectedContractId}
          onRead={value => changeSearchText(value, appView.config.codeSearch!.fieldId)} /> : null}
      </View>
        {searchFieldId && normalizedSearch ? <Text>Búsqueda del lector en {visibleResponse?.codeSearchField?.name ?? "el campo configurado"}. Edita el texto para volver a la búsqueda manual global.</Text> : null}


      {(isLoading || isSearching) && !(visibleResponse && (!normalizedSearch || items.length > 0)) ? <ReadLoadingState mode="initial" /> : null}
      {!selectedItem && normalizedSearch ? (
        <View style={styles.list}>
          {!isSearching && items.length === 0 ? <Text style={styles.empty}>Sin resultados.</Text> : null}
          <StateUpdateReadRows presentationConfig={appView.config.subjectPresentation} presentationDefinition={response?.subjectPresentation} fullFieldIds={(response?.stateFields ?? []).filter(field => ["TEXT", "TEXTAREA"].includes(stateFieldType(field))).map(field => field.fieldId)} rows={items.map(item => ({ key: item.subject.id, name: item.subject.displayName, subject:item.subject,
            compactText: unavailableCompositeAbsence(item) ? "Reporte no verificado sin conexión" : formatCurrentState(response, item) ?? "Sin estado",
            fallback: unavailableCompositeAbsence(item) ? "Reporte no verificado sin conexión" : "Sin estado",
            values: unavailableCompositeAbsence(item) || !item.current ? [] : (response?.stateFields ?? []).flatMap(field => {
              const value = formatStateValueLabel(field, currentStateValue(item.current?.stateValues ?? [], field.fieldId));
              return value ? [{ fieldId: field.fieldId, label: field.label, value }] : [];
            }), onPress: () => void selectSubject(item),
          }))} />
        </View>
      ) : null}

      {selectedItem && visibleResponse ? (
        <FormLayout><View style={styles.editorPanel}>
          <View style={styles.subjectText}>
            <SubjectIdentity subject={selectedItem.subject} config={appView.config.subjectPresentation} definition={visibleResponse.subjectPresentation} titleStyle={styles.panelName}/>
            {rejectedCorrection?.scope === resolutionScope ? <View>
              <Text accessibilityRole="alert">{rejectedCorrection.message}</Text>
              {!correctionEnabled ? <Pressable accessibilityRole="button" onPress={()=>{
                setCorrectionEnabled(true);
                setStateErrors(Object.fromEntries(rejectedCorrection.details.fields.filter(f=>f.source==="state").map(f=>[f.fieldId,f.messages?.join(" ")??"Revisa este campo."])));
                setExtraErrors(Object.fromEntries(rejectedCorrection.details.fields.filter(f=>f.source==="extra").map(f=>[visibleResponse.extraFields.find(x=>x.id===f.fieldId)?.key??f.fieldId,f.messages?.join(" ")??"Revisa este campo."])));
              }}><Text>Corregir registro</Text></Pressable> : <Text>Corrige los campos indicados. La intención rechazada se conservará como antecedente.</Text>}
            </View> : null}
            <Text style={styles.statusMeta}>Actual: {formatCurrentState(visibleResponse, selectedItem) ?? "Sin estado"}</Text>
          </View>

          <StateUpdateFormGrid slots={[
            ...(hasDate && !compositeMode ? [{ key: "report-date", content: <FieldFrame
              label={visibleResponse.dateField?.name ?? "Campo de fecha"} labelId={`${contextLabelPrefix}-editor-date`} errorId={`${contextLabelPrefix}-editor-date-error`} required>
              <DateFieldInput labelledBy={`${contextLabelPrefix}-editor-date`} label={visibleResponse.dateField?.name ?? "Campo de fecha"} required value={date} onChange={setDate} />
            </FieldFrame> }] : []),
            ...visibleResponse.stateFields.map(field => ({ key: `state:${field.fieldId}`, full: ["TEXT", "TEXTAREA"].includes(stateFieldType(field)), content:
              <StateFieldInput field={field} error={stateErrors[field.fieldId]} onChange={(value) => {
                setStateErrors(current=>({...current,[field.fieldId]:""}));
                setStateValues((current) => ({ ...current, [field.fieldId]: value }));
                setError(null);
              }} value={stateValues[field.fieldId]} /> })),
            ...visibleResponse.extraFields.map(field => ({ key: `extra:${field.id}`, full: ["TEXT", "TEXTAREA"].includes(field.type), content:
              <RecordFieldInput presentation="form" error={extraErrors[field.key] ?? (["SELECT", "MULTISELECT"].includes(field.type) && !field.options ? "Opciones no disponibles sin una definición actualizada con conexión." : undefined)} field={field}
                relationTargetEntityTypeId={getRelationTargetEntityTypeId(field)}
                relationOptions={[...new Map([...relationValueLabels(selectedItem.current?.extraValues?.[field.id]), ...(relationCatalogs.catalogs[field.id]?.options ?? [])].map(option => [option.id, option])).values()]}
                relationOptionsNoticeHandled={Boolean(relationCatalogs.dependencyNotice)}
                relationOptionsError={relationCatalogs.catalogs[field.id]?.error ?? null}
                relationOptionsLoading={relationCatalogs.catalogs[field.id]?.loading}
                onRelationSearch={search => relationCatalogs.search(field.id, search)}
                onRelationLoadMore={relationCatalogs.catalogs[field.id]?.hasMore ? () => relationCatalogs.more(field.id) : undefined}
                onChange={(value) => setExtraValue(field.key, value)} value={field.type === "SELECT" && extraReadIssues[field.key] ? unavailableStateUpdateExtraInput(field, extraValues[field.key])
                  : field.type === "MULTISELECT" && Array.isArray(extraValues[field.key]) ? (extraValues[field.key] as string[]).map(value => unresolvedExtraValues[field.key]?.includes(value) ? unavailableStateUpdateExtraInput(field, value) : value)
                  : extraValues[field.key]} /> })),
          ]} />
          <FormActions>
          <FormAction label={submitLabel} busyLabel="Guardando" busy={isSaving}
            disabled={isSaving || Boolean(rejectedCorrection && !correctionEnabled)}
            onPress={() => void saveSelected()}
          />
          {ownerKey && selectedContractId && selectedItem.current ? <LocalReportCancellation store={definitionCache}
            scope={{ ownerKey, contractId: selectedContractId, appViewId: appView.id, targetEntityTypeId: appView.config.targetEntityTypeId, date, identity }}
            observedUpdatedAt={selectedItem.current.updatedAt} localRecordId={selectedItem.current.recordId} subjectRecordId={selectedItem.subject.id}
            onCancelled={() => { setSelectedItem(null); void loadWorkflow({ operation: "refresh" }); }} /> : null}
          {visibleResponse?.schedulePolicy && selectedItem.current?.localScheduleReviewRequired===true ? <Pressable accessibilityRole="button" disabled={isSaving} onPress={()=>void openScheduleReview()} style={styles.secondaryButton}><Text style={styles.secondaryText}>Revisar horario rechazado</Text></Pressable> : null}
          {compositeMode ? <FormAction label="Volver a buscar" variant="secondary" disabled={isSaving} onPress={()=>setConfirmContextExit(true)} /> : null}
          </FormActions>
        </View></FormLayout>
      ) : null}

      {!selectedItem ? (
        <LatestList
          isLoadingMore={isLoadingMore}
          latest={latest}
          onLoadMore={loadMoreLatest}
          pagination={latestPagination}
          response={visibleResponse ? { ...visibleResponse, extraFields: presentationExtraFields } : null}
          state={offlineHistoryState}
          readFailed={Boolean(visibleError && !visibleResponse)}
        />
      ) : null}

      <Modal visible={!!scheduleReview} transparent onRequestClose={()=>{if(!isSaving)setScheduleReview(null);}}><View style={styles.modalBackdrop}><View style={styles.modalPanel}>
        <Text style={styles.label}>Confirmar nueva revisión de horario</Text><Text>El contenido, la autorización y la versión base se conservan. Se creará un comando nuevo sólo para esta intención rechazada.</Text>
        <Text>Guardado: {formatAppliedSchedule(scheduleReview?.previousApplication)}</Text><Text>Revisado: {formatAppliedSchedule(scheduleReview?.application)}</Text>
        <View style={styles.formActions}><Pressable accessibilityRole="button" disabled={isSaving} onPress={()=>setScheduleReview(null)} style={styles.secondaryButton}><Text style={styles.secondaryText}>Cancelar</Text></Pressable><Pressable accessibilityRole="button" disabled={isSaving} onPress={()=>void confirmScheduleReview()} style={styles.primaryButton}><Text style={styles.primaryText}>Confirmar horario revisado</Text></Pressable></View>
      </View></View></Modal>
      <Modal visible={confirmContextExit} transparent onRequestClose={()=>setConfirmContextExit(false)}><View testID="state-update-modal" style={styles.modalBackdrop}><View style={styles.modalPanel}>
        <Text style={styles.title}>¿Descartar el borrador sin guardar?</Text><Text>Los cambios ya guardados y pendientes se conservan.</Text>
        <Pressable accessibilityRole="button" onPress={()=>setConfirmContextExit(false)} style={styles.secondaryButton}><Text>Continuar editando</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={()=>{clearEditor();setConfirmContextExit(false);}} style={styles.secondaryButton}><Text>Volver a buscar</Text></Pressable>
      </View></View></Modal>
      <ConflictModal
        conflict={conflict}
        extraFields={presentationExtraFields}
        fields={response?.stateFields ?? []}
        isSaving={isSaving}
        onCancel={() => setConflict(null)}
        onConfirm={confirmConflict}
      />
    </ScrollView>
  );
}

function filterStateUpdateConflictsForQuery(
  conflicts: CachedStateUpdateRecord[],
  query: { search?: string; searchFieldId?: string; subjectRecordId?: string },
  response?: StateUpdateResponse,
) {
  return conflicts.filter((record) => {
    if (query.subjectRecordId && record.subject.id !== query.subjectRecordId) {
      return false;
    }

    if (query.searchFieldId) return Boolean(response?.items.some(item => item.subject.id === record.subject.id) || response?.latest?.some(item => item.subject?.id === record.subject.id));
    return !query.search || stateUpdateLatestMatchesSearch(stateUpdateConflictLatestItem(record), query.search);
  });
}

function stateUpdateDurableConflictState(record: CachedStateUpdateRecord): ConflictState {
  return {
    durableRecord: record,
    existing: {
      ...stateUpdateScheduleMetadata({ schedule: record.conflictRemoteSchedule, scheduleApplication: record.conflictRemoteScheduleApplication }),
      extraValues: record.conflictRemoteExtraValues,
      extraValuesFormat: record.conflictRemoteExtraValuesFormat,
      recordId: record.localRecordId,
      stateValues: record.conflictRemoteStateValues ?? [],
      updatedAt: record.conflictRemoteUpdatedAt ?? "",
    },
    requested: {
      ...stateUpdateScheduleMetadata(record),
      extraValues: record.extraValues,
      extraValuesFormat: record.extraValuesFormat,
      stateValues: record.stateValues,
    },
    result: "CONFLICT",
    subjectName: record.subject.displayName,
    subjectRecordId: record.subject.id,
  };
}

function initialStateValues(response: StateUpdateResponse | null, item: StateUpdateItem) {
  if (!response) {
    return {};
  }

  const values: StateValues = item.current ? {} : defaultStateValues(response.stateFields);

  (item.current?.stateValues ?? []).forEach((value) => {
    const field = response.stateFields.find((candidate) => candidate.fieldId === value.fieldId);

    if (field) {
      values[value.fieldId] = formValueFromStateValue(field, value);
    }
  });

  return values;
}

function formatCurrentState(response: StateUpdateResponse | null, item: StateUpdateItem) {
  if (!response || !item.current) {
    return null;
  }

  const labels = response.stateFields
    .map((field) => formatStateValueLabel(field, currentStateValue(item.current?.stateValues ?? [], field.fieldId)))
    .filter(Boolean);

  return labels.length > 0 ? labels.join(" · ") : null;
}

function readSummaryCount(response: StateUpdateResponse | null, key: string) {
  const value = response?.summary?.[key];

  return typeof value === "number" ? value : 0;
}

function isStateUpdateReadOperation(operation: StateUpdateVisibleErrorOperation) {
  return operation === "load-workflow" ||
    operation === "refresh" ||
    operation === "search" ||
    operation === "source-load";
}

function LatestList({
  isLoadingMore,
  latest,
  onLoadMore,
  pagination,
  response,
  state,
  readFailed,
}: {
  isLoadingMore: boolean;
  latest: StateUpdateLatestItem[];
  onLoadMore(): void;
  pagination: StateUpdateResponse["latestPagination"] | undefined;
  response: StateUpdateResponse | null;
  state: StateUpdateOfflineHistoryState;
  readFailed: boolean;
}) {
  const styles = useStateUpdateStyles();
  const statusMessage = stateUpdateOfflineHistoryMessage({
    coverage: state,
    hasItems: latest.length > 0,
    readFailed,
  });

  return (
    <View style={styles.latestBlock}>
      <Text style={styles.sectionTitle}>Últimas actualizaciones</Text>
      {statusMessage ? <Text style={state === "partial" || state === "absent" ? styles.offline : styles.empty}>{statusMessage}</Text> : null}
      {state === null && latest.length === 0 && !readFailed ? <Text style={styles.empty}>Sin actualizaciones</Text> : null}
      <StateUpdateReadRows fullFieldIds={[...(response?.stateFields ?? []).filter(field => ["TEXT", "TEXTAREA"].includes(stateFieldType(field))).map(field => field.fieldId), ...(response?.extraFields ?? []).filter(field => ["TEXT", "TEXTAREA"].includes(field.type)).map(field => field.id)]} rows={latest.map(item => ({ key: item.recordId, name: item.subject.displayName, values: buildStateUpdateLatestRows(response, item) }))} />
      {pagination?.hasMore ? (
        <Pressable
          disabled={isLoadingMore}
          onPress={onLoadMore}
          style={[styles.secondaryButton, isLoadingMore && styles.disabledButton]}
        >
          {isLoadingMore ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.secondaryText}>Cargar más</Text>}
        </Pressable>
      ) : null}
    </View>
  );
}

function StateFieldInput({
  field,
  error,
  onChange,
  value,
}: {
  field: StateUpdateField;
  error?: string;
  onChange(value: string | boolean): void;
  value: string | boolean | undefined;
}) {
  const styles = useStateUpdateStyles();
  const type = stateFieldType(field);
  const a11y = useFieldAccessibility(field.label, error, field.required);

  if (type === "SELECT") {
    return (
      <FieldFrame label={field.label} labelId={a11y.labelId} required={field.required} error={error} errorId={a11y.errorId}>
        <CompactSelect {...a11y.accessibility} indicatorPlacement="end" label={field.label} required={field.required} value={typeof value === "string" ? value : ""}
          options={field.options.map(option => ({ value: option.optionId, label: option.label, disabled: option.active === false }))}
          onChange={value => onChange(String(value))} />
      </FieldFrame>
    );
  }

  if (type === "DATE" || type === "TIME" || type === "DATETIME") {
    const Input = type === "DATE" ? DateFieldInput : type === "TIME" ? TimeFieldInput : DateTimeFieldInput;
    return <FieldFrame label={field.label} labelId={a11y.labelId} required={field.required} error={error} errorId={a11y.errorId}>
      <Input {...a11y.accessibility} label={field.label} required={field.required} value={typeof value === "string" ? value : ""} onChange={onChange} />
    </FieldFrame>;
  }

  if (type === "BOOLEAN") {
    const selected = value === true;

    return (
      <FieldFrame label={field.label} labelId={a11y.labelId} required={field.required} error={error} errorId={a11y.errorId}>
        <Pressable {...a11y.controlProps} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
          {...(Platform.OS === "web" ? { "aria-checked": selected, onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => activateCompactCheckboxFromKeyboard(event, false, () => onChange(!selected)) } : {})}
          onPress={() => onChange(!selected)}
          style={[styles.optionButton, selected && styles.optionButtonSelected, stateFormStyles.boolean]}
        >
          <View accessible={false} style={[stateFormStyles.check, selected && stateFormStyles.checked]}><Text accessible={false} style={stateFormStyles.checkMark}>{selected ? "✓" : ""}</Text></View>
          <Text style={[styles.optionText, selected && styles.optionTextSelected, stateFormStyles.booleanText]}>{selected ? "Sí" : "No"}</Text>
        </Pressable>
      </FieldFrame>
    );
  }

  return (
    <FieldFrame label={field.label} labelId={a11y.labelId} required={field.required} error={error} errorId={a11y.errorId}>
      <TextInput
        {...a11y.controlProps}
        autoCapitalize="none"
        keyboardType={type === "INTEGER" || type === "DECIMAL" || type === "MONEY" ? "numeric" : "default"}
        onChangeText={onChange}
        placeholder={field.required ? "Obligatorio" : ""}
        style={styles.input}
        value={typeof value === "string" ? value : ""}
      />
    </FieldFrame>
  );
}

function ConflictModal({
  conflict,
  extraFields,
  fields,
  isSaving,
  onCancel,
  onConfirm,
}: {
  conflict: ConflictState | null;
  extraFields: EntityDefinition["fields"];
  fields: StateUpdateField[];
  isSaving: boolean;
  onCancel(): void;
  onConfirm(): void;
}) {
  const styles = useStateUpdateStyles();
  const rows = conflict ? buildStateUpdateConflictRows(conflict, fields, extraFields) : [];

  return (
    <Modal animationType="fade" onRequestClose={onCancel} transparent visible={Boolean(conflict)}>
      <View testID="state-update-modal" style={styles.modalBackdrop}>
        <View accessibilityViewIsModal style={[styles.modalPanel, { maxWidth: 620 }]}>
          <Text accessibilityRole="header" style={styles.modalTitle}>{conflict?.subjectName ?? "Registro"}</Text>
          <Text style={styles.modalMessage}>Compara el registro del servidor con tu cambio local. Sólo se aplicará la corrección si la confirmas.</Text>
          <ScrollView style={styles.conflictScroll} contentContainerStyle={styles.conflictRows}>
            <StateUpdateConflictValues rows={rows} fields={fields} extraFields={extraFields}
              serverFormat={conflict?.existing.extraValuesFormat} localFormat={conflict?.requested.extraValuesFormat}
              persisted={Boolean(conflict?.durableRecord)} />
          </ScrollView>
          <View style={styles.modalActions}>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: isSaving }} disabled={isSaving} onPress={onCancel} style={interaction => [styles.modalSecondaryButton, actionSurface(false, interaction, Boolean(isSaving))]}>
              <Text style={[styles.modalSecondaryText, Boolean(isSaving) && { color: colors.onDisabled }]}>Cancelar</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: isSaving, busy: isSaving }} disabled={isSaving} onPress={onConfirm} style={interaction => [styles.modalPrimaryButton, actionSurface(true, interaction, Boolean(isSaving))]}>
              <Text style={[styles.modalPrimaryText, Boolean(isSaving) && { color: colors.onDisabled }]}>Confirmar cambio</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function DurableConflictList({
  conflicts,
  extraFields,
  fields,
  isSaving,
  onUseLocal,
  onUseRemote,
  presentation, allowAdditional, onIndependentDecision,
}: {
  presentation?: import("../../../lib/operation-integrity").OperationIntegrity["presentation"];
  allowAdditional: boolean;
  onIndependentDecision(record: CachedStateUpdateRecord, action: IndependentResolutionCommand["action"]): Promise<void>;
  conflicts: CachedStateUpdateRecord[];
  extraFields: EntityDefinition["fields"];
  fields: StateUpdateField[];
  isSaving: boolean;
  onUseLocal(record: CachedStateUpdateRecord): void;
  onUseRemote(record: CachedStateUpdateRecord): void;
}) {
  const styles = useStateUpdateStyles();
  return (
    <View style={styles.conflictList}>
      <Text style={styles.sectionTitle}>Conflictos por resolver</Text>
      {conflicts.map((record) => {
        const rows = buildStateUpdateConflictRows(stateUpdateDurableConflictState(record), fields, extraFields);

        if (record.independentOperation?.kind === "CREATE") return <IndependentOperationConflict
          key={record.localRecordId} subject={record.subject.displayName} date={record.date}
          pendingError={record.syncErrorCode&&record.syncErrorCode!=="CONFLICT"?record.syncErrorMessage:null} otherDecision={record.independentResolutionDisagreement?.action} reviewRequired={record.independentReviewRequired} capturedAt={record.eventOccurredAt} remoteCapturedAt={record.conflictRemoteCaptureTime?.value??record.conflictRemoteEventOccurredAt} remoteUpdatedAt={record.conflictRemoteUpdatedAt}
          presentation={presentation} allowAdditional={allowAdditional}
          onDecision={action => onIndependentDecision(record, action)}>
          <StateUpdateConflictValues rows={rows} fields={fields} extraFields={extraFields}
            serverFormat={record.conflictRemoteExtraValuesFormat} localFormat={record.extraValuesFormat} persisted />
        </IndependentOperationConflict>;
        return (
          <View key={record.localRecordId} style={styles.conflictListRow}>
            <Text style={styles.subjectName}>{record.subject.displayName}</Text>
            <StateUpdateConflictValues rows={rows} fields={fields} extraFields={extraFields}
              serverFormat={record.conflictRemoteExtraValuesFormat} localFormat={record.extraValuesFormat} persisted />
            <View style={styles.conflictActions}>
              <Pressable accessibilityRole="button" disabled={isSaving} onPress={() => onUseLocal(record)} style={styles.smallPrimaryButton}>
                <Text style={styles.smallPrimaryText}>Usar mi cambio</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={isSaving} onPress={() => onUseRemote(record)} style={styles.smallSecondaryButton}>
                <Text style={styles.smallSecondaryText}>Usar Opco</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function createStateUpdateBaseStyles(p: ThemeColors = colors) {
  return StyleSheet.create({
  contextPanel: { gap: 12 },
  contextFields: { gap: 12 },
  contextDate: { gap: 8 },
  contextField: { gap: 8 },
  formActions: { gap: 12 },
  conflictScroll: { flexShrink: 1 },
  conflictActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  conflictLabel: {
    color: p.conflict,
    fontWeight: "800",
  },
  conflictRow: {
    gap: 4,
  },
  conflictRows: {
    gap: 10,
  },
  conflictList: {
    gap: 10,
  },
  conflictListRow: {
    backgroundColor: p.conflictSurface,
    borderColor: p.conflictBorder,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    padding: 12,
  },
  conflictText: {
    color: p.text,
    fontSize: 15,
  },
  content: {
    gap: 14,
    padding: 18,
    paddingBottom: 32,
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
  editorPanel: {
    backgroundColor: p.surface,
    borderColor: p.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 14,
    padding: 14,
  },
  empty: {
    color: p.textSecondary,
    lineHeight: 20,
  },
  error: {
    color: p.danger,
    lineHeight: 20,
  },
  fieldGroup: {
    backgroundColor: p.surface,
    borderColor: p.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    padding: 14,
  },
  form: {
    gap: 12,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
  },
  headerText: {
    flex: 1,
  },
  icon: {
    alignItems: "center",
    backgroundColor: p.selection,
    borderRadius: 8,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  label: {
    color: p.textSecondary,
    fontSize: 15,
    fontWeight: "800",
  },
  latestBlock: {
    gap: 10,
  },
  latestRow: {
    alignItems: "center",
    backgroundColor: p.surface,
    borderColor: p.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    padding: 12,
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
    maxHeight: "90%",
    padding: 18,
    width: "100%",
  },
  modalPrimaryButton: {
    alignItems: "center",
    backgroundColor: p.primary,
    borderRadius: 8,
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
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
    justifyContent: "center",
    minHeight: 44,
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
  input: {
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    color: p.text,
    ...stableTextInputStyle,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  optionButton: {
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optionButtonSelected: {
    backgroundColor: p.primary,
    borderColor: p.selectionBorder,
  },
  optionList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  optionText: {
    color: p.text,
    fontSize: 16,
    fontWeight: "700",
  },
  optionTextSelected: {
    color: p.onPrimary,
  },
  offline: {
    color: p.warning,
    fontWeight: "700",
    lineHeight: 20,
  },
  panelName: {
    color: p.text,
    fontSize: 20,
    fontWeight: "800",
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: p.primary,
    borderRadius: 8,
    justifyContent: "center",
    ...stableSubmitButtonStyle,
    paddingHorizontal: 16,
  },
  primaryText: {
    color: p.onPrimary,
    fontSize: 16,
    fontWeight: "800",
  },
  screen: {
    backgroundColor: p.canvas,
    flex: 1,
  },
  searchBlock: {
    ...manualSearchControlsStyle,
  },
  searchInput: {
    backgroundColor: p.surface,
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    color: p.text,
    ...manualSearchInputLayout,
    ...stableTextInputStyle,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: p.secondary,
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 14,
  },
  secondaryText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  smallPrimaryButton: {
    alignItems: "center",
    backgroundColor: p.primary,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: metrics.controlMinHeight,
    paddingHorizontal: 12,
  },
  smallPrimaryText: {
    color: p.onPrimary,
    fontWeight: "800",
  },
  smallSecondaryButton: {
    alignItems: "center",
    backgroundColor: p.canvas,
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: metrics.controlMinHeight,
    paddingHorizontal: 12,
  },
  smallSecondaryText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  sectionTitle: {
    color: p.text,
    fontSize: 17,
    fontWeight: "800",
  },
  statusMeta: {
    color: p.textSecondary,
    lineHeight: 20,
  },
  subjectName: {
    color: p.text,
    fontSize: 16,
    fontWeight: "800",
  },
  subjectRow: {
    backgroundColor: p.surface,
    borderColor: p.border,
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
  },
  subjectText: {
    flex: 1,
    gap: 3,
  },
  success: {
    color: p.success,
    lineHeight: 20,
  },
  title: {
    color: p.text,
    fontSize: 24,
    fontWeight: "800",
  },
});
}
const baseStyles = createStateUpdateBaseStyles();


export function createStateUpdateDesktopStyles(p: ThemeColors = colors) {
  const base = createStateUpdateBaseStyles(p);
  return StyleSheet.create({
  ...desktopStyleColors(base),
  content: { ...base.content, padding: 24, gap: 20 },
  headerText: { ...base.headerText, minWidth: 0 },
  contextPanel: { gap: 12, maxWidth: 1000, width: "100%", backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 8, padding: 16 },
  contextFields: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", gap: 16 },
  contextDate: { gap: 8, flexBasis: 210, flexGrow: 0, flexShrink: 1, maxWidth: "100%", minWidth: 0 },
  contextField: { gap: 8, flexBasis: 200, flexGrow: 1, maxWidth: 280, minWidth: 0 },
  searchBlock: { ...base.searchBlock, width: "100%", maxWidth: 560 },
  searchInput: { ...base.searchInput, borderColor: p.controlBorder, color: p.text, minWidth: 0 },
  editorPanel: { ...base.editorPanel, borderColor: p.border, padding: 20, width: "100%", maxWidth: 900 },
  fieldGroup: { gap: 8, minWidth: 0 },
  formActions: { flexDirection: "row", flexWrap: "wrap", gap: 12, alignItems: "flex-start" },
  primaryButton: { ...base.primaryButton, backgroundColor: p.primary, alignSelf: "flex-start", minWidth: 160 },
  secondaryButton: { ...base.secondaryButton, borderColor: p.controlBorder, alignSelf: "flex-start", paddingVertical: 10 },
  input: { ...base.input, borderColor: p.controlBorder, color: p.text, minWidth: 0 },
  list: { gap: 0 },
  optionButton: { ...base.optionButton, alignSelf: "flex-start" },
  modalPanel: { ...base.modalPanel, maxWidth: 620, maxHeight: "90%" },
  modalActions: { ...base.modalActions, flexWrap: "wrap" },
  conflictListRow: { ...base.conflictListRow, gap: 12 },
});
}
const desktopStyles = createStateUpdateDesktopStyles();
function useStateUpdateStyles() {
  return useWindowDimensions().width >= APP_SHELL_WIDE_BREAKPOINT ? desktopStyles : baseStyles;
}

export function createStateUpdateStateFormStyles(p: ThemeColors = colors) {
  return StyleSheet.create({
  boolean: { flexDirection: "row", alignItems: "center", alignSelf: "stretch", gap: 10, minHeight: 46, backgroundColor: p.surface, borderColor: p.controlBorder },
  booleanText: { color: p.text, fontWeight: "400" },
  check: { width: 22, height: 22, borderRadius: 4, borderWidth: 1, borderColor: p.controlBorder, alignItems: "center", justifyContent: "center" },
  checked: { backgroundColor: p.primary, borderColor: p.primary },
  checkMark: { color: p.onPrimary, fontSize: 17, lineHeight: 21 },
});
}
const stateFormStyles = createStateUpdateStateFormStyles();
