import { recordPanelReadTransport } from "../lib/panel-read-diagnostics";
import { actionSurface } from "../theme/operational-presentation";
import { metrics, type ThemeColors } from "../theme/tokens";
import { colors } from "../theme/paint";
import { FormAction, FormActions } from "../components/form-actions";
import {useOfflinePreparationRecovery} from "./use-offline-preparation-recovery";
import { copyStateUpdateDiagnosticsWithCoverage } from "./state-update-coverage-copy";
import { recordHomeNavigationTransport } from "@/lib/home-navigation-diagnostics";
import {
  createContext,
  PropsWithChildren,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  formatStateUpdatePreflightRows,
  formatStateUpdateRunRows,
  resolveLatestStateUpdateRunSummary,
  resolveStateUpdateCurrentActivity,
} from "@/diagnostics/state-update-route-logic";
import { appViewsAuthorizationScope, buildOwnerKey, loadAppViewsWithCache, type AppViewsReadEvent } from "@/lib/app-navigation-cache";
import {
  getOfflinePreparationExecution,
  OfflinePreparationDiagnostics,
  prewarmAssignedAppViewsOnce,
} from "@/lib/app-view-prewarm";
import { useConnectivityStatus } from "@/lib/connectivity";
import { selectContractId } from "@/lib/contract-selection";
import {
  getLocalDatabase,
  LocalDatabase,
} from "@/lib/local-db";
import {
  formatLocalStorageResetWarning,
  isLocalDatabaseUnavailableError,
  LocalDatabaseRecoverySummary,
  LocalDatabaseStorageState,
} from "@/lib/local-db-recovery";
import { RecordsFailedOperationDiagnostics, RecordsSyncSummary } from "@/lib/offline-records";
import { clearRecordsOpeningHistorySnapshot } from "@/renderers/records/records-opening";
import {
  ContextResponse,
  createOpcoApi,
  LoginResponse,
  LoginSelectionRequiredResponse,
  MeResponse,
  OpcoApi,
  OpcoApiError,
  OpcoAuthSessionChangedError,
  OpcoNetworkError,
} from "@/lib/opco-api";
import { getStateUpdateErrorDiagnosticRows } from "@/lib/pending-sync-errors";
import { restoreSession, readCompatibleContextSnapshot } from "@/lib/session-logic";
import { persistSelectedContractId, readPersistedContractId } from "@/lib/session-persistence";
import {
  StateUpdateOutboxDiagnostics,
  StateUpdateSyncTrigger,
} from "@/lib/state-update-offline";
import {
  getLocalDatabaseFailurePhase,
  getLocalDatabaseRecoveryGuidance,
  useLocalDatabaseRecovery,
} from "@/state/use-local-database-recovery";
import type { SessionLifecycleScope } from "@/state/pending-work-lifecycle-logic";
import { usePendingWorkLifecycle } from "@/state/use-pending-work-lifecycle";
import {
  shouldShowStateUpdateDiagnostics,
  StateUpdateDiagnosticRun,
  StateUpdateReconnectDiagnostics,
  recordStateUpdateNetworkDiagnostics,
  recordStateUpdateSessionTermination,
  setStateUpdateNetworkDiagnosticsRecorder,
  setStateUpdateSessionTerminationRecorder,
  useSessionDiagnostics,
} from "@/state/use-session-diagnostics";
import { syncPendingWork } from "@/sync/pending-work-sync";
import { StateUpdateSyncStore, syncPendingStateUpdatesOnce } from "@/sync/state-update-sync";
import * as tokenStorage from "@/lib/token-storage";
import {
  getStateUpdateDiagnosticsCopyButtonText,
  DiagnosticRowsData,
  formatStateUpdateDiagnosticsCopyText,
  StateUpdateDiagnosticsCopyState,
} from "./state-update-diagnostics-copy";

export { abbreviateDiagnosticValue } from "@/diagnostics/state-update-route-logic";

type SessionStatus = "loading" | "anonymous" | "authenticated" | "offline";

type SessionContextValue = {
  api: OpcoApi;
  completeSignInSelection(selectionId: string): Promise<void>;
  connectivityStatus: ReturnType<typeof useConnectivityStatus>;
  context: ContextResponse | null;
  definitionCache: LocalDatabase;
  diagnosticsStateUpdate: {
    diagnostics: StateUpdateOutboxDiagnostics | null;
    error: string | null;
    isSyncing: boolean;
    onRefresh(): Promise<void>;
    onRetryFailed(manualRetryToken?: string | null): Promise<void>;
    onSyncNow(): Promise<void>;
    run: StateUpdateDiagnosticRun | null;
  };
  isAuthSessionRestoring: boolean;
  isOperationalCoreReadinessChecking: boolean;
  isOfflinePreparationRunning: boolean;
  isOfflinePreparationChecking: boolean;
  isPendingWorkSyncing: boolean;
  me: MeResponse | null;
  offlinePreparationDiagnostics: OfflinePreparationDiagnostics | null;
  ownerKey: string | null;
  pendingRecordsCount: number;
  pendingLoginSelection: LoginSelectionRequiredResponse | null;
  recordsFailedOperations: RecordsFailedOperationDiagnostics[];
  localDatabaseStorageState: LocalDatabaseStorageState;
  localStorageRecoveryNotice: string | null;
  recordsReconnectRefreshKey: number;
  recordsReconnectReadEvent: AppViewsReadEvent | null;
  recordsSyncSummary: RecordsSyncSummary;
  recordOfflinePreparationDiagnostics(diagnostics: OfflinePreparationDiagnostics): void;
  recordStateUpdateSyncRun(input: {
    completedAt?: string;
    ownerKey?: string;
    operationsSelected: number;
    result: Awaited<ReturnType<typeof syncPendingStateUpdatesOnce>>;
    startedAt: string;
    trigger: StateUpdateSyncTrigger;
  }): Promise<void>;
  refreshRecordsSyncSummary(): Promise<void>;
  discardFailedRecordOperation(manualRetryToken: string): Promise<void>;
  retryFailedRecordOperation(manualRetryToken: string): Promise<void>;
  selectedContractId: string | null;
  setSelectedContractId(contractId: string | null): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  stateUpdateReconnectRefreshKey: number;
  stateUpdateReconnectDiagnostics: StateUpdateReconnectDiagnostics;
  signOut(): Promise<void>;
  status: SessionStatus;
  syncPendingRecords(): Promise<void>;
  syncPendingStateUpdatesWithTelemetry(input: {
    api?: Pick<OpcoApi, "saveStateUpdateWorkflow"> & Partial<Pick<OpcoApi, "getStateUpdateWorkflow">>;
    ownerKey?: string;
    store?: StateUpdateSyncStore;
    syncRunId?: string;
    token?: string;
    trigger: StateUpdateSyncTrigger;
  }): Promise<{
    completedAt: string;
    operationsSelected: number;
    result: Awaited<ReturnType<typeof syncPendingStateUpdatesOnce>>;
    startedAt: string;
    syncRunId: string;
  } | null>;
  token: string | null;
};

const SessionContext = createContext<SessionContextValue | null>(null);

const emptyRecordsSyncSummary: RecordsSyncSummary = {
  conflictCount: 0,
  failedCount: 0,
  pendingCount: 0,
  syncingCount: 0,
};

export type { StateUpdateDiagnosticRun, StateUpdateReconnectDiagnostics } from "@/state/use-session-diagnostics";

export function SessionProvider({ children }: PropsWithChildren) {
  const definitionCache = useMemo(() => getLocalDatabase(), []);
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [context, setContext] = useState<ContextResponse | null>(null);
  const [pendingLoginSelection, setPendingLoginSelection] = useState<LoginSelectionRequiredResponse | null>(null);
  const [pendingRecordsCount, setPendingRecordsCount] = useState(0);
  const [offlinePreparationDiagnostics, setOfflinePreparationDiagnostics] = useState<OfflinePreparationDiagnostics | null>(null);
  const [activeOfflinePreparationRuns, setActiveOfflinePreparationRuns] = useState<Set<string>>(() => new Set());
  const [isOfflinePreparationChecking, setOfflinePreparationChecking] = useState(false);
  const [recordsRefresh, setRecordsRefresh] = useState<{ key: number; event: AppViewsReadEvent | null }>({ key: 0, event: null });
  const { key: recordsReconnectRefreshKey, event: recordsReconnectReadEvent } = recordsRefresh;
  const setRecordsReconnectRefreshKey = useCallback((updater: (key: number) => number, event?: AppViewsReadEvent) => {
    setRecordsRefresh(previous => ({ key: updater(previous.key), event: event ?? null }));
  }, []);
  const [stateUpdateReconnectRefreshKey, setStateUpdateReconnectRefreshKey] = useState(0);
  const [recordsSyncSummary, setRecordsSyncSummary] = useState<RecordsSyncSummary>(emptyRecordsSyncSummary);
  const [recordsFailedOperations, setRecordsFailedOperations] = useState<RecordsFailedOperationDiagnostics[]>([]);
  const [selectedContractIdState, setSelectedContractIdState] = useState<string | null>(null);
  const connectivityStatus = useConnectivityStatus();
  const showStateUpdateDiagnostics = shouldShowStateUpdateDiagnostics();
  const ownerKey = me && context ? buildOwnerKey(me, context) : null;
  const isOfflinePreparationRunning = activeOfflinePreparationRuns.size > 0;
  const preparationSession = useRef({ownerKey,contractId:selectedContractIdState,token});
  useEffect(() => { preparationSession.current = {ownerKey,contractId:selectedContractIdState,token}; }, [ownerKey,selectedContractIdState,token]);
  const clearOfflinePreparationRuntime = useCallback(() => {
    setActiveOfflinePreparationRuns(new Set());
    setOfflinePreparationChecking(false);
    setRecordsRefresh(previous => ({ ...previous, event: null }));
  }, []);
  const api = useMemo(
    () =>
      createOpcoApi({
        onRequestDiagnostics(diagnostics) {
          recordPanelReadTransport(diagnostics);
          recordHomeNavigationTransport(diagnostics);
          recordStateUpdateNetworkDiagnostics(diagnostics);
        },
        onSessionInvalid(termination) {
          recordStateUpdateSessionTermination(termination);
          clearOfflinePreparationRuntime();
          setToken(null);
          setMe(null);
          setContext(null);
          setSelectedContractIdState(null);
          setStatus("anonymous");
        },
        onSessionRefreshed(tokens) {
          setToken(tokens.accessToken);
        },
        platformOS: Platform.OS,
        tokenStore: tokenStorage,
      }),
    [clearOfflinePreparationRuntime],
  );

  const authGeneration = api.getAuthSessionGeneration();
  const pendingWorkRecoveryRef = useRef<Pick<ReturnType<typeof usePendingWorkLifecycle>, "requestPendingWorkRecovery" | "coordinateStateUpdateDiagnosticSync">>({ requestPendingWorkRecovery: () => undefined, coordinateStateUpdateDiagnosticSync: async () => null });
  const onRetriableStateUpdateSync = useCallback((scope: Omit<SessionLifecycleScope, "selectedContractId">) => {
    pendingWorkRecoveryRef.current.requestPendingWorkRecovery({ ...scope, selectedContractId: selectedContractIdState });
  }, [selectedContractIdState]);

  const coordinateStateUpdateSync = useCallback<Parameters<typeof useSessionDiagnostics>[0]["coordinateStateUpdateSync"]>((scope, work) =>
    pendingWorkRecoveryRef.current.coordinateStateUpdateDiagnosticSync({ ...scope, selectedContractId: selectedContractIdState }, work), [selectedContractIdState]);

  const {
    automaticRecovery,
    getRecoverySummary,
    localDatabaseStorageState,
    localStorageRecoveryNotice,
    resetLocalStorage,
    retryLocalStorage,
  } = useLocalDatabaseRecovery({
    connectivityStatus,
    emptyRecordsSyncSummary,
    setBootstrapAttempt,
    setContext,
    setMe,
    setPendingRecordsCount,
    setRecordsReconnectRefreshKey,
    setRecordsSyncSummary,
    setSelectedContractIdState,
    setStatus,
  });

  const loadContext = useCallback(
    async (accessToken: string, currentMe: MeResponse) => {
      const generation = api.getAuthSessionGeneration();
      try {
        const nextContext = await api.getContext(accessToken);
        const nextOwnerKey = buildOwnerKey(currentMe, nextContext);
        const persistedContractId = await readPersistedContractId(definitionCache, nextOwnerKey);
        const nextContractId = selectContractId(nextContext.contracts, persistedContractId);

        await api.commitAuthSession(generation, async () => {
          await tokenStorage.setSessionOwnerKey(nextOwnerKey);
          await definitionCache.upsertContextSnapshot(nextOwnerKey, currentMe, nextContext, new Date().toISOString());
        });
        api.assertAuthSessionCurrent(generation);
        setContext(nextContext);
        setSelectedContractIdState(nextContractId);
      } catch (error) {
        if (!api.isAuthSessionCurrent(generation)) return;
        if (!(error instanceof OpcoNetworkError)) {
          return;
        }

        const cachedOwnerKey = await tokenStorage.getSessionOwnerKey();
        const cached = cachedOwnerKey ? await readCompatibleContextSnapshot(definitionCache, cachedOwnerKey, accessToken) : null;

        if (!api.isAuthSessionCurrent(generation)) return;
        if (cached && cached.me.user.id === currentMe.user.id && cached.me.app.id === currentMe.app.id && cached.me.app.clientId === currentMe.app.clientId) {
          setMe(cached.me);
          setContext(cached.context);
        }

        setStatus("offline");
      }
    },
    [api, definitionCache],
  );

  const refreshPendingRecordsCount = useCallback(async () => {
    if (!api.isAuthSessionCurrent(authGeneration)) return;
    const isCurrent = () => api.isAuthSessionCurrent(authGeneration) && preparationSession.current.ownerKey === ownerKey && preparationSession.current.contractId === selectedContractIdState;
    if (!ownerKey || !selectedContractIdState) {
      setPendingRecordsCount(0);
      setRecordsFailedOperations([]);
      setRecordsSyncSummary(emptyRecordsSyncSummary);
      return;
    }

    try {
      const [count, summary, failedOperations] = await Promise.all([
        definitionCache.countPendingOperations(ownerKey),
        definitionCache.getRecordsSyncSummary({
          contractId: selectedContractIdState,
          ownerKey,
        }),
        definitionCache.listFailedRecordOperations({
          contractId: selectedContractIdState,
          ownerKey,
        }),
      ]);

      if (!isCurrent()) return;
      setPendingRecordsCount(count);
      setRecordsFailedOperations(failedOperations);
      setRecordsSyncSummary(summary);
    } catch {
      if (!isCurrent()) return;
      setPendingRecordsCount(0);
      setRecordsFailedOperations([]);
      setRecordsSyncSummary(emptyRecordsSyncSummary);
    }
  }, [api, authGeneration, definitionCache, ownerKey, selectedContractIdState]);

  const recordOfflinePreparationDiagnostics = useCallback((diagnostics: OfflinePreparationDiagnostics) => {
    const scope = preparationSession.current;
    if (!scope.ownerKey || !scope.contractId || !scope.token) return;
    const execution = getOfflinePreparationExecution({store:definitionCache,ownerKey:scope.ownerKey,contractId:scope.contractId,token:scope.token});
    if (execution.diagnostics?.runId !== diagnostics.runId) return;
    setOfflinePreparationDiagnostics(execution.diagnostics);
    setActiveOfflinePreparationRuns(new Set(execution.phase === "preparing" ? [diagnostics.runId ?? "preparation"] : []));
    setOfflinePreparationChecking(execution.phase === "checking");
  }, [definitionCache]);

  const {
    isStateUpdateDiagnosticSyncing,
    persistStateUpdateReconnectDiagnostics,
    recordStateUpdateSyncRun,
    recordStateUpdateSessionTerminationDiagnostics,
    refreshStateUpdateDiagnostics,
    recordStateUpdateRequestDiagnostics,
    retryFailedStateUpdateDiagnostics,
    runStateUpdateDiagnosticSync,
    stateUpdateDiagnosticRun,
    stateUpdateDiagnostics,
    stateUpdateDiagnosticsError,
    stateUpdateReconnectDiagnostics,
    syncPendingStateUpdatesWithTelemetry,
  } = useSessionDiagnostics({
    coordinateStateUpdateSync,
    onRetriableSync: onRetriableStateUpdateSync,
    api,
    connectivityStatus,
    definitionCache,
    ownerKey,
    setStateUpdateReconnectRefreshKey,
    showStateUpdateDiagnostics,
    token,
  });
  const diagnosticsStateUpdate = useMemo(
    () => ({
      diagnostics: stateUpdateDiagnostics,
      error: stateUpdateDiagnosticsError,
      isSyncing: isStateUpdateDiagnosticSyncing,
      onRefresh: refreshStateUpdateDiagnostics,
      onRetryFailed: retryFailedStateUpdateDiagnostics,
      onSyncNow: runStateUpdateDiagnosticSync,
      run: stateUpdateDiagnosticRun,
    }),
    [
      isStateUpdateDiagnosticSyncing,
      refreshStateUpdateDiagnostics,
      retryFailedStateUpdateDiagnostics,
      runStateUpdateDiagnosticSync,
      stateUpdateDiagnosticRun,
      stateUpdateDiagnostics,
      stateUpdateDiagnosticsError,
    ],
  );

  useEffect(() => {
    return setStateUpdateNetworkDiagnosticsRecorder((diagnostics) => {
      void (async () => {
        const telemetryOwnerKey = ownerKey ?? await tokenStorage.getSessionOwnerKey();

        await recordStateUpdateRequestDiagnostics(diagnostics, telemetryOwnerKey ?? undefined);
      })();
    });
  }, [ownerKey, recordStateUpdateRequestDiagnostics]);

  useEffect(() => {
    return setStateUpdateSessionTerminationRecorder((event) => {
      void (async () => {
        const telemetryOwnerKey = ownerKey ?? await tokenStorage.getSessionOwnerKey();

        await recordStateUpdateSessionTerminationDiagnostics(event, telemetryOwnerKey ?? undefined);
      })();
    });
  }, [ownerKey, recordStateUpdateSessionTerminationDiagnostics]);

  const { isAuthSessionRestoring, isOperationalCoreReadinessChecking, isPendingWorkSyncing, syncPendingRecords, requestPendingWorkRecovery, coordinateStateUpdateDiagnosticSync } = usePendingWorkLifecycle({
    api,
    connectivityStatus,
    definitionCache,
    ownerKey,
    persistStateUpdateReconnectDiagnostics,
    recordOfflinePreparationDiagnostics,
    refreshPendingRecordsCount,
    refreshStateUpdateDiagnostics,
    selectedContractIdState,
    setContext,
    setMe,
    setRecordsReconnectRefreshKey,
    setSelectedContractIdState,
    setStatus,
    setToken,
    shouldShowStateUpdateDiagnostics: showStateUpdateDiagnostics,
    status,
    syncPendingStateUpdatesWithTelemetry,
    token,
  });

  useEffect(() => { pendingWorkRecoveryRef.current = { requestPendingWorkRecovery, coordinateStateUpdateDiagnosticSync }; }, [coordinateStateUpdateDiagnosticSync, requestPendingWorkRecovery]);

  useOfflinePreparationRecovery({ api, store:definitionCache, ownerKey, contractId:selectedContractIdState,
    token, connectivityStatus,
    canRecover: (status === "authenticated" || status === "offline") && !isAuthSessionRestoring && !isOperationalCoreReadinessChecking && !isPendingWorkSyncing,
    beforeRecovery: async () => {
      const scope = preparationSession.current;
      if (!scope.ownerKey || !scope.token) return false;
      const pending = await definitionCache.countPendingOperations(scope.ownerKey);
      const operations = await definitionCache.listPendingStateUpdateOperations(scope.ownerKey);
      if (pending > 0 || operations.length > 0) await syncPendingRecords();
      if (preparationSession.current.ownerKey !== scope.ownerKey || preparationSession.current.contractId !== scope.contractId || preparationSession.current.token !== scope.token) return false;
      return (await definitionCache.countPendingOperations(scope.ownerKey)) === 0 &&
        (await definitionCache.listPendingStateUpdateOperations(scope.ownerKey)).length === 0;
    },
    onChange: execution => {
      setOfflinePreparationDiagnostics(execution.diagnostics);
      setActiveOfflinePreparationRuns(new Set(execution.phase === "preparing" ? [execution.diagnostics?.runId ?? "preparation"] : []));
      setOfflinePreparationChecking(execution.phase === "checking");
    },
  });

  const retryFailedRecordOperation = useCallback(async (manualRetryToken: string) => {
    if (!ownerKey || !selectedContractIdState) {
      return;
    }

    const operation = recordsFailedOperations.find((item) => item.manualRetryToken === manualRetryToken);

    if (!operation || !operation.manualRetryable) {
      return;
    }

    await definitionCache.retryFailedRecord({
      contractId: selectedContractIdState,
      entityTypeId: operation.entityTypeId,
      ownerKey,
      recordId: operation.localRecordId,
    });
    await syncPendingRecords();
  }, [definitionCache, ownerKey, recordsFailedOperations, selectedContractIdState, syncPendingRecords]);

  const discardFailedRecordOperation = useCallback(async (manualRetryToken: string) => {
    if (!ownerKey || !selectedContractIdState || !token) {
      return;
    }

    const operation = recordsFailedOperations.find((item) => item.manualRetryToken === manualRetryToken);

    if (!operation || !operation.manualRetryable) {
      return;
    }

    await definitionCache.discardFailedRecord({
      api,
      contractId: selectedContractIdState,
      entityTypeId: operation.entityTypeId,
      ownerKey,
      recordId: operation.localRecordId,
      token,
    });
    await refreshPendingRecordsCount();
  }, [api, definitionCache, ownerKey, recordsFailedOperations, refreshPendingRecordsCount, selectedContractIdState, token]);

  useEffect(() => {
    let isMounted = true;

    async function bootstrap() {
      const generation = api.getAuthSessionGeneration();
      try {
        const restored = await restoreSession(tokenStorage, api, definitionCache);

        if (!isMounted || !api.isAuthSessionCurrent(generation)) {
          return;
        }

        if (restored.status === "authenticated") {
          setToken(restored.token);
          setMe(restored.me);
          setStatus("authenticated");
          void loadContext(restored.token, restored.me);
          return;
        }

        if (restored.status === "offline") {
          const selected = restored.snapshot ? selectContractId(restored.snapshot.context.contracts,
            await readPersistedContractId(definitionCache, restored.snapshot.ownerKey)) : null;
          if (!isMounted || !api.isAuthSessionCurrent(generation)) return;
          setToken(restored.token);
          if (restored.snapshot) {
            setMe(restored.snapshot.me);
            setContext(restored.snapshot.context);
            setSelectedContractIdState(selected);
          }
          setStatus("offline");
          return;
        }

        setStatus("anonymous");
      } catch (error) {
        if (isMounted && api.isAuthSessionCurrent(generation)) {
          if (isLocalDatabaseUnavailableError(error)) {
            return;
          }

          setStatus("anonymous");
        }
      }
    }

    void bootstrap();

    return () => {
      isMounted = false;
    };
  }, [api, bootstrapAttempt, definitionCache, loadContext]);

  useEffect(() => {
    async function refreshCount() {
      await refreshPendingRecordsCount();
    }

    void refreshCount();
  }, [refreshPendingRecordsCount]);


  async function signIn(email: string, password: string) {
    const preferredOrganizationId = await tokenStorage.getPreferredOrganizationId();
    const pending = api.login(email, password, { preferredOrganizationId });
    const generation = api.getAuthSessionGeneration();
    const loginResponse = await pending;
    api.assertAuthSessionCurrent(generation);

    if (isLoginSelectionRequired(loginResponse)) {
      setPendingLoginSelection(loginResponse);
      return;
    }

    await finalizeSignIn(loginResponse, generation);
  }

  async function completeSignInSelection(selectionId: string) {
    if (!pendingLoginSelection) {
      throw new Error("No hay una selección de empresa pendiente.");
    }

    let loginResponse: LoginResponse;
    let generation = api.getAuthSessionGeneration();

    try {
      const pending = api.completeLoginSelection({
        challenge: pendingLoginSelection.challenge,
        challengeNonce: pendingLoginSelection.challengeNonce,
        selectionId,
      });
      generation = api.getAuthSessionGeneration();
      loginResponse = await pending;
      api.assertAuthSessionCurrent(generation);
    } catch (error) {
      if (
        api.isAuthSessionCurrent(generation) && error instanceof OpcoApiError &&
        (error.code === "LOGIN_SELECTION_EXPIRED" || error.code === "LOGIN_SELECTION_INVALID")
      ) {
        setPendingLoginSelection(null);
      }

      throw error;
    }

    await finalizeSignIn(loginResponse, generation);
  }

  async function finalizeSignIn(loginResponse: LoginResponse, generation: number) {
    const previousOwnerKey = ownerKey;

    if (Platform.OS !== "web" && !loginResponse.refreshToken) {
      throw new Error("Opco no devolvio refresh token para la sesion nativa.");
    }

    api.assertAuthSessionCurrent(generation);
    const nextMe = await api.getMe(loginResponse.accessToken);
    const nextContext = await api.getContext(loginResponse.accessToken);
    const nextOwnerKey = buildOwnerKey(nextMe, nextContext);
    const nextContractId = selectContractId(nextContext.contracts, await readPersistedContractId(definitionCache, nextOwnerKey));

    await api.commitAuthSession(generation, async () => {
      await tokenStorage.setSession({ accessToken: loginResponse.accessToken, refreshToken: loginResponse.refreshToken });
      if (previousOwnerKey && previousOwnerKey !== nextOwnerKey) {
        await persistSelectedContractId(definitionCache, null, previousOwnerKey);
      }
      await tokenStorage.setSessionOwnerKey(nextOwnerKey);
      await tokenStorage.setPreferredOrganizationId(nextContext.organization.id);
      await definitionCache.upsertContextSnapshot(nextOwnerKey, nextMe, nextContext, new Date().toISOString());
    });
    api.assertAuthSessionCurrent(generation);

    setToken(loginResponse.accessToken);
    setMe(nextMe);
    setContext(nextContext);
    setPendingLoginSelection(null);
    setSelectedContractIdState(nextContractId);
    setStatus("authenticated");
    void syncPendingWork({
      api,
      ownerKey: nextOwnerKey,
      recordsStore: definitionCache,
      syncStateUpdates: syncPendingStateUpdatesWithTelemetry,
      token: loginResponse.accessToken,
      trigger: "startup-with-pending",
    })
      .then(result => {
        if (result.records.retriable > 0 || (result.stateUpdate?.result.retriable ?? 0) > 0) {
          pendingWorkRecoveryRef.current.requestPendingWorkRecovery({ authGeneration: generation, ownerKey: nextOwnerKey, selectedContractId: nextContractId, token: loginResponse.accessToken });
        }
      })
      .finally(refreshPendingRecordsCount);
  }

  async function signOut() {
    const manualSignOutOwnerKey = ownerKey;
    const pending = api.logout(); // Retire the login immediately, before native storage/network awaits.
    const generation = api.getAuthSessionGeneration();
    try { await pending; }
    catch (error) {
      if (error instanceof OpcoAuthSessionChangedError || !api.isAuthSessionCurrent(generation)) return;
      // Current local logout remains available after a network/revocation failure.
    }
    if (!api.isAuthSessionCurrent(generation)) return;
    if (manualSignOutOwnerKey) {
      await recordStateUpdateSessionTerminationDiagnostics({
        errorCode: "USER_SIGN_OUT", reason: "user_sign_out", requestId: null,
        source: "USER", timestamp: new Date().toISOString(),
      }, manualSignOutOwnerKey);
    }
    try {
      await api.commitAuthSession(generation, async () => {
        if (manualSignOutOwnerKey) await definitionCache.clearRecordsOpeningHistory(manualSignOutOwnerKey).catch(() => undefined);
        await tokenStorage.clearSession();
        clearRecordsOpeningHistorySnapshot(manualSignOutOwnerKey);
        await persistSelectedContractId(definitionCache, null);
        // Credentials retire access. Keep owner-scoped prepared snapshots and
        // durable work; another account cannot adopt them during offline restore.
      });
    } catch (error) {
      if (error instanceof OpcoAuthSessionChangedError) return;
      throw error;
    }
    if (!api.isAuthSessionCurrent(generation)) return;
    clearOfflinePreparationRuntime();
    setToken(null); setMe(null); setContext(null); setPendingLoginSelection(null);
    setSelectedContractIdState(null); setStatus("anonymous");
  }

  async function setSelectedContractId(contractId: string | null) {
    setSelectedContractIdState(contractId);
    await persistSelectedContractId(definitionCache, contractId, ownerKey);

    if (contractId && ownerKey && token && status === "authenticated") {
      try {
        const result = await loadAppViewsWithCache({
          api,
          cache: definitionCache,
          contractId,
          ownerKey,
          token,
        });

        if (!result.offline) {
          void prewarmAssignedAppViewsOnce({
            homeListWrite: result.cacheWrite ?? undefined,
            api,
            appViews: result.views,
            contractId,
            onTelemetry: recordOfflinePreparationDiagnostics,
            ownerKey,
            store: definitionCache,
            token,
            trigger: "contract-selection",
            authorizationScope: appViewsAuthorizationScope(me, context),
          });
        }
      } catch {
        // Home owns visible navigation errors; prewarm must not block contract selection.
      }
    }
  }

  return (
    <SessionContext.Provider
      value={{
        api,
        completeSignInSelection,
        connectivityStatus,
        context,
        definitionCache,
        diagnosticsStateUpdate,
        isAuthSessionRestoring,
        isOfflinePreparationRunning,
        isOfflinePreparationChecking,
        isOperationalCoreReadinessChecking,
        isPendingWorkSyncing,
        me,
        offlinePreparationDiagnostics,
        ownerKey,
        pendingRecordsCount,
        pendingLoginSelection,
        recordsFailedOperations,
        localDatabaseStorageState,
        localStorageRecoveryNotice,
        recordsReconnectRefreshKey,
        recordsReconnectReadEvent,
        recordsSyncSummary,
        recordOfflinePreparationDiagnostics,
        recordStateUpdateSyncRun,
        discardFailedRecordOperation,
        refreshRecordsSyncSummary: refreshPendingRecordsCount,
        retryFailedRecordOperation,
        selectedContractId: selectedContractIdState,
        setSelectedContractId,
        signIn,
        stateUpdateReconnectRefreshKey,
        stateUpdateReconnectDiagnostics,
        signOut,
        status,
        syncPendingRecords,
        syncPendingStateUpdatesWithTelemetry,
        token,
      }}
    >
      <View style={{ flex: 1, display: localDatabaseStorageState.status === "unavailable" ? "none" : "flex" }}>
        {localDatabaseStorageState.status !== "unavailable" ||
          getLocalDatabaseRecoveryGuidance(localDatabaseStorageState).preserveMountedContent ? children : null}
      </View>
      {localDatabaseStorageState.status === "unavailable" ? (
        <LocalStorageRecoveryScreen
          automaticRecovery={automaticRecovery}
          getRecoverySummary={getRecoverySummary}
          onResetConfirmed={resetLocalStorage}
          onRetry={retryLocalStorage}
        />
      ) : null}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);

  if (!value) {
    throw new Error("useSession debe usarse dentro de SessionProvider.");
  }

  return value;
}

function isLoginSelectionRequired(
  loginResponse: LoginResponse | LoginSelectionRequiredResponse,
): loginResponse is LoginSelectionRequiredResponse {
  return "status" in loginResponse && loginResponse.status === "selection_required";
}

function LocalStorageRecoveryScreen({
  automaticRecovery,
  getRecoverySummary,
  onResetConfirmed,
  onRetry,
}: {
  automaticRecovery: import("../lib/opfs-opening-recovery").OpfsOpeningRecoveryStatus;
  getRecoverySummary(): Promise<LocalDatabaseRecoverySummary>;
  onResetConfirmed(): Promise<void>;
  onRetry(): Promise<void>;
}) {
  const { localDatabaseStorageState } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [confirmReload, setConfirmReload] = useState(false);
  const [summary, setSummary] = useState<LocalDatabaseRecoverySummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const guidance = getLocalDatabaseRecoveryGuidance(localDatabaseStorageState, automaticRecovery);
  const confirmation = confirmReload ? guidance.reloadConfirmation : null;
  const showDiagnostics = shouldShowLocalStorageDiagnostics();

  const refreshSummary = useCallback(async () => {
    if (!showDiagnostics) {
      return;
    }

    try {
      const nextSummary = await getRecoverySummary();

      setSummary(nextSummary);
      setSummaryError(null);
    } catch {
      setSummary(null);
      setSummaryError("summary unavailable");
    }
  }, [getRecoverySummary, showDiagnostics]);

  useEffect(() => {
    if (!showDiagnostics) {
      return;
    }

    let isMounted = true;

    getRecoverySummary()
      .then((nextSummary) => {
        if (isMounted) {
          setSummary(nextSummary);
          setSummaryError(null);
        }
      })
      .catch(() => {
        if (isMounted) {
          setSummary(null);
          setSummaryError("summary unavailable");
        }
      });

    return () => {
      isMounted = false;
    };
  }, [getRecoverySummary, showDiagnostics]);

  async function retry() {
    setError(null);
    setIsRetrying(true);

    try {
      await onRetry();
    } catch {
      setError("Todavia no pudimos abrir los datos guardados.");
      await refreshSummary();
    } finally {
      setIsRetrying(false);
    }
  }

  function requestRetry() {
    if (guidance.reloadConfirmation) {
      setConfirmReload(true);
      return;
    }
    void retry();
  }

  async function requestReset() {
    setError(null);
    const summary = await getRecoverySummary();
    const message = formatLocalStorageResetWarning(summary);

    Alert.alert("Restablecer datos locales", message, [
      { style: "cancel", text: "Cancelar" },
      {
        onPress: () => {
          void reset();
        },
        style: "destructive",
        text: "Restablecer",
      },
    ]);
  }

  async function reset() {
    setIsResetting(true);

    try {
      await onResetConfirmed();
    } catch {
      setError("No pudimos restablecer los datos locales. Intenta nuevamente.");
    } finally {
      setIsResetting(false);
    }
  }

  return (
    <View style={storageStyles.screen}>
      <View style={storageStyles.panel}>
        <Text style={storageStyles.title}>
          {confirmation?.title ?? guidance.title}
        </Text>
        <Text style={storageStyles.body}>
          {confirmation?.body ?? guidance.body}
        </Text>
        {error ? <Text style={storageStyles.error}>{error}</Text> : null}
        {showDiagnostics ? (
          <LocalStorageDiagnostics summary={summary} summaryError={summaryError} />
        ) : null}
        {confirmation ? <FormActions>
          <FormAction label="Cancelar" variant="secondary" disabled={isRetrying || isResetting}
            onPress={() => setConfirmReload(false)} />
          <FormAction label="Recargar página" busyLabel="Recargando" busy={isRetrying}
            disabled={isRetrying || isResetting} onPress={() => void retry()} />
        </FormActions> : <Pressable accessibilityRole="button" disabled={isRetrying || isResetting} onPress={requestRetry} style={interaction => [storageStyles.primaryButton, actionSurface(true, interaction, Boolean(isRetrying || isResetting))]}>
          {isRetrying ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={[storageStyles.primaryText, Boolean(isRetrying || isResetting) && { color: colors.onDisabled }]}>Reintentar</Text>}
        </Pressable>}
        {guidance.canRequestDestructiveReset ? (
          <Pressable disabled={isRetrying || isResetting} onPress={requestReset} style={storageStyles.dangerButton}>
            {isResetting ? (
              <ActivityIndicator color={colors.danger} />
            ) : (
              <Text style={storageStyles.dangerText}>Restablecer datos locales</Text>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function shouldShowLocalStorageDiagnostics() {
  if (typeof __DEV__ !== "undefined" && __DEV__) {
    return true;
  }

  if (typeof window === "undefined") {
    return false;
  }

  return new URLSearchParams(window.location.search).get("localStorageDiagnostics") === "1";
}

export function StateUpdateDiagnosticsPanel({
  diagnostics,
  error,
  isSyncing,
  onRefresh,
  onRetryFailed,
  onSyncNow,
  reconnect,
  run,
  variant = "overlay",
  visibleAppViewId = null,
}: {
  diagnostics: StateUpdateOutboxDiagnostics | null;
  error: string | null;
  isSyncing: boolean;
  onRefresh(): Promise<void>;
  onRetryFailed?(manualRetryToken?: string | null): Promise<void>;
  onSyncNow(): Promise<void>;
  reconnect: StateUpdateReconnectDiagnostics;
  run: StateUpdateDiagnosticRun | null;
  variant?: "embedded" | "overlay";
  visibleAppViewId?: string | null;
}) {
  const { definitionCache, ownerKey, selectedContractId } = useSession();
  const [copyState, setCopyState] = useState<StateUpdateDiagnosticsCopyState>("idle");
  const copyResetTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const summary = diagnostics?.summary;
  const pending = summary
    ? summary.pendingCreate + summary.pendingUpdate + summary.syncing + summary.failed + summary.conflict
    : 0;
  const currentActivity = resolveStateUpdateCurrentActivity({ pending, reconnect });
  const latestRun = resolveLatestStateUpdateRunSummary(reconnect);
  const currentConnectivityRows: [string, string | number | boolean | null][] = [
    ["status", reconnect.currentConnectivity.status],
    ["updatedAt", reconnect.currentConnectivity.updatedAt ?? "none"],
  ];
  const lastReconnectRows: [string, string | number | boolean | null][] = [
    ["detected", reconnect.lastReconnect.detected],
    ["detectedAt", reconnect.lastReconnect.detectedAt ?? "none"],
    ["from", reconnect.lastReconnect.previousConnectivityStatus ?? "none"],
    ["to", reconnect.lastReconnect.resultingConnectivityStatus ?? "none"],
  ];
  const reconnectPreflightRows = formatStateUpdatePreflightRows(reconnect.lastReconnectPreflight);
  const lastStateUpdateSyncRows: [string, string | number | boolean | null][] = reconnect.lastStateUpdateSync ? [
    ["trigger", reconnect.lastStateUpdateSync.trigger],
    ["syncRunId", reconnect.lastStateUpdateSync.syncRunId ?? "none"],
    ["startedAt", reconnect.lastStateUpdateSync.startedAt],
    ["completedAt", reconnect.lastStateUpdateSync.completedAt ?? "none"],
    ["operationsSelected", reconnect.lastStateUpdateSync.operationsSelected],
    ["operationsAttempted", reconnect.lastStateUpdateSync.operationsAttempted],
    ["operationsCompleted", reconnect.lastStateUpdateSync.operationsCompleted],
    ["operationsFailed", reconnect.lastStateUpdateSync.operationsFailed],
    ["reconciledAfterTimeout", reconnect.lastStateUpdateSync.reconciledAfterTimeout],
    ["timeoutOccurred", reconnect.lastStateUpdateSync.timeoutOccurred],
    ["requestStartedAt", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.requestStartedAt ?? "none"],
    ["fetchResolvedAt", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.fetchResolvedAt ?? "none"],
    ["responseBodyStartedAt", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.responseBodyStartedAt ?? "none"],
    ["responseParsedAt", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.responseParsedAt ?? "none"],
    ["requestDurationMs", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.requestDurationMs ?? "none"],
    ["timeoutMs", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.timeoutMs ?? "none"],
    ["abortControllerTriggered", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.abortControllerTriggered ?? "none"],
    ["httpStatus", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.httpStatus ?? "none"],
    ["pathTemplate", reconnect.lastStateUpdateSync.lastRequestDiagnostics?.pathTemplate ?? "none"],
    ["result", reconnect.lastStateUpdateSync.result],
  ] : [
    ["trigger", "none"],
    ["syncRunId", "none"],
    ["startedAt", "none"],
    ["completedAt", "none"],
    ["operationsSelected", 0],
    ["operationsAttempted", 0],
    ["operationsCompleted", 0],
    ["operationsFailed", 0],
    ["reconciledAfterTimeout", false],
    ["timeoutOccurred", false],
    ["requestStartedAt", "none"],
    ["fetchResolvedAt", "none"],
    ["responseBodyStartedAt", "none"],
    ["responseParsedAt", "none"],
    ["requestDurationMs", "none"],
    ["timeoutMs", "none"],
    ["abortControllerTriggered", "none"],
    ["httpStatus", "none"],
    ["pathTemplate", "none"],
    ["result", "none"],
  ];
  const lastStateUpdateActivityRows: [string, string | number | boolean | null][] = currentActivity.type === "idle" ? [
    ["type", "idle"],
    ["trigger", "none"],
    ["syncRunId", "none"],
    ["startedAt", "none"],
    ["completedAt", "none"],
    ["operationsCompleted", 0],
    ["operationsFailed", 0],
    ["timeoutOccurred", false],
    ["requestStartedAt", "none"],
    ["fetchResolvedAt", "none"],
    ["responseBodyStartedAt", "none"],
    ["responseParsedAt", "none"],
    ["requestDurationMs", "none"],
    ["timeoutMs", "none"],
    ["abortControllerTriggered", "none"],
    ["httpStatus", "none"],
    ["pathTemplate", "none"],
    ["result", "none"],
  ] : reconnect.lastStateUpdateActivity ? [
    ["type", currentActivity.type],
    ["trigger", reconnect.lastStateUpdateActivity.trigger],
    ["syncRunId", currentActivity.syncRunId ?? "none"],
    ["startedAt", reconnect.lastStateUpdateActivity.startedAt],
    ["completedAt", reconnect.lastStateUpdateActivity.completedAt ?? "none"],
    ["operationsCompleted", reconnect.lastStateUpdateActivity.operationsCompleted],
    ["operationsFailed", reconnect.lastStateUpdateActivity.operationsFailed],
    ["timeoutOccurred", reconnect.lastStateUpdateActivity.timeoutOccurred],
    ["requestStartedAt", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.requestStartedAt ?? "none"],
    ["fetchResolvedAt", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.fetchResolvedAt ?? "none"],
    ["responseBodyStartedAt", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.responseBodyStartedAt ?? "none"],
    ["responseParsedAt", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.responseParsedAt ?? "none"],
    ["requestDurationMs", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.requestDurationMs ?? "none"],
    ["timeoutMs", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.timeoutMs ?? "none"],
    ["abortControllerTriggered", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.abortControllerTriggered ?? "none"],
    ["httpStatus", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.httpStatus ?? "none"],
    ["pathTemplate", reconnect.lastStateUpdateActivity.lastRequestDiagnostics?.pathTemplate ?? "none"],
    ["result", currentActivity.result],
  ] : [
    ["type", currentActivity.type],
    ["trigger", reconnect.lastStateUpdateSync?.trigger ?? "none"],
    ["syncRunId", currentActivity.syncRunId ?? "none"],
    ["startedAt", reconnect.lastStateUpdateSync?.startedAt ?? "none"],
    ["completedAt", reconnect.lastStateUpdateSync?.completedAt ?? "none"],
    ["operationsCompleted", reconnect.lastStateUpdateSync?.operationsCompleted ?? 0],
    ["operationsFailed", reconnect.lastStateUpdateSync?.operationsFailed ?? 0],
    ["timeoutOccurred", reconnect.lastStateUpdateSync?.timeoutOccurred ?? false],
    ["requestStartedAt", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.requestStartedAt ?? "none"],
    ["fetchResolvedAt", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.fetchResolvedAt ?? "none"],
    ["responseBodyStartedAt", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.responseBodyStartedAt ?? "none"],
    ["responseParsedAt", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.responseParsedAt ?? "none"],
    ["requestDurationMs", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.requestDurationMs ?? "none"],
    ["timeoutMs", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.timeoutMs ?? "none"],
    ["abortControllerTriggered", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.abortControllerTriggered ?? "none"],
    ["httpStatus", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.httpStatus ?? "none"],
    ["pathTemplate", reconnect.lastStateUpdateSync?.lastRequestDiagnostics?.pathTemplate ?? "none"],
    ["result", currentActivity.result],
  ];
  const lastVisibleErrorRows: [string, string | number | boolean | null][] = reconnect.lastVisibleErrorEvent ? [
    ["operation", reconnect.lastVisibleErrorEvent.operation],
    ["method", reconnect.lastVisibleErrorEvent.method ?? "none"],
    ["pathTemplate", reconnect.lastVisibleErrorEvent.pathTemplate ?? "none"],
    ["occurredAt", reconnect.lastVisibleErrorEvent.occurredAt],
    ["clearedAt", reconnect.lastVisibleErrorEvent.clearedAt ?? "none"],
    ["resolution", reconnect.lastVisibleErrorEvent.resolution],
    ["timeoutOccurred", reconnect.lastVisibleErrorEvent.timeoutOccurred],
    ["httpStatus", reconnect.lastVisibleErrorEvent.httpStatus ?? "none"],
    ["durationMs", reconnect.lastVisibleErrorEvent.durationMs ?? "none"],
    ["syncRunId", reconnect.lastVisibleErrorEvent.syncRunId ?? "none"],
    ["errorCode", reconnect.lastVisibleErrorEvent.errorCode],
  ] : [
    ["operation", "none"],
    ["method", "none"],
    ["pathTemplate", "none"],
    ["occurredAt", "none"],
    ["clearedAt", "none"],
    ["resolution", "none"],
    ["timeoutOccurred", false],
    ["httpStatus", "none"],
    ["durationMs", "none"],
    ["syncRunId", "none"],
    ["errorCode", "none"],
  ];
  const summaryRows: [string, string | number][] = [
    ["consistency", diagnostics?.consistency ?? "loading"],
    ["STATE_UPDATE total local", summary?.stateUpdateTotalLocal ?? "loading"],
    ["workflow local records", summary?.localTotal ?? "loading"],
    ["attendance-derived pending", summary?.attendanceDerivedPendingCount ?? "loading"],
    ["remote snapshot repairable", summary?.remoteSnapshotRepairable ?? "loading"],
    ["orphaned local change", summary?.orphanedLocalChange ?? "loading"],
    ["eligibleForAutoSync", summary?.eligibleForAutoSync ?? "loading"],
    ["syncing", summary?.syncing ?? "loading"],
    ["failed", summary?.failed ?? "loading"],
    ["conflict", summary?.conflict ?? "loading"],
    ["pending_create", summary?.pendingCreate ?? "loading"],
    ["pending_update", summary?.pendingUpdate ?? "loading"],
    ["local synced", summary?.localSynced ?? "loading"],
    ["local syncing", summary?.localSyncing ?? "loading"],
    ["local failed", summary?.localFailed ?? "loading"],
    ["local conflict", summary?.localConflict ?? "loading"],
    ["local pending_create", summary?.localPendingCreate ?? "loading"],
    ["local pending_update", summary?.localPendingUpdate ?? "loading"],
  ];
  const operationSections = diagnostics?.operations.map((operation, index) => ({
    key: `${operation.clientRequestId}:${index}`,
    retryToken: operation.manualRetryToken,
    retryable: operation.manualRetryable,
    rows: [
      ["appView", operation.appViewFingerprint],
      ["contract", operation.contractFingerprint],
      ["subject", operation.subjectFingerprint],
      ["date", operation.date ?? "none"],
      ["retryCount", operation.retryCount],
      ["error details", operation.lastErrorDetails ? "available" : "none"],
      ...getStateUpdateErrorDiagnosticRows(operation),
      ["updatedAt local", operation.updatedAt],
      ["payloadSchema", operation.payloadSchema],
      ["stateValues count", operation.stateValuesCount],
      ["extraValues count", operation.extraValuesCount],
      ["AppView actual", operation.appViewResolved],
      ["workflowKey", operation.config.workflowKey ?? "none"],
      ["definition kind", operation.config.definitionKind],
      ["stateFields", operation.config.stateFieldsCount],
      ["status option", String(operation.config.statusOptionResolved)],
      ["matching states", operation.config.matchingStateValuesCount],
      ["missing states", operation.config.missingStateValuesCount],
      ["source/target", operation.config.sourceTargetConfigured],
      ["extra fields", operation.config.extraFieldsCount],
    ] satisfies DiagnosticRowsData,
    title: `#${index + 1}`,
  })) ?? [];
  const localRecordSections = diagnostics?.localRecords.map((record, index) => ({
    key: `${record.localRecordFingerprint}:${index}`,
    rows: [
      ["sync_status", record.syncStatus],
      ["has pending op", record.hasPendingOperation],
      ["appView", record.appViewFingerprint],
      ["contract", record.contractFingerprint],
      ["subject", record.subjectFingerprint],
      ["date", record.date ?? "none"],
      ["local record", record.localRecordFingerprint],
      ["remote/server exists", record.remoteRecordExists],
      ["recoveryState", record.recoveryState],
      ["stateValues count", record.stateValuesCount],
      ["lastErrorCode", record.lastErrorCode ?? "none"],
      ["AppView actual", record.appViewResolved],
      ["workflowKey", record.workflowKey ?? "none"],
      ["updatedAt local", record.updatedAt],
    ] satisfies DiagnosticRowsData,
    title: `local #${index + 1}`,
  })) ?? [];
  const runSummaryRows: DiagnosticRowsData = run ? [
    ["invokedAt", run.invokedAt],
    ["operationsSelected", run.operationsSelected],
    ["operationsAttempted", run.operationsAttempted],
    ["operationsCompleted", run.operationsCompleted],
    ["operationsFailed", run.operationsFailed],
  ] : [];
  const runSections = run?.rows.map((row, index) => ({
    key: `${row.clientRequestId}:${index}`,
    rows: [
      ["clientRequestId", row.clientRequestId],
      ["selectedForSync", row.selectedForSync],
      ["requestAttempted", row.requestAttempted],
      ["endpoint", row.endpoint],
      ["requestStartedAt", row.requestStartedAt ?? "none"],
      ["fetchResolvedAt", row.fetchResolvedAt ?? "none"],
      ["responseBodyStartedAt", row.responseBodyStartedAt ?? "none"],
      ["responseParsedAt", row.responseParsedAt ?? "none"],
      ["requestCompletedAt", row.requestCompletedAt ?? "none"],
      ["timeoutMs", row.requestTimeoutMs ?? "none"],
      ["requestDurationMs", row.requestDurationMs ?? "none"],
      ["AbortController triggered", row.requestAbortControllerTriggered ?? "unknown"],
      ["responseStarted", row.responseStarted ?? "unknown"],
      ["HTTP status", row.httpStatus ?? "none"],
      ["result/error", row.result],
      ["final sync_status", row.finalSyncStatus],
    ] satisfies DiagnosticRowsData,
    title: `run #${index + 1}`,
  })) ?? [];
  const copyText = formatStateUpdateDiagnosticsCopyText([
    { rows: summaryRows, title: "Summary" },
    { rows: currentConnectivityRows, title: "Current connectivity" },
    { rows: lastReconnectRows, title: "Last reconnect" },
    { rows: formatStateUpdateRunRows(latestRun), title: "Ultimo run" },
    { rows: reconnectPreflightRows, title: "Reconnect preflight" },
    { rows: lastStateUpdateActivityRows, title: "Actividad actual" },
    { rows: lastStateUpdateSyncRows, title: "Ultimo sync completado" },
    { rows: lastVisibleErrorRows, title: "Last visible UI error" },
    ...operationSections.map((section) => ({ rows: section.rows, title: `Operations ${section.title}` })),
    ...localRecordSections.map((section) => ({ rows: section.rows, title: `Workflow Local Records ${section.title}` })),
    ...(run ? [
      { rows: runSummaryRows, title: "Diagnostic Run" },
      ...runSections.map((section) => ({ rows: section.rows, title: `Diagnostic Run ${section.title}` })),
    ] : [{ rows: [], title: "Diagnostic Run", empty: "No diagnostic run yet." }]),
  ]);
  const canCopy = copyText.trim().length > 0;
  const copyButtonText = getStateUpdateDiagnosticsCopyButtonText(copyState);
  const DiagnosticsContent = variant === "embedded" ? View : ScrollView;

  async function handleCopyStateUpdate() {
    if (!copyText.trim()) {
      return;
    }

    if (copyResetTimeout.current) {
      clearTimeout(copyResetTimeout.current);
      copyResetTimeout.current = null;
    }

    try {
      const now = new Date();
      const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      await copyStateUpdateDiagnosticsWithCoverage({
        copyText,
        copyToClipboard: copyTextToClipboard,
        store: definitionCache,
        ownerKey,
        contractId: selectedContractId,
        visibleAppViewId,
        homeDate: localToday,
      });
      setCopyState("success");
      copyResetTimeout.current = setTimeout(() => {
        setCopyState("idle");
        copyResetTimeout.current = null;
      }, 2000);
    } catch {
      setCopyState("error");
    }
  }

  useEffect(() => () => {
    if (copyResetTimeout.current) {
      clearTimeout(copyResetTimeout.current);
    }
  }, []);

  return (
    <View style={variant === "embedded" ? diagnosticsPanelStyles.embeddedShell : diagnosticsPanelStyles.shell}>
      <DiagnosticsContent style={variant === "embedded" ? diagnosticsPanelStyles.embeddedContent : diagnosticsPanelStyles.scroll}>
        <View style={diagnosticsPanelStyles.header}>
          <Text style={diagnosticsPanelStyles.title}>STATE_UPDATE diagnostics</Text>
          <View style={diagnosticsPanelStyles.actions}>
            <Pressable
              disabled={!canCopy}
              onPress={handleCopyStateUpdate}
              style={interaction => [[diagnosticsPanelStyles.button, !canCopy ? diagnosticsPanelStyles.buttonDisabled : null], actionSurface(false, interaction, Boolean(!canCopy))]}
            >
              <Text style={[diagnosticsPanelStyles.buttonText, Boolean(!canCopy) && { color: colors.onDisabled }]}>{copyButtonText}</Text>
            </Pressable>
            <Pressable onPress={onRefresh} style={interaction => [diagnosticsPanelStyles.button, actionSurface(false, interaction, Boolean(false))]}>
              <Text style={diagnosticsPanelStyles.buttonText}>Refrescar</Text>
            </Pressable>
            <Pressable disabled={isSyncing} onPress={onSyncNow} style={interaction => [[diagnosticsPanelStyles.button, isSyncing ? diagnosticsPanelStyles.buttonDisabled : null], actionSurface(false, interaction, Boolean(isSyncing))]}>
              <Text style={[diagnosticsPanelStyles.buttonText, Boolean(isSyncing) && { color: colors.onDisabled }]}>{isSyncing ? "Sincronizando" : "Intentar sincronizar ahora"}</Text>
            </Pressable>
            {onRetryFailed && (summary?.failed ?? 0) > 0 ? (
              <Pressable disabled={isSyncing} onPress={() => onRetryFailed(null)} style={interaction => [[diagnosticsPanelStyles.button, isSyncing ? diagnosticsPanelStyles.buttonDisabled : null], actionSurface(false, interaction, Boolean(isSyncing))]}>
                <Text style={[diagnosticsPanelStyles.buttonText, Boolean(isSyncing) && { color: colors.onDisabled }]}>Reintentar errores</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        {error ? <Text style={diagnosticsPanelStyles.error}>{error}</Text> : null}
        <DiagnosticsRows rows={summaryRows} />
        <Text style={diagnosticsPanelStyles.sectionTitle}>Current connectivity</Text>
        <DiagnosticsRows rows={currentConnectivityRows} />
        <Text style={diagnosticsPanelStyles.sectionTitle}>Last reconnect</Text>
        <DiagnosticsRows rows={lastReconnectRows} />
        <Text style={diagnosticsPanelStyles.sectionTitle}>Ultimo run</Text>
        <DiagnosticsRows rows={formatStateUpdateRunRows(latestRun)} />
        <Text style={diagnosticsPanelStyles.sectionTitle}>Reconnect preflight</Text>
        <DiagnosticsRows rows={reconnectPreflightRows} />
        <Text style={diagnosticsPanelStyles.sectionTitle}>Actividad actual</Text>
        <DiagnosticsRows rows={lastStateUpdateActivityRows} />
        <Text style={diagnosticsPanelStyles.sectionTitle}>Ultimo sync completado</Text>
        <DiagnosticsRows rows={lastStateUpdateSyncRows} />
        <Text style={diagnosticsPanelStyles.sectionTitle}>Last visible UI error</Text>
        <DiagnosticsRows rows={lastVisibleErrorRows} />
        <Text style={diagnosticsPanelStyles.sectionTitle}>Operations</Text>
        {!diagnostics ? (
          <Text style={diagnosticsPanelStyles.empty}>Loading operations...</Text>
        ) : diagnostics.operations.length ? diagnostics.operations.map((operation, index) => (
          <StateUpdateDisclosureRow
            action={onRetryFailed && operationSections[index]?.retryable && operationSections[index]?.retryToken ? (
              <Pressable disabled={isSyncing} onPress={() => onRetryFailed(operationSections[index]?.retryToken ?? null)} style={interaction => [[diagnosticsPanelStyles.button, isSyncing ? diagnosticsPanelStyles.buttonDisabled : null], actionSurface(false, interaction, Boolean(isSyncing))]}>
                <Text style={[diagnosticsPanelStyles.buttonText, Boolean(isSyncing) && { color: colors.onDisabled }]}>Reintentar</Text>
              </Pressable>
            ) : null}
            key={operationSections[index]?.key ?? `${operation.clientRequestId}:${index}`}
            primary={operationSections[index]?.title ?? `#${index + 1}`}
            secondary={`${operation.operationType} · ${operation.syncStatus}`}
          >
            <DiagnosticsRows rows={operationSections[index]?.rows ?? []} />
          </StateUpdateDisclosureRow>
        )) : <Text style={diagnosticsPanelStyles.empty}>No local STATE_UPDATE operations.</Text>}
        <Text style={diagnosticsPanelStyles.sectionTitle}>Workflow Local Records</Text>
        {!diagnostics ? (
          <Text style={diagnosticsPanelStyles.empty}>Loading local records...</Text>
        ) : diagnostics.localRecords.length ? diagnostics.localRecords.map((record, index) => (
          <StateUpdateDisclosureRow
            key={localRecordSections[index]?.key ?? `${record.localRecordFingerprint}:${index}`}
            primary={localRecordSections[index]?.title ?? `local #${index + 1}`}
            secondary={`${record.syncStatus} · ${record.recoveryState}`}
          >
            <DiagnosticsRows rows={localRecordSections[index]?.rows ?? []} />
          </StateUpdateDisclosureRow>
        )) : <Text style={diagnosticsPanelStyles.empty}>No workflow local records.</Text>}
        <Text style={diagnosticsPanelStyles.sectionTitle}>Diagnostic Run</Text>
        {run ? (
          <>
            <DiagnosticsRows rows={runSummaryRows} />
            {run.rows.map((row, index) => (
              <StateUpdateDisclosureRow
                key={runSections[index]?.key ?? `${row.clientRequestId}:${index}`}
                primary={runSections[index]?.title ?? `run #${index + 1}`}
                secondary={row.result}
              >
                <DiagnosticsRows rows={runSections[index]?.rows ?? []} />
              </StateUpdateDisclosureRow>
            ))}
          </>
        ) : (
          <Text style={diagnosticsPanelStyles.empty}>No diagnostic run yet.</Text>
        )}
      </DiagnosticsContent>
    </View>
  );
}

function StateUpdateDisclosureRow({
  action,
  children,
  primary,
  secondary,
}: PropsWithChildren<{ action?: ReactNode; primary: string; secondary: string }>) {
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={diagnosticsPanelStyles.operation}>
      <View style={diagnosticsPanelStyles.operationSummary}>
        <Pressable
          accessibilityHint="Muestra u oculta el detalle"
          accessibilityLabel={`${primary}. ${secondary}`}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
          style={diagnosticsPanelStyles.operationToggle}
        >
          {expanded ? <ChevronDown color={colors.primary} size={17} /> : <ChevronRight color={colors.primary} size={17} />}
          <Text selectable style={diagnosticsPanelStyles.operationTitle}>{primary}</Text>
          <Text selectable style={diagnosticsPanelStyles.operationSecondary}>{secondary}</Text>
        </Pressable>
        {action}
      </View>
      {expanded ? <View style={diagnosticsPanelStyles.operationDetail}>{children}</View> : null}
    </View>
  );
}

async function copyTextToClipboard(text: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  if (typeof document === "undefined") {
    throw new Error("Clipboard unavailable");
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();

  try {
    const copied = document.execCommand("copy");

    if (!copied) {
      throw new Error("Clipboard copy failed");
    }
  } finally {
    document.body.removeChild(textarea);
  }
}

function DiagnosticsRows({ rows }: { rows: DiagnosticRowsData }) {
  return (
    <View style={diagnosticsPanelStyles.rows}>
      {rows.map(([label, value]) => (
        <View key={label} style={diagnosticsPanelStyles.row}>
          <Text selectable style={diagnosticsPanelStyles.label}>{label}</Text>
          <Text selectable style={diagnosticsPanelStyles.value}>{String(value)}</Text>
        </View>
      ))}
    </View>
  );
}


function LocalStorageDiagnostics({
  summary,
  summaryError,
}: {
  summary: LocalDatabaseRecoverySummary | null;
  summaryError: string | null;
}) {
  const { localDatabaseStorageState } = useSession();
  const rows: [string, string | number | boolean][] = localDatabaseStorageState.status === "unavailable"
    ? [
        ["errorCode", localDatabaseStorageState.errorCode],
        ["cause", localDatabaseStorageState.cause],
        ["phase", getLocalDatabaseFailurePhase(localDatabaseStorageState.cause)],
        ["technicalMessage", localDatabaseStorageState.technicalMessage || "none"],
        ["retryable", localDatabaseStorageState.retryable],
        ["destructiveRecoveryAvailable", localDatabaseStorageState.destructiveRecoveryAvailable],
        ["summary", summaryError ?? (summary ? "available" : "loading")],
        ["pendingCreate", summary?.pendingCreateCount ?? "none"],
        ["pendingUpdate", summary?.pendingUpdateCount ?? "none"],
        ["failed", summary?.failedCount ?? "none"],
        ["conflict", summary?.conflictCount ?? "none"],
        ["totalAtRisk", summary?.totalAtRiskCount ?? "none"],
      ]
    : [["status", localDatabaseStorageState.status]];

  return (
    <View style={storageStyles.diagnostics}>
      <Text style={storageStyles.diagnosticsTitle}>Diagnostico SQLite</Text>
      {rows.map(([label, value]) => (
        <View key={label} style={storageStyles.diagnosticsRow}>
          <Text style={storageStyles.diagnosticsLabel}>{label}</Text>
          <Text style={storageStyles.diagnosticsValue}>{String(value)}</Text>
        </View>
      ))}
    </View>
  );
}

export function createSessionNoticeDiagnosticsPanelStyles(p: ThemeColors = colors) {
  return StyleSheet.create({
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  button: {
    minHeight: metrics.controlMinHeight,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: p.controlBorder,
    backgroundColor: p.secondary,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: p.onSecondary,
    fontSize: 12,
    fontWeight: "800",
  },
  empty: {
    color: p.text,
    fontSize: 12,
  },
  embeddedShell: {
    backgroundColor: p.canvas,
    borderColor: p.border,
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
  },
  embeddedContent: {
    gap: 0,
  },
  error: {
    color: p.danger,
    fontSize: 12,
    fontWeight: "800",
  },
  header: {
    gap: 8,
  },
  label: {
    color: p.textSecondary,
    fontSize: 11,
    fontWeight: "800",
  },
  operation: {
    borderBottomColor: p.border,
    borderBottomWidth: 1,
  },
  operationDetail: {
    paddingBottom: 10,
    paddingHorizontal: 8,
  },
  operationSecondary: {
    color: p.textSecondary,
    flexShrink: 1,
    fontSize: 11,
  },
  operationSummary: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  operationToggle: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    minHeight: 44,
    minWidth: 0,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  operationTitle: {
    color: p.text,
    fontSize: 12,
    fontWeight: "800",
  },
  row: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "space-between",
  },
  rows: {
    gap: 4,
  },
  scroll: {
    maxHeight: 520,
  },
  sectionTitle: {
    color: p.text,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 6,
  },
  shell: {
    backgroundColor: p.canvas,
    borderColor: p.border,
    borderRadius: 8,
    borderWidth: 1,
    bottom: 12,
    left: 12,
    maxWidth: 520,
    padding: 12,
    position: "absolute",
    right: 12,
    zIndex: 50,
  },
  title: {
    color: p.text,
    fontSize: 14,
    fontWeight: "900",
  },
  value: {
    color: p.text,
    flexShrink: 1,
    fontFamily: Platform.OS === "web" ? "monospace" : undefined,
    fontSize: 11,
    textAlign: "right",
  },
});
}
const diagnosticsPanelStyles = createSessionNoticeDiagnosticsPanelStyles();

export function createSessionNoticeStorageStyles(p: ThemeColors = colors) {
  return StyleSheet.create({
  body: {
    color: p.text,
    lineHeight: 22,
  },
  dangerButton: {
    alignItems: "center",
    borderColor: p.dangerBorder,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16,
  },
  dangerText: {
    color: p.danger,
    fontWeight: "800",
  },
  diagnostics: {
    backgroundColor: p.surface,
    borderRadius: 8,
    gap: 6,
    padding: 12,
  },
  diagnosticsLabel: {
    color: p.textSecondary,
    fontSize: 12,
    fontWeight: "800",
  },
  diagnosticsRow: {
    gap: 4,
  },
  diagnosticsTitle: {
    color: p.text,
    fontSize: 13,
    fontWeight: "800",
  },
  diagnosticsValue: {
    color: p.text,
    fontSize: 12,
  },
  error: {
    color: p.danger,
    fontWeight: "700",
  },
  panel: {
    gap: 14,
    maxWidth: 460,
    width: "100%",
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: p.primary,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16,
  },
  primaryText: {
    color: p.onPrimary,
    fontWeight: "800",
  },
  screen: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  title: {
    color: p.text,
    fontSize: 22,
    fontWeight: "800",
    lineHeight: 28,
  },
});
}
const storageStyles = createSessionNoticeStorageStyles();
