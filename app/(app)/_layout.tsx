import { AppVersionMenu, AppVersionDiagnostic, useAppVersion } from "@/components/app-version-menu";
import { actionSurface } from "../../src/theme/operational-presentation";
import { metrics, type ThemeColors } from "../../src/theme/tokens";
import { colors } from "../../src/theme/paint";
import { AppShellHeader } from "@/components/app-shell-header";
import { AppNavigationMenu } from "@/components/app-navigation-menu";
import { continuousShellActivity, coreConnectionSince, resolveShellOperationalStatus } from "@/lib/shell-status-presentation";
import { ShellOperationalStatusIndicator } from "@/components/shell-operational-status";
import { BrowserStorageDiagnostics } from "@/components/browser-storage-diagnostics";
import { offlinePreparationFailureRows } from "@/lib/offline-preparation-diagnostic";
import { DesktopNavigationProvider, DesktopSidebar } from "@/components/desktop-navigation";
import { ShellExperienceHeadingProvider } from "@/components/shell-experience-heading";
import { desktopStyleColors } from "@/lib/desktop-presentation";
import { LOCAL_DATABASE_NAME, subscribeLocalDatabaseCacheChanges } from "@/lib/local-db";
import { syncAttentionReason, type SyncAttentionProblem } from "@/lib/sync-attention";
import { Redirect, Stack, useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, CircleDashed, Clock3, LogOut, Menu, X } from "lucide-react-native";
import { type ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { getHomeNavigationEvents, homeNavigationCachePresent, homeNavigationRows, subscribeHomeNavigationEvents } from "@/lib/home-navigation-diagnostics";
import { getPanelReadEvents, panelReadRows, subscribePanelReadEvents } from "@/lib/panel-read-diagnostics";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { AppIcon } from "@/components/app-icon";
import { isActiveStateUpdateActivity, resolveStateUpdateCurrentActivity } from "@/diagnostics/state-update-route-logic";
import { GLOBAL_DIAGNOSTIC_TABS, GLOBAL_DIAGNOSTICS_BUTTON, normalizeDiagnosticTabId, type DiagnosticTabId } from "@/lib/app-diagnostics";
import { getDiagnosticsModalHeight, shouldShowDiagnosticsTabScrollIndicator } from "@/lib/app-diagnostics-layout";
import {
  classifyAppShellVisibleErrorEvent,
  resolveAppShellSuccessToast,
  resolveAppShellStatusIndicator,
  type AppShellFeedbackInput,
} from "@/lib/app-shell-feedback";
import type { OfflinePreparationDiagnostics } from "@/lib/app-view-prewarm";
import type { SQLiteCoordinatorDiagnostics } from "@/lib/local-db";
import { useExperienceActivitySnapshot } from "@/renderers/use-experience-activity";
import { APP_NAVIGATION_PINNED_BREAKPOINT, APP_SHELL_DESKTOP_GUTTER, APP_SHELL_HORIZONTAL_GUTTER, APP_SHELL_WIDE_BREAKPOINT, getDesktopSidebarWidth } from "@/lib/app-shell-layout";
import { formatRecordsOpeningPerformanceCopy, getOpeningPrimaryTimingLabel, type RecordsOpeningMeasurement } from "@/lib/records-opening-history";
import {
  formatPendingSyncErrorMessage,
  getPendingStateUpdateSyncErrors,
  getPendingSyncErrorTechnicalRows,
} from "@/lib/pending-sync-errors";
import { getExecutingWebBundleName } from "@/lib/pwa";
import { useOfflineReadiness } from "@/lib/use-offline-readiness";
import {
  activeSince,
  buildSyncStatusDiagnostics,
  syncDiagnosticScopeKey,
  formatActiveDuration,
  formatSyncStatusDiagnosticsCopy,
  updateSyncStatusHistory,
  type SyncChecklistState,
  type SyncStatusHistory,
} from "@/lib/sync-status-diagnostics";
import {
  formatRecordsFailedOperationDiagnosticsCopyText,
  getRecordsFailedOperationDiagnosticsSections,
  getRecordsFailedOperationsNotice,
  getSyncDiagnosticsRows,
} from "@/renderers/records/sync-diagnostics";
import { useRecordsOpeningHistory } from "@/renderers/records/records-opening";
import { StateUpdateDiagnosticsPanel, useSession } from "@/state/session";
import { useWriteFeedbackSnapshot } from "@/state/use-write-feedback";
import { appViewIdFromPathname, clearWriteFeedback, writeFeedbackScopeKey } from "@/lib/write-feedback";

const APP_SHELL_TOAST_DURATION_MS = 3500;
const noTranslateProps = Platform.OS === "web"
  ? ({ translate: "no" } as Record<string, string>)
  : {};

export default function AppLayout() {
  const {
    api,
    connectivityStatus,
    context,
    definitionCache,
    isAuthSessionRestoring,
    diagnosticsStateUpdate,
    isOfflinePreparationRunning,
    isOfflinePreparationChecking,
    isOperationalCoreReadinessChecking,
    isPendingWorkSyncing,
    localDatabaseStorageState,
    localStorageRecoveryNotice,
    me,
    offlinePreparationDiagnostics,
    ownerKey,
    pendingRecordsCount,
    recordsFailedOperations,
    recordsSyncSummary,
    retryFailedRecordOperation,
    selectedContractId,
    signOut,
    stateUpdateReconnectDiagnostics,
    stateUpdateReconnectRefreshKey,
    status,
  } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const { category } = useGlobalSearchParams<{ category?: string }>();
  const { height, width } = useWindowDimensions();
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [isSyncErrorModalOpen, setIsSyncErrorModalOpen] = useState(false);
  const [selectedDiagnosticsTab, setSelectedDiagnosticsTab] = useState<DiagnosticTabId>("sync");
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuOpener = useRef<HTMLElement | null>(null);
  const previousMenuOpen = useRef(false);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    if (!isUserMenuOpen && previousMenuOpen.current) {
      const previous = userMenuOpener.current;
      const target = previous?.isConnected && previous.getClientRects().length ? previous
        : document.querySelector<HTMLElement>('[data-testid="shell-contract-selector"]');
      target?.focus({ preventScroll: true });
    }
    previousMenuOpen.current = isUserMenuOpen;
  }, [isUserMenuOpen]);
  function openUserMenu() {
    if (Platform.OS === "web") userMenuOpener.current = document.activeElement as HTMLElement | null;
    setIsUserMenuOpen(true);
  }
  const [toast, setToast] = useState<ReturnType<typeof resolveAppShellSuccessToast>>(null);
  const connectionScope = JSON.stringify([ownerKey, selectedContractId]);
  const [connectionObservation, setConnectionObservation] = useState(() => ({ scope: connectionScope, status: connectivityStatus, since: new Date().toISOString() }));
  useEffect(() => {
    let active = true;
    const since = new Date().toISOString();
    void Promise.resolve().then(() => {
      if (active) setConnectionObservation(current => current.scope === connectionScope && current.status === connectivityStatus
        ? current : { scope: connectionScope, status: connectivityStatus, since });
    });
    return () => { active = false; };
  }, [connectionScope, connectivityStatus]);
  const [syncStatusHistory, setSyncStatusHistory] = useState<SyncStatusHistory>({ events: [], scopeKey: null });
  const recordsOpeningHistory = useRecordsOpeningHistory();
  const experienceActivity = useExperienceActivitySnapshot();
  const navigationEvents = useSyncExternalStore(subscribeHomeNavigationEvents, getHomeNavigationEvents, getHomeNavigationEvents);
  const writeFeedbackSnapshot = useWriteFeedbackSnapshot();
  const lastToastSyncKeyRef = useRef<string | null>(null);
  const isWideLayout = width >= APP_SHELL_WIDE_BREAKPOINT;
  const navigationPinned = width >= APP_NAVIGATION_PINNED_BREAKPOINT;
  const styles = isWideLayout ? desktopStyles : baseStyles;
  const visibleAppViewId = appViewIdFromPathname(pathname);
  const visibleWriteScope = ownerKey && selectedContractId && visibleAppViewId
    ? writeFeedbackScopeKey(ownerKey, selectedContractId, visibleAppViewId)
    : null;
  const writeFeedback = writeFeedbackSnapshot.scopeKey === visibleWriteScope ? writeFeedbackSnapshot : null;
  const diagnosticsModalHeight = getDiagnosticsModalHeight({ height, width });
  const offlineReadiness = useOfflineReadiness({
    navigationCachePresent: homeNavigationCachePresent(navigationEvents, ownerKey, selectedContractId),
    sessionSnapshotPresent: Boolean(ownerKey && me && context),
    sqliteReady: localDatabaseStorageState.status === "ready",
  });
  const userDisplayName = me?.user.name ?? me?.user.email ?? "Sesion conservada";
  const pendingStateUpdateSyncErrors = useMemo(
    () => getPendingStateUpdateSyncErrors(diagnosticsStateUpdate.diagnostics),
    [diagnosticsStateUpdate.diagnostics],
  );
  const [attentionSnapshot, setAttentionSnapshot] = useState<{ scope: string; problems: SyncAttentionProblem[] } | null>(null);
  const [attentionError, setAttentionError] = useState<string | null>(null);
  const attentionScope = JSON.stringify([ownerKey, selectedContractId]);
  const attentionProblems = attentionSnapshot?.scope === attentionScope ? attentionSnapshot.problems : null;
  useEffect(() => {
    let active = true, sequence = 0;
    async function refresh() {
      const request = ++sequence;
      if (!ownerKey || !selectedContractId) return;
      try {
        const problems = await definitionCache.getSyncAttentionProblems({ ownerKey, contractId: selectedContractId });
        if (active && request === sequence) { setAttentionSnapshot({ scope: attentionScope, problems }); setAttentionError(null); }
      } catch { if (active && request === sequence) setAttentionError("No fue posible leer los problemas locales. Consulta Diagnóstico."); }
    }
    void refresh();
    const unsubscribe = ownerKey && selectedContractId ? subscribeLocalDatabaseCacheChanges(() => { void refresh(); },
      { ownerKey, contractId: selectedContractId, kinds: ["records", "sync", "definition"] }) : () => undefined;
    return () => { active = false; unsubscribe(); };
  }, [attentionScope, definitionCache, ownerKey, selectedContractId, recordsSyncSummary, diagnosticsStateUpdate.diagnostics, isDiagnosticsOpen]);
  const visibleErrorKind = classifyAppShellVisibleErrorEvent(stateUpdateReconnectDiagnostics.lastVisibleErrorEvent);
  const durableSyncErrorCount = attentionProblems ? attentionProblems.filter(p => p.state === "failed").length : recordsSyncSummary.failedCount;
  const syncConflictCount = attentionProblems ? attentionProblems.filter(p => p.state === "conflict").length : recordsSyncSummary.conflictCount;
  const hasSyncError = durableSyncErrorCount > 0;
  const stateUpdateSummary = diagnosticsStateUpdate.diagnostics?.summary;
  const hasStateUpdateSummary = Boolean(stateUpdateSummary);
  const stateUpdatePendingCount = stateUpdateSummary
    ? stateUpdateSummary.pendingCreate + stateUpdateSummary.pendingUpdate + stateUpdateSummary.syncing + stateUpdateSummary.failed + stateUpdateSummary.conflict
    : 0;
  const stateUpdateCurrentActivity = resolveStateUpdateCurrentActivity({
    pending: stateUpdatePendingCount,
    reconnect: stateUpdateReconnectDiagnostics,
  });
  const isStateUpdateActivityActive = hasStateUpdateSummary
    ? isActiveStateUpdateActivity(stateUpdateCurrentActivity)
    : isPendingWorkSyncing || isOperationalCoreReadinessChecking;
  // Presentation only: RECORDS already reports its durable sending state in this scope.
  const isAnyPendingWorkSyncing = (isPendingWorkSyncing && isStateUpdateActivityActive) || recordsSyncSummary.syncingCount > 0;
  const appVersion = useAppVersion({ open: isUserMenuOpen || isDiagnosticsOpen,
    scope: JSON.stringify([ownerKey, selectedContractId, api.getAuthSessionGeneration()]),
    automaticEnabled: Boolean(ownerKey),
    automaticSafe: pathname === '/' && !isUserMenuOpen && !isDiagnosticsOpen && !isSyncErrorModalOpen && !isAuthSessionRestoring && !isOfflinePreparationRunning && !isOfflinePreparationChecking && !isOperationalCoreReadinessChecking,
    writesActive: isPendingWorkSyncing || isAnyPendingWorkSyncing });
  const appShellFeedbackInput = {
    connectivityStatus,
    experienceActivity,
    hasConflict: syncConflictCount > 0,
    hasError: hasSyncError,
    hasReadConnectivityIssue: visibleErrorKind === "read",
    isAuthSessionRestoring,
    isOfflinePreparationRunning,
    isOfflinePreparationChecking,
    isOperationalCoreReadinessChecking: isOperationalCoreReadinessChecking && isStateUpdateActivityActive,
    isPendingWorkSyncing: isAnyPendingWorkSyncing,
    localStorageRecoveryNotice,
    offlineReadiness: offlineReadiness.offlineReadiness,
    offlinePreparationProgress: offlinePreparationDiagnostics?.appViews ?? null,
    offlinePreparationStatus: offlinePreparationDiagnostics?.status ?? null,
    offlinePreparationHomeListFailed: offlinePreparationDiagnostics?.homeList?.status === "error",
    offlinePreparationDiagnosticWriteFailed: offlinePreparationDiagnostics?.diagnosticWrite === "failed",
    offlinePreparationRecoveryFailed: Boolean(offlinePreparationDiagnostics?.runErrorCode),
    pendingCount: pendingRecordsCount,
    syncConfirmationVisible: toast?.id === "sync-success",
    writeFeedback,
    syncConflictCount,
    syncErrorCount: durableSyncErrorCount,
  } satisfies AppShellFeedbackInput;
  const shellStatusIndicator = resolveAppShellStatusIndicator(appShellFeedbackInput);
  const shellActivity = continuousShellActivity({ ...appShellFeedbackInput, attentionReadFailed: Boolean(attentionError) });
  const lastSync = stateUpdateReconnectDiagnostics.lastStateUpdateSync;
  const lastActivity = stateUpdateReconnectDiagnostics.lastStateUpdateActivity;
  const lastPreflight = stateUpdateReconnectDiagnostics.lastReconnectPreflight;
  const operationalStatus = resolveShellOperationalStatus({
    ...appShellFeedbackInput,
    isOperationalCoreReadinessChecking,
    connectionSince: connectionObservation.scope === connectionScope && connectionObservation.status === connectivityStatus
      ? coreConnectionSince(stateUpdateReconnectDiagnostics, connectionObservation.since) : null,
    requestHistory: stateUpdateReconnectDiagnostics.requestHistory ?? [],
    pendingKnown: attentionProblems !== null && !attentionError,
  });
  const lastSuccessfulSyncAt = lastSync && (lastSync.result === "success" || lastSync.result === "reconciled_success")
    ? lastSync.completedAt
    : null;
  const syncStatusDiagnostics = useMemo(() => buildSyncStatusDiagnostics({
    connectivity: {
      checkedAt: stateUpdateReconnectDiagnostics.currentConnectivity.updatedAt,
      status: stateUpdateReconnectDiagnostics.currentConnectivity.status,
    },
    conflicts: syncConflictCount,
    errors: durableSyncErrorCount,
    experience: experienceActivity,
    indicator: shellStatusIndicator,
    offlinePreparation: {
      diagnostics: offlinePreparationDiagnostics,
      activeInCurrentRuntime: isOfflinePreparationRunning,
      checkingInCurrentRuntime: isOfflinePreparationChecking,
      completedAt: offlinePreparationDiagnostics?.prewarmCompletedAt ?? null,
      startedAt: offlinePreparationDiagnostics?.prewarmStartedAt ?? null,
      status: offlinePreparationDiagnostics?.status ?? null,
    },
    pendingCount: pendingRecordsCount,
    readiness: {
      active: isOperationalCoreReadinessChecking && isStateUpdateActivityActive,
      checkedAt: lastPreflight?.readinessCompletedAt ?? lastPreflight?.readinessConfirmedAt ?? null,
      failed: lastActivity?.type === "ready_check" && lastActivity.result === "ready_failed",
      reason: lastActivity?.type === "ready_check" ? lastActivity.result : null,
      runId: lastPreflight?.syncRunId ?? null,
      startedAt: lastPreflight?.readinessStartedAt ?? null,
    },
    readIssue: visibleErrorKind === "read",
    session: { restoring: isAuthSessionRestoring, status },
    sync: {
      active: isAnyPendingWorkSyncing,
      completedAt: lastSync?.completedAt ?? null,
      lastSuccessAt: lastSuccessfulSyncAt,
      result: lastSync?.result ?? null,
      runId: lastSync?.syncRunId ?? null,
      startedAt: lastActivity?.type === "sync" && !lastActivity.completedAt ? lastActivity.startedAt : lastSync?.startedAt ?? null,
    },
    writeFeedback,
  }), [
    durableSyncErrorCount,
    experienceActivity,
    isAuthSessionRestoring,
    isOfflinePreparationRunning,
    isOfflinePreparationChecking,
    isOperationalCoreReadinessChecking,
    isAnyPendingWorkSyncing,
    isStateUpdateActivityActive,
    lastActivity,
    lastPreflight,
    lastSuccessfulSyncAt,
    lastSync,
    offlinePreparationDiagnostics,
    pendingRecordsCount,
    shellStatusIndicator,
    stateUpdateReconnectDiagnostics.currentConnectivity,
    status,
    syncConflictCount,
    visibleErrorKind,
    writeFeedback,
  ]);
  const refreshStateUpdateDiagnostics = diagnosticsStateUpdate.onRefresh;

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSyncStatusHistory((current) => updateSyncStatusHistory({
        at: new Date().toISOString(),
        current,
        next: syncStatusDiagnostics,
        runIds: {
          "Disponibilidad del servicio": lastPreflight?.syncRunId ?? null,
          "Envío de cambios": lastSync?.syncRunId ?? null,
        },
        scopeKey: ownerKey && selectedContractId ? syncDiagnosticScopeKey(ownerKey, selectedContractId) : null,
      }));
    }, 0);

    return () => clearTimeout(timeout);
  }, [lastPreflight?.syncRunId, lastSync?.syncRunId, ownerKey, selectedContractId, syncStatusDiagnostics]);

  useEffect(() => {
    if (!lastSync?.completedAt) {
      return;
    }

    const toastKey = `${lastSync.syncRunId ?? "sync"}:${lastSync.completedAt}`;

    if (lastToastSyncKeyRef.current === toastKey) {
      return;
    }

    lastToastSyncKeyRef.current = toastKey;

    const nextToast = resolveAppShellSuccessToast({
      operationsCompleted: lastSync.operationsCompleted,
      result: lastSync.result,
    });

    const timeout = nextToast ? setTimeout(() => setToast(nextToast), 0) : null;

    return () => {
      if (timeout) {
        clearTimeout(timeout);
      }
    };
  }, [lastSync?.completedAt, lastSync?.operationsCompleted, lastSync?.result, lastSync?.syncRunId]);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeout = setTimeout(() => setToast(null), APP_SHELL_TOAST_DURATION_MS);

    return () => clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!writeFeedbackSnapshot.id || !writeFeedbackSnapshot.scopeKey) return;
    const { id, scopeKey } = writeFeedbackSnapshot;
    const timeout = setTimeout(() => clearWriteFeedback(id, scopeKey), APP_SHELL_TOAST_DURATION_MS);
    return () => clearTimeout(timeout);
  }, [writeFeedbackSnapshot]);

  useEffect(() => {
    if (isDiagnosticsOpen && selectedDiagnosticsTab === "state-update") {
      void refreshStateUpdateDiagnostics();
    }
  }, [isDiagnosticsOpen, refreshStateUpdateDiagnostics, selectedDiagnosticsTab]);

  useEffect(() => {
    if (hasSyncError) {
      void refreshStateUpdateDiagnostics();
    }
  }, [hasSyncError, refreshStateUpdateDiagnostics]);

  useEffect(() => {
    void refreshStateUpdateDiagnostics();
  }, [refreshStateUpdateDiagnostics, stateUpdateReconnectRefreshKey]);

  const userInitials = useMemo(() => getUserInitials(userDisplayName), [userDisplayName]);
  const recordsDiagnosticsRows = getSyncDiagnosticsRows({
    summary: recordsSyncSummary,
    telemetry: null,
  });
  const recordsFailedDiagnosticsSections = getRecordsFailedOperationDiagnosticsSections(recordsFailedOperations);
  const recordsFailedDiagnosticsCopyText = formatRecordsFailedOperationDiagnosticsCopyText(recordsFailedDiagnosticsSections);
  const recordsFailedOperationsNotice = getRecordsFailedOperationsNotice(recordsSyncSummary);
  const firstPendingSyncError = pendingStateUpdateSyncErrors[0] ?? null;
  const shouldShowRecordsSyncErrorDetail = recordsSyncSummary.failedCount > 0 && !firstPendingSyncError;
  const syncErrorMessage = shouldShowRecordsSyncErrorDetail
    ? "Un cambio de RECORDS no pudo sincronizarse. Revisa el detalle durable retenido localmente."
    : formatPendingSyncErrorMessage(firstPendingSyncError);
  const syncErrorTechnicalRows = shouldShowRecordsSyncErrorDetail ? [] : getPendingSyncErrorTechnicalRows(firstPendingSyncError);
  const pendingSyncErrorCount = shouldShowRecordsSyncErrorDetail
    ? recordsSyncSummary.failedCount
    : pendingStateUpdateSyncErrors.length;
  const syncErrorSubtitle = shouldShowRecordsSyncErrorDetail
    ? (pendingSyncErrorCount > 1 ? `${pendingSyncErrorCount} cambios retenidos con error` : "1 cambio retenido con error")
    : (pendingSyncErrorCount > 1 ? `${pendingSyncErrorCount} cambios no pudieron sincronizarse` : "1 cambio no pudo sincronizarse");
  const canRetryFirstPendingSyncError = Boolean(
    firstPendingSyncError?.manualRetryable && firstPendingSyncError.manualRetryToken,
  );
  const statusIndicator = (
    <ShellOperationalStatusIndicator
      model={operationalStatus}
      {...shellActivity}
      compact={width < 600}
      onPress={() => { setSelectedDiagnosticsTab(shellActivity.attention !== "Datos sin actualizar" && shellActivity.attention !== "No se pudieron cargar los datos" && shellStatusIndicator.state === "error" ? "problems" : "sync"); setIsDiagnosticsOpen(true); }}
    />
  );
  const userMenuButton = (
    <Pressable
      accessibilityLabel="Abrir menú de navegación y cuenta"
      accessibilityState={{ expanded: isUserMenuOpen }}
      accessibilityRole="button"
      onPress={openUserMenu}
      style={[styles.userButton, { minHeight: 44, minWidth: 44, justifyContent: "center", flexShrink: 0 }]}
    >
      <Menu color={colors.primary} size={22} />
    </Pressable>
  );

  function goBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace("/");
  }

  if (status === "loading") {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (status === "anonymous") {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <DesktopNavigationProvider>
    <View style={styles.shell}>
      <DesktopSidebar visible={navigationPinned} width={getDesktopSidebarWidth(width)} footer={<View style={{ gap: 4, paddingTop: 12 }}>
        <Pressable accessibilityRole="button" onPress={() => setIsDiagnosticsOpen(true)} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 10 }}><Text style={{ color: colors.primary }}>Diagnóstico</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir cuenta y ajustes" onPress={openUserMenu} style={{ minHeight: 44, gap: 4, justifyContent: "center", paddingHorizontal: 10 }}>
          <Text numberOfLines={2} style={{ color: colors.text }}>{userDisplayName}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{appVersion.executed ? `Versión ${appVersion.executed.version}` : "Versión anterior"}</Text>
        </Pressable>
      </View>} />
      <View style={styles.mainArea}>
      <AppShellHeader pathname={pathname} width={width} wide={isWideLayout}
        contractName={context?.contracts.find(contract => contract.id === selectedContractId)?.name}
        category={category}
        fallbackTitle={experienceActivity?.appViewId === visibleAppViewId ? experienceActivity.appViewTitle : null}
        status={statusIndicator} menu={<View style={{ display: navigationPinned ? "none" : "flex" }}>{userMenuButton}</View>} onBack={goBack} onContractPress={openUserMenu} />

      <View style={styles.content}>
        <ShellExperienceHeadingProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} />
        </ShellExperienceHeadingProvider>
      </View>
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setIsDiagnosticsOpen(false)}
        transparent
        visible={isDiagnosticsOpen}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalPanel,
              styles.diagnosticsModalPanel,
              isWideLayout ? styles.diagnosticsModalPanelWide : styles.modalPanelCompact,
              { height: diagnosticsModalHeight, maxHeight: diagnosticsModalHeight },
            ]}
          >
            <View style={[styles.modalHeader, styles.diagnosticsModalHeader]}>
              <Text style={styles.modalTitle}>Diagnostico</Text>
              <Pressable
                accessibilityLabel="Cerrar diagnostico"
                accessibilityRole="button"
                onPress={() => setIsDiagnosticsOpen(false)}
                style={interaction => [styles.modalCloseButton, actionSurface(false, interaction, Boolean(false))]}
              >
                <Text style={styles.modalCloseText}>Cerrar</Text>
              </Pressable>
            </View>
            <AppVersionDiagnostic value={appVersion} />
            <View style={styles.diagnosticsNavigation}>
              <ScrollView
                contentContainerStyle={styles.diagnosticsTabList}
                horizontal
                showsHorizontalScrollIndicator={shouldShowDiagnosticsTabScrollIndicator(width)}
                style={styles.diagnosticsTabs}
              >
                {GLOBAL_DIAGNOSTIC_TABS.map((tab) => {
                  const isSelected = selectedDiagnosticsTab === tab.id;

                  return (
                    <Pressable
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isSelected }}
                      key={tab.id}
                      onPress={() => setSelectedDiagnosticsTab(normalizeDiagnosticTabId(tab.id))}
                      style={[styles.diagnosticsTab, isSelected ? styles.diagnosticsTabSelected : null]}
                    >
                      <Text style={[styles.diagnosticsTabText, isSelected ? styles.diagnosticsTabTextSelected : null]}>
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
            <ScrollView
              contentContainerStyle={styles.diagnosticsContent}
              keyboardShouldPersistTaps="handled"
              style={styles.diagnosticsContentScroll}
            >
              {selectedDiagnosticsTab === "problems" ? (
                <View style={{ gap: 12 }}>
                  <Text style={styles.diagnosticsTitle}>Problemas de sincronización</Text>
                  <Text>{attentionError ?? (attentionProblems === null ? "Leyendo cambios locales…" : attentionProblems.length === 0 ? shellStatusIndicator.state === "error" ? "No hay cambios locales por revisar. Consulta Sincronización para ver el aviso activo." : "No hay cambios locales por revisar." : attentionProblems.length === 1 ? "1 cambio local" : `${attentionProblems.length} cambios locales`)}</Text>
                  {attentionProblems?.map(problem => (
                    <View key={problem.key} style={{ gap: 8, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 8 }}>
                      <Text style={styles.diagnosticsSectionTitle}>{problem.experience ?? "Experiencia no disponible"}</Text>
                      <Text>{problem.recordName ?? "Registro no identificado"}{problem.date ? ` · ${problem.date.split("-").reverse().join("-")}` : " · Fecha no disponible"}</Text>
                      <Text>{problem.state === "conflict" ? "En conflicto" : problem.state === "failed" ? "Fallido" : "Pendiente"}</Text>
                      <Text>{syncAttentionReason(problem)}</Text>
                      {problem.href ? <Pressable accessibilityRole="button" onPress={() => { setIsDiagnosticsOpen(false); router.push(problem.href as never); }} style={interaction => [styles.secondaryModalButton, actionSurface(false, interaction, Boolean(false))]}>
                        <Text>{problem.state === "conflict" ? "Revisar conflicto" : "Revisar cambio"}</Text>
                      </Pressable> : <Text>Faltan metadatos para abrir la experiencia. Los detalles están en Diagnóstico.</Text>}
                    </View>
                  ))}
                </View>
              ) : null}
              {selectedDiagnosticsTab === "sync" ? (
                <SyncStatusDiagnosticsPanel
                  getSQLiteDiagnostics={definitionCache.getSQLiteCoordinatorDiagnostics}
                  key={`${ownerKey ?? "none"}:${selectedContractId ?? "none"}`}
                  diagnostics={syncStatusDiagnostics}
                  history={syncStatusHistory}
                />
              ) : null}
              {selectedDiagnosticsTab === "pwa" ? (
                <PwaDiagnostics diagnostics={offlineReadiness} offlinePreparationDiagnostics={offlinePreparationDiagnostics} showTitle={false} />
              ) : null}
              {selectedDiagnosticsTab === "performance" ? (
                <RecordsPerformanceDiagnostics key={`${ownerKey ?? "none"}:${selectedContractId ?? "none"}`} history={recordsOpeningHistory.history} />
              ) : null}
              {selectedDiagnosticsTab === "state-update" ? (
                <StateUpdateDiagnosticsPanel
                  visibleAppViewId={/^\/view\/[^/]+\/?$/.test(pathname) ? visibleAppViewId : null}
                  diagnostics={diagnosticsStateUpdate.diagnostics}
                  error={diagnosticsStateUpdate.error}
                  isSyncing={diagnosticsStateUpdate.isSyncing}
                  onRefresh={diagnosticsStateUpdate.onRefresh}
                  onRetryFailed={diagnosticsStateUpdate.onRetryFailed}
                  onSyncNow={diagnosticsStateUpdate.onSyncNow}
                  reconnect={stateUpdateReconnectDiagnostics}
                  run={diagnosticsStateUpdate.run}
                  variant="embedded"
                />
              ) : null}
              {selectedDiagnosticsTab === "records" ? (
                <RecordsGlobalDiagnostics
                  copyText={recordsFailedDiagnosticsCopyText}
                  failedSections={recordsFailedDiagnosticsSections}
                  notice={recordsFailedOperationsNotice}
                  onRetryOperation={retryFailedRecordOperation}
                  rows={recordsDiagnosticsRows}
                  totalFailedCount={recordsSyncSummary.failedCount}
                />
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setIsSyncErrorModalOpen(false)}
        transparent
        visible={isSyncErrorModalOpen}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalPanel, isWideLayout ? styles.modalPanelWide : styles.modalPanelCompact]}>
            <View style={styles.modalHeader}>
              <View style={styles.syncErrorTitleBlock}>
                <Text style={styles.modalTitle}>Error de sincronizacion</Text>
                <Text style={styles.syncErrorSubtitle}>{syncErrorSubtitle}</Text>
              </View>
              <Pressable
                accessibilityLabel="Cerrar detalle de error de sincronizacion"
                accessibilityRole="button"
                onPress={() => setIsSyncErrorModalOpen(false)}
                style={interaction => [styles.modalCloseButton, actionSurface(false, interaction, Boolean(false))]}
              >
                <Text style={styles.modalCloseText}>Cerrar</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.modalScroll}>
              <View style={styles.syncErrorMessageBox}>
                <Text style={styles.syncErrorMessage}>{syncErrorMessage}</Text>
              </View>
              <Text style={styles.diagnosticsTitle}>Detalle tecnico</Text>
              {syncErrorTechnicalRows.length > 0 ? (
                syncErrorTechnicalRows.map(([label, value]) => (
                  <View key={label} style={styles.diagnosticsRow}>
                    <Text style={styles.diagnosticsLabel}>{label}</Text>
                    <Text {...noTranslateProps} style={styles.diagnosticsValue}>{String(value)}</Text>
                  </View>
                ))
              ) : null}
              {shouldShowRecordsSyncErrorDetail ? (
                <RecordsFailedDiagnostics
                  copyText={recordsFailedDiagnosticsCopyText}
                  failedSections={recordsFailedDiagnosticsSections}
                  notice={recordsFailedOperationsNotice}
                  onRetryOperation={retryFailedRecordOperation}
                  totalFailedCount={recordsSyncSummary.failedCount}
                />
              ) : null}
            </ScrollView>
            <View style={styles.syncErrorFooter}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setIsDiagnosticsOpen(true);
                  setSelectedDiagnosticsTab(shouldShowRecordsSyncErrorDetail ? "records" : "state-update");
                  setIsSyncErrorModalOpen(false);
                }}
                style={interaction => [styles.secondaryModalButton, actionSurface(false, interaction, Boolean(false))]}
              >
                <Text style={styles.secondaryModalButtonText}>Abrir diagnostico</Text>
              </Pressable>
              {canRetryFirstPendingSyncError ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={diagnosticsStateUpdate.isSyncing}
                  onPress={() => {
                    void diagnosticsStateUpdate.onRetryFailed(firstPendingSyncError?.manualRetryToken ?? null);
                    setIsSyncErrorModalOpen(false);
                  }}
                  style={[styles.primaryModalButton, diagnosticsStateUpdate.isSyncing ? styles.primaryModalButtonDisabled : null]}
                >
                  <Text style={styles.primaryModalButtonText}>
                    {diagnosticsStateUpdate.isSyncing ? "Reintentando" : "Reintentar"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => { if(!appVersion.updating)setIsUserMenuOpen(false); }}
        transparent
        visible={isUserMenuOpen}
      >
        <View style={[styles.modalBackdrop, { justifyContent: "flex-start", alignItems: navigationPinned ? "flex-end" : "flex-start", padding: 0 }]}>
          <SafeAreaInsetsContext.Consumer>{insets => <View testID="shell-navigation-menu" accessibilityViewIsModal style={[styles.userMenuPanel, { borderRadius: 0, height: "100%", maxHeight: "100%", width: Math.min(380, width), paddingTop: Math.max(16, insets?.top ?? 0), paddingBottom: Math.max(16, insets?.bottom ?? 0) }]}>
            <View style={styles.userMenuHeader}>
              <View style={styles.userMenuIdentity}>
                <View style={styles.userAvatarLarge}>
                  <Text style={styles.userAvatarLargeText}>{userInitials}</Text>
                </View>
                <View style={styles.userMenuText}>
                  <Text numberOfLines={1} style={styles.userMenuName}>{userDisplayName}</Text>
                  {me?.user.email ? <Text numberOfLines={1} style={styles.userMenuEmail}>{me.user.email}</Text> : null}
                </View>
              </View>
              <Pressable
                accessibilityLabel="Cerrar menu de usuario"
                accessibilityRole="button"
                disabled={appVersion.updating}
                onPress={() => { if(!appVersion.updating)setIsUserMenuOpen(false); }}
                style={interaction => [styles.userMenuCloseButton, actionSurface(false, interaction, Boolean(false))]}
              >
                <X color={colors.textSecondary} size={18} strokeWidth={2.2} />
              </Pressable>
            </View>
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 20, paddingVertical: 4 }} keyboardShouldPersistTaps="handled">
              {!appVersion.updating ? <AppNavigationMenu showNavigation={!navigationPinned} onNavigate={() => setIsUserMenuOpen(false)} /> : null}
              <AppVersionMenu value={appVersion} />
              <Pressable accessibilityRole="button" accessibilityLabel={GLOBAL_DIAGNOSTICS_BUTTON.accessibilityLabel} disabled={appVersion.updating}
                onPress={() => { setIsUserMenuOpen(false); setIsDiagnosticsOpen(true); }}
                style={[styles.secondaryModalButton, { minHeight: 44, flexDirection: "row", gap: 8 }]}>
                <AppIcon icon={GLOBAL_DIAGNOSTICS_BUTTON.icon} size={18} color={colors.primary} />
                <Text style={styles.secondaryModalButtonText}>Diagnóstico detallado</Text>
              </Pressable>
            </ScrollView>
            <View style={styles.userMenuFooter}>
              <Pressable
                accessibilityLabel="Cerrar sesion" disabled={appVersion.updating}
                accessibilityRole="button"
                onPress={() => {
                  setIsUserMenuOpen(false);
                  void signOut();
                }}
                style={interaction => [styles.logoutButton, actionSurface(false, interaction, Boolean(false))]}
              >
                <LogOut color={colors.danger} size={16} strokeWidth={2.2} />
                <Text style={styles.logoutText}>Cerrar sesion</Text>
              </Pressable>
            </View>
          </View>
          }</SafeAreaInsetsContext.Consumer>
        </View>
      </Modal>
    </View>
    </DesktopNavigationProvider>
  );
}

function PwaDiagnostics({
  diagnostics,
  offlinePreparationDiagnostics,
  showTitle = true,
}: {
  diagnostics: ReturnType<typeof useOfflineReadiness>;
  offlinePreparationDiagnostics: OfflinePreparationDiagnostics | null;
  showTitle?: boolean;
}) {
  const rows = [
    ["Base local del runtime", LOCAL_DATABASE_NAME],
    ["Bundle de esta pagina", getExecutingWebBundleName() ?? "no disponible"],
    ["runningMode", diagnostics.runningMode],
    ["serviceWorkerSupported", diagnostics.serviceWorkerSupported ? "yes" : "no"],
    ["registrationScope", diagnostics.registrationScope ?? "none"],
    ["controllerPresent", diagnostics.controllerPresent ? "yes" : "no"],
    ["activeScriptURL", diagnostics.activeScriptURL ? new URL(diagnostics.activeScriptURL).pathname : "none"],
    ["shellCacheVersion", diagnostics.shellCacheVersion ?? "none"],
    ["shellReady", diagnostics.shellReady ? "yes" : "no"],
    ["sessionSnapshotPresent", diagnostics.sessionSnapshotPresent ? "yes" : "no"],
    ["navigationCachePresent", diagnostics.navigationCachePresent ? "yes" : "no"],
    ["SQLiteReady", diagnostics.sqliteReady ? "yes" : "no"],
  ];
  const preparationRows = getOfflinePreparationRows(offlinePreparationDiagnostics);

  return (
    <View style={styles.diagnostics}>
      {showTitle ? <Text style={styles.diagnosticsTitle}>Diagnostico PWA</Text> : null}
      <BrowserStorageDiagnostics />
      {rows.map(([label, value]) => (
        <View key={label} style={styles.diagnosticsRow}>
          <Text style={styles.diagnosticsLabel}>{label}</Text>
          <Text {...noTranslateProps} style={styles.diagnosticsValue}>{value}</Text>
        </View>
      ))}
      <Text style={styles.diagnosticsTitle}>Preparacion offline</Text>
      {preparationRows.map(([label, value]) => (
        <View key={label} style={styles.diagnosticsRow}>
          <Text style={styles.diagnosticsLabel}>{label}</Text>
          <Text {...noTranslateProps} style={styles.diagnosticsValue}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

function SyncStatusDiagnosticsPanel({
  diagnostics,
  getSQLiteDiagnostics,
  history,
}: {
  diagnostics: ReturnType<typeof buildSyncStatusDiagnostics>;
  getSQLiteDiagnostics: () => SQLiteCoordinatorDiagnostics;
  history: SyncStatusHistory;
}) {
  const { ownerKey, selectedContractId } = useSession();
  const navigationEvents = useSyncExternalStore(subscribeHomeNavigationEvents, getHomeNavigationEvents, getHomeNavigationEvents);
  const navigationRows = homeNavigationRows(navigationEvents, ownerKey, selectedContractId);
  const panelEvents = useSyncExternalStore(subscribePanelReadEvents, getPanelReadEvents, getPanelReadEvents);
  const panelRows = panelReadRows(panelEvents, ownerKey, selectedContractId);
  const [copyState, setCopyState] = useState<"idle" | "success" | "error">("idle");
  const copyResetTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentSince = [...history.events].reverse().find((event) => event.process === "Indicador")?.at ?? null;
  const sqliteDiagnostics = getSQLiteDiagnostics();

  async function handleCopy() {
    if (copyResetTimeout.current) {
      clearTimeout(copyResetTimeout.current);
    }

    try {
      await copyTextToClipboard(formatSyncStatusDiagnosticsCopy(diagnostics, history, getSQLiteDiagnostics()) + "\n\nInicio — lista offline (historial en memoria, máximo 30 eventos)\n" + navigationRows.map(([label, value]) => `${label}: ${value}`).join("\n") + "\n\nPANEL — revisiones y snapshots (historial en memoria, máximo 80 eventos)\n" + panelRows.map(([label, value]) => `${label}: ${value}`).join("\n"));
      setCopyState("success");
      copyResetTimeout.current = setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("error");
    }
  }

  useEffect(() => () => {
    if (copyResetTimeout.current) clearTimeout(copyResetTimeout.current);
  }, []);

  return (
    <View style={styles.syncDiagnostics}>
      <View style={styles.syncDiagnosticsHeader}>
        <View style={styles.syncDiagnosticsTitleBlock}>
          <Text style={styles.diagnosticsTitle}>Sincronización</Text>
          <Text style={styles.syncDiagnosticsReason}>{diagnostics.reason}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={handleCopy} style={interaction => [styles.secondaryModalButton, actionSurface(false, interaction, Boolean(false))]}>
          <Text style={styles.secondaryModalButtonText}>
            {copyState === "success" ? "Copiado" : copyState === "error" ? "No se pudo copiar" : "Copiar diagnóstico de sincronización"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.syncSummaryGrid}>
        <SyncSummaryValue label="Estado actual" value={syncStateLabel(diagnostics.indicator.state)} />
        <SyncSummaryValue label="Anima" value={diagnostics.indicator.state === "working" ? "Sí" : "No"} />
        <SyncSummaryValue label="Desde" value={currentSince ?? "Sin información"} />
        <SyncSummaryValue label="Último éxito" value={diagnostics.lastSuccessfulSyncAt ?? "Sin información"} />
      </View>
      <Text style={styles.syncActivitiesText}>
        Actividades concurrentes: {diagnostics.activities.join(", ") || "Ninguna"}
      </Text>
      <Text style={styles.syncActivitiesText}>
        SQLite activa: {sqliteDiagnostics.active?.name ?? "Ninguna"} · En espera: {sqliteDiagnostics.waitingTotal}
      </Text>

      <Text style={styles.diagnosticsTitle}>Checklist automático</Text>
      <View style={styles.syncChecklist}>
        {diagnostics.checklist.map((entry) => (
          <DiagnosticDisclosureRow
            key={entry.id}
            icon={syncStateIcon(entry.state)}
            primary={entry.label}
            secondary={`${entry.state}${entry.count !== null ? ` (${entry.count})` : ""}`}
          >
              <Text style={styles.syncChecklistDetail}>{entry.detail}</Text>
              <Text style={styles.syncChecklistMeta}>
                Comprobado: {entry.checkedAt ?? "Sin información"} · Inicio: {activeSince(entry, history)} · Duración: {formatActiveDuration(activeSince(entry, history))}
              </Text>
          </DiagnosticDisclosureRow>
        ))}
      </View>

      <Text style={styles.diagnosticsTitle}>Inicio — lista offline</Text>
      <Text style={styles.syncHistoryNotice}>Sólo metadata del scope activo; historial en memoria, máximo 30 eventos.</Text>
      {navigationRows.map(([label, value]) => <View key={label}><Text style={styles.diagnosticsLabel}>{label}</Text><Text selectable style={styles.diagnosticsValue}>{value}</Text></View>)}
      <Text style={styles.diagnosticsTitle}>PANEL — revisiones y snapshots</Text>
      <Text style={styles.syncHistoryNotice}>Sólo revisiones y huellas del scope activo; sin filtros, búsquedas ni datos de registros. Memoria, máximo 80 eventos.</Text>
      {panelRows.map(([label, value]) => <View key={label}><Text style={styles.diagnosticsLabel}>{label}</Text><Text selectable style={styles.diagnosticsValue}>{value}</Text></View>)}
      <Text style={styles.diagnosticsTitle}>Historial breve</Text>
      <Text style={styles.syncHistoryNotice}>En memoria, máximo 50 eventos; se limpia al cerrar o cambiar sesión/contrato.</Text>
      {history.events.length ? [...history.events].reverse().map((event, index) => (
        <DiagnosticDisclosureRow
          key={`${event.at}:${event.process}:${event.runId ?? index}`}
          primary={event.process}
          secondary={`${event.at} · ${event.to}`}
        >
          <Text style={styles.syncHistoryTransition}>{event.from} → {event.to}</Text>
          <Text style={styles.syncChecklistDetail}>{event.reason}</Text>
          {event.runId ? <Text style={styles.syncChecklistMeta}>run: {event.runId}</Text> : null}
        </DiagnosticDisclosureRow>
      )) : <Text style={styles.syncHistoryNotice}>Sin información</Text>}
    </View>
  );
}

function SyncSummaryValue({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.syncSummaryValue}>
      <Text style={styles.diagnosticsLabel}>{label}</Text>
      <Text selectable style={styles.diagnosticsValue}>{value}</Text>
    </View>
  );
}

function syncStateLabel(state: ReturnType<typeof buildSyncStatusDiagnostics>["indicator"]["state"]) {
  if (state === "working") return "En curso";
  if (state === "pending") return "Pendiente";
  if (state === "error") return "Error";
  if (state === "offline") return "Offline";
  return "Correcto";
}

function syncStateIcon(state: SyncChecklistState) {
  if (state === "Correcto") return <CheckCircle2 color={colors.success} size={18} />;
  if (state === "En curso") return <Clock3 color={colors.info} size={18} />;
  if (state === "Error") return <AlertCircle color={colors.danger} size={18} />;
  return <CircleDashed color={colors.textSecondary} size={18} />;
}

function RecordsPerformanceDiagnostics({ history }: { history: RecordsOpeningMeasurement[] }) {
  const [copyState, setCopyState] = useState<"idle" | "success" | "error">("idle");
  const copyResetTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (copyResetTimeout.current) clearTimeout(copyResetTimeout.current);
  }, []);

  async function handleCopy() {
    try {
      await copyTextToClipboard(formatRecordsOpeningPerformanceCopy(history));
      setCopyState("success");
      if (copyResetTimeout.current) clearTimeout(copyResetTimeout.current);
      copyResetTimeout.current = setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("error");
    }
  }

  return (
    <View style={styles.diagnostics}>
      <View style={styles.diagnosticsSectionHeader}>
        <View style={styles.performanceTitleBlock}>
          <Text style={styles.diagnosticsTitle}>Rendimiento de experiencias</Text>
          <Text style={styles.diagnosticsNotice}>El detalle indica si cada medición comenzó en la ruta o en el renderer.</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={handleCopy} style={interaction => [styles.secondaryModalButton, actionSurface(false, interaction, Boolean(false))]}>
          <Text style={styles.secondaryModalButtonText}>
            {copyState === "success" ? "Copiado" : copyState === "error" ? "No se pudo copiar" : "Copiar diagnóstico de rendimiento"}
          </Text>
        </Pressable>
      </View>
      {history.length === 0 ? <Text style={styles.diagnosticsNotice}>Sin información</Text> : history.map((entry) => (
        <DiagnosticDisclosureRow
          key={entry.id}
          primary={entry.appViewTitle}
          secondary={`${getOpeningPrimaryTimingLabel(entry)} · ${performanceResultLabel(entry.result)}`}
        >
          <Text style={styles.syncHistoryAt}>{entry.startedAt} · {entry.appViewType ?? "RECORDS"}{entry.variant ? ` / ${entry.variant}` : ""}</Text>
          {performanceRows(entry).map(([label, value]) => (
            <View key={`${entry.id}:${label}`} style={styles.diagnosticsRow}>
              <Text style={styles.diagnosticsLabel}>{label}</Text>
              <Text {...noTranslateProps} style={styles.diagnosticsValue}>{value}</Text>
            </View>
          ))}
        </DiagnosticDisclosureRow>
      ))}
    </View>
  );
}

function performanceRows(entry: RecordsOpeningMeasurement): [string, string][] {
  return [
    ["Medición", entry.id],
    ["Fuente inicial", entry.source],
    ["Origen de medición", entry.origin ?? "renderer (historial anterior)"],
    ["Tipo / variante", `${entry.appViewType ?? "RECORDS"} / ${entry.variant ?? "No aplica"}`],
    ["Cobertura local", entry.coverage],
    ["Mostrados / procesados", `${entry.shownCount} / ${entry.processedCount}`],
    ["Primeras filas", performanceDuration(entry.timeToFirstRowsMs)],
    ["Primera presentación útil", performanceDuration(entry.firstUsefulContentMs ?? entry.timeToFirstRowsMs)],
    ["Lista para operar", performanceDuration(entry.readyMs ?? null)],
    ["Resolución de experiencia", performanceDuration(entry.appViewResolutionMs ?? null)],
    ["Lectura local", performanceDuration(entry.localReadMs)],
    ["Actualización remota", performanceDuration(entry.remoteRefreshMs)],
    ["Preparación", performanceDuration(entry.preparationMs)],
    ["Error", entry.errorCode ?? "none"],
    ["Módulos PANEL", entry.moduleSummary ? `${entry.moduleSummary.loaded} cargados, ${entry.moduleSummary.empty} vacíos, ${entry.moduleSummary.failed} fallidos, ${entry.moduleSummary.total} total` : "No aplica"],
  ];
}

function performanceDuration(value: number | null) {
  return value === null ? "Sin información" : `${value} ms`;
}

function performanceResultLabel(result: RecordsOpeningMeasurement["result"]) {
  if (result === "in_progress") return "En curso";
  if (result === "completed") return "Completado";
  if (result === "cancelled") return "Cancelado";
  if (result === "interrupted") return "Interrumpido";
  return "Error";
}

function RecordsGlobalDiagnostics({
  copyText,
  failedSections,
  notice,
  onRetryOperation,
  rows,
  totalFailedCount,
}: {
  copyText: string;
  failedSections: ReturnType<typeof getRecordsFailedOperationDiagnosticsSections>;
  notice: string | null;
  onRetryOperation(manualRetryToken: string): Promise<void>;
  rows: [string, string | number | boolean | null][];
  totalFailedCount: number;
}) {
  return (
    <View style={styles.diagnostics}>
      <Text style={styles.diagnosticsTitle}>RECORDS</Text>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.diagnosticsRow}>
          <Text style={styles.diagnosticsLabel}>{label}</Text>
          <Text {...noTranslateProps} style={styles.diagnosticsValue}>{String(value)}</Text>
        </View>
      ))}
      <RecordsFailedDiagnostics
        copyText={copyText}
        failedSections={failedSections}
        notice={notice}
        onRetryOperation={onRetryOperation}
        totalFailedCount={totalFailedCount}
      />
    </View>
  );
}

function RecordsFailedDiagnostics({
  copyText,
  failedSections,
  notice,
  onRetryOperation,
  totalFailedCount,
}: {
  copyText: string;
  failedSections: ReturnType<typeof getRecordsFailedOperationDiagnosticsSections>;
  notice: string | null;
  onRetryOperation(manualRetryToken: string): Promise<void>;
  totalFailedCount: number;
}) {
  const [copyState, setCopyState] = useState<"idle" | "success" | "error">("idle");
  const [retryingToken, setRetryingToken] = useState<string | null>(null);
  const copyResetTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (copyResetTimeout.current) {
      clearTimeout(copyResetTimeout.current);
    }
  }, []);

  if (totalFailedCount <= 0) {
    return null;
  }

  async function handleCopyRecordsDiagnostics() {
    if (!copyText.trim()) {
      return;
    }

    if (copyResetTimeout.current) {
      clearTimeout(copyResetTimeout.current);
      copyResetTimeout.current = null;
    }

    try {
      await copyTextToClipboard(copyText);
      setCopyState("success");
      copyResetTimeout.current = setTimeout(() => {
        setCopyState("idle");
        copyResetTimeout.current = null;
      }, 2000);
    } catch {
      setCopyState("error");
    }
  }

  async function handleRetryOperation(manualRetryToken: string) {
    setRetryingToken(manualRetryToken);

    try {
      await onRetryOperation(manualRetryToken);
    } finally {
      setRetryingToken(null);
    }
  }

  const canCopy = copyText.trim().length > 0;
  const copyButtonText = copyState === "success"
    ? "Copiado"
    : copyState === "error"
      ? "No se pudo copiar"
      : "Copiar diagnóstico";

  return (
    <View style={styles.diagnosticsSection}>
      <View style={styles.diagnosticsSectionHeader}>
        <Text style={styles.diagnosticsTitle}>Errores de RECORDS</Text>
        <Pressable
          accessibilityRole="button"
          disabled={!canCopy}
          onPress={handleCopyRecordsDiagnostics}
          style={[styles.secondaryModalButton, !canCopy ? styles.primaryModalButtonDisabled : null]}
        >
          <Text style={styles.secondaryModalButtonText}>{copyButtonText}</Text>
        </Pressable>
      </View>
      {notice ? <Text style={styles.diagnosticsNotice}>{notice}</Text> : null}
      {failedSections.length > 0 ? (
          failedSections.map((section) => (
          <DiagnosticDisclosureRow
            action={section.action.kind === "correct-required" ? (
                <Text style={styles.diagnosticsNotice}>Resolver error</Text>
              ) : section.manualRetryable && section.manualRetryToken ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={retryingToken === section.manualRetryToken}
                  onPress={() => {
                    if (section.manualRetryToken) {
                      void handleRetryOperation(section.manualRetryToken);
                    }
                  }}
                  style={[styles.secondaryModalButton, retryingToken === section.manualRetryToken ? styles.primaryModalButtonDisabled : null]}
                >
                  <Text style={styles.secondaryModalButtonText}>
                    {retryingToken === section.manualRetryToken ? "Reintentando" : "Reintentar"}
                  </Text>
                </Pressable>
              ) : null}
            key={section.title}
            primary={section.title}
            secondary={String(section.rows.find(([label]) => label.toLowerCase().includes("estado"))?.[1] ?? "Error")}
          >
            {section.rows.map(([label, value]) => (
              <View key={`${section.title}:${label}`} style={styles.diagnosticsRow}>
                <Text style={styles.diagnosticsLabel}>{label}</Text>
                <Text {...noTranslateProps} style={styles.diagnosticsValue}>{String(value)}</Text>
              </View>
            ))}
          </DiagnosticDisclosureRow>
        ))
      ) : (
        <Text style={styles.diagnosticsNotice}>
          Hay errores durables de RECORDS, pero no se pudo resolver la operacion asociada.
        </Text>
      )}
    </View>
  );
}

function DiagnosticDisclosureRow({
  action,
  children,
  icon,
  primary,
  secondary,
}: {
  action?: ReactNode;
  children: ReactNode;
  icon?: ReactNode;
  primary: string;
  secondary: string;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={styles.disclosureRow}>
      <View style={styles.disclosureSummaryLine}>
        <Pressable
          accessibilityHint="Muestra u oculta el detalle"
          accessibilityLabel={`${primary}. ${secondary}`}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
          style={styles.disclosureToggle}
        >
          <View style={styles.disclosureIndicator}>{expanded ? <ChevronDown color={colors.primary} size={18} /> : <ChevronRight color={colors.primary} size={18} />}</View>
          {icon ? <View style={styles.syncChecklistIcon}>{icon}</View> : null}
          <Text style={styles.disclosurePrimary}>{primary}</Text>
          <Text style={styles.disclosureSecondary}>{secondary}</Text>
        </Pressable>
        {action ? <View style={styles.disclosureAction}>{action}</View> : null}
      </View>
      {expanded ? <View style={styles.disclosureDetail}>{children}</View> : null}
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

function getOfflinePreparationRows(diagnostics: OfflinePreparationDiagnostics | null) {
  if (!diagnostics) {
    return [
      ["Estado", "idle"],
      ["AppViews", "0/0"],
      ["Ultima AppView", "none"],
      ["Top lento", "none"],
    ];
  }

  return [
    ["Estado", diagnostics.status],
    ["runId", diagnostics.runId ?? "none"],
    ["trigger", diagnostics.trigger ?? "none"],
    ["startedAt", diagnostics.prewarmStartedAt ?? "none"],
    ["completedAt", diagnostics.prewarmCompletedAt ?? "none"],
    ["durationMs", String(diagnostics.prewarmDurationMs ?? "none")],
    ["slow", diagnostics.slow ? "yes" : "no"],
    ["AppViews", `${diagnostics.appViews.completed}/${diagnostics.appViews.total}`],
    ["failed", String(diagnostics.appViews.failed)],
    ["running", String(diagnostics.appViews.running)],
    ["Ultima AppView", diagnostics.lastAppView ? `${diagnostics.lastAppView.fingerprint} ${diagnostics.lastAppView.stage} ${diagnostics.lastAppView.result}` : "none"],
    ...offlinePreparationFailureRows(diagnostics).filter(([label]) => label !== "runId"),
    ["Top lento", diagnostics.slowestStages.map((stage) => `${stage.stage}:${stage.durationMs ?? "none"}ms`).join(", ") || "none"],
  ];
}

function getUserInitials(value: string | null | undefined) {
  if (!value) {
    return "?";
  }

  const parts = value
    .replace(/@.*/, "")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  return (parts[0]?.[0] ?? "?").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

export function createShellBaseStyles(p: ThemeColors = colors) {
  return StyleSheet.create({
  backButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: p.surface,
    borderColor: p.controlBorder,
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  backText: {
    color: p.onSecondary,
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 26,
  },
  center: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  content: {
    flex: 1,
  },
  diagnostics: {
    backgroundColor: p.surface,
    gap: 6,
  },
  diagnosticsIconButton: {
    alignItems: "center",
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  diagnosticsLabel: {
    color: p.textSecondary,
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
  },
  diagnosticsRow: {
    flexDirection: "row",
    gap: 8,
  },
  diagnosticsModalPanelWide: {
    maxWidth: 920,
  },
  diagnosticsModalHeader: {
    flexShrink: 0,
    padding: 16,
  },
  diagnosticsModalPanel: {
    gap: 0,
    padding: 0,
  },
  diagnosticsNavigation: {
    borderBottomColor: p.border,
    borderBottomWidth: 1,
    flexShrink: 0,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  diagnosticsContent: {
    padding: 16,
    paddingBottom: 20,
  },
  diagnosticsContentScroll: {
    flex: 1,
    minHeight: 0,
  },
  diagnosticsNotice: {
    color: p.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  diagnosticsTab: {
    alignItems: "center",
    backgroundColor: p.secondary,
    borderColor: p.controlBorder,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: metrics.controlMinHeight,
    paddingHorizontal: 14,
  },
  diagnosticsTabList: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 4,
    paddingRight: 2,
  },
  diagnosticsTabSelected: {
    backgroundColor: p.primary,
    borderColor: p.selectionBorder,
  },
  diagnosticsTabs: {
    flexGrow: 0,
    flexShrink: 0,
  },
  diagnosticsTabText: {
    color: p.text,
    fontSize: 12,
    fontWeight: "800",
  },
  diagnosticsTabTextSelected: {
    color: p.onPrimary,
  },
  diagnosticsTitle: {
    color: p.text,
    fontSize: 14,
    fontWeight: "800",
  },
  diagnosticsSection: {
    borderColor: p.border,
    borderTopWidth: 1,
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
  },
  diagnosticsSectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  diagnosticsSectionTitle: {
    color: p.text,
    fontSize: 12,
    fontWeight: "800",
  },
  diagnosticsSubsection: {
    gap: 6,
  },
  diagnosticsValue: {
    color: p.text,
    flex: 1,
    fontSize: 12,
    minWidth: 0,
    textAlign: "right",
  },
  header: {
    alignItems: "stretch",
    minHeight: 56,
    width: "100%",
  },
  headerActions: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "flex-end",
    minWidth: 0,
  },
  headerMainRow: {
    alignItems: "center",
    flexDirection: "row",
    width: "100%",
  },
  headerStatusRow: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 8,
    width: "100%",
  },
  headerStatusZone: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minWidth: 0,
  },
  headerUserRow: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 4,
    width: "100%",
  },
  headerCompact: {
    paddingHorizontal: APP_SHELL_HORIZONTAL_GUTTER,
    paddingVertical: 10,
  },
  headerWide: {
    alignSelf: "center",
    paddingHorizontal: APP_SHELL_DESKTOP_GUTTER,
    paddingVertical: 12,
  },
  headerIdentity: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 12,
    minWidth: 0,
  },
  logoutButton: {
    alignItems: "center",
    alignSelf: "flex-end",
    backgroundColor: p.dangerSurface,
    borderColor: p.dangerBorder,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: metrics.controlMinHeight,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  logoutText: {
    color: p.danger,
    fontWeight: "800",
  },
  modalBackdrop: {
    alignItems: "center",
    backgroundColor: p.overlay,
    flex: 1,
    justifyContent: "center",
    padding: 16,
  },
  modalCloseButton: {
    alignItems: "center",
    backgroundColor: p.secondary,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: metrics.controlMinHeight,
    paddingHorizontal: 12,
  },
  modalCloseText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  modalHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  modalPanel: {
    backgroundColor: p.surface,
    borderRadius: 8,
    gap: 14,
    maxHeight: "86%",
    padding: 16,
    width: "100%",
  },
  modalPanelCompact: {
    maxWidth: 620,
  },
  modalPanelWide: {
    maxWidth: 680,
  },
  modalScroll: {
    flexShrink: 1,
  },
  modalTitle: {
    color: p.text,
    flex: 1,
    fontSize: 18,
    fontWeight: "800",
  },
  primaryModalButton: {
    alignItems: "center",
    backgroundColor: p.primary,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: metrics.controlMinHeight,
    paddingHorizontal: 14,
  },
  primaryModalButtonDisabled: {
    opacity: 0.55,
  },
  primaryModalButtonText: {
    color: p.onPrimary,
    fontWeight: "800",
  },
  disclosureAction: {
    flexShrink: 0,
  },
  disclosureDetail: {
    gap: 6,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  disclosureIndicator: {
    alignItems: "center",
    flexShrink: 0,
    justifyContent: "center",
    width: 20,
  },
  disclosurePrimary: {
    color: p.text,
    flexGrow: 1,
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "800",
    minWidth: 120,
  },
  disclosureRow: {
    borderBottomColor: p.border,
    borderBottomWidth: 1,
  },
  disclosureSecondary: {
    color: p.textSecondary,
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17,
  },
  disclosureSummaryLine: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 4,
  },
  disclosureToggle: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: 6,
    borderWidth: 2,
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    minHeight: 44,
    minWidth: 0,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  performanceEntry: {
    borderBottomColor: p.border,
    borderBottomWidth: 1,
    gap: 6,
    paddingVertical: 12,
  },
  performanceEntryTitle: {
    color: p.text,
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
    minWidth: 180,
  },
  performanceResult: {
    color: p.textSecondary,
    fontSize: 12,
    fontWeight: "800",
  },
  performanceTitleBlock: {
    flex: 1,
    gap: 4,
    minWidth: 220,
  },
  secondaryModalButton: {
    alignItems: "center",
    backgroundColor: p.secondary,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: metrics.controlMinHeight,
    paddingHorizontal: 14,
  },
  secondaryModalButtonText: {
    color: p.onSecondary,
    fontWeight: "800",
  },
  mainArea: { flex: 1, minWidth: 0 },
  shell: {
    backgroundColor: p.canvas,
    flex: 1,
    flexDirection: "row",
    overflow: "hidden",
  },
  offlinePreparationProgress: {
    alignItems: "center",
    maxWidth: 220,
    width: "100%",
  },
  offlinePreparationProgressFill: {
    backgroundColor: p.warningSurface,
    borderRadius: 2,
    height: 3,
  },
  offlinePreparationProgressFillIncomplete: {
    backgroundColor: p.warningSurface,
  },
  offlinePreparationProgressText: {
    color: p.warning,
    fontSize: 10,
    lineHeight: 13,
    textAlign: "center",
  },
  offlinePreparationProgressTrack: {
    backgroundColor: p.warningSurface,
    borderRadius: 2,
    flexDirection: "row",
    height: 3,
    overflow: "hidden",
    width: "100%",
  },
  statusIndicator: {
    alignItems: "center",
    flexShrink: 1,
    gap: 3,
    justifyContent: "center",
    minWidth: 0,
    width: "100%",
  },
  statusIndicatorSummary: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minWidth: 0,
  },
  statusLabel: {
    color: p.textSecondary,
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
    textAlign: "center",
  },
  syncActivitiesText: {
    color: p.text,
    fontSize: 12,
    lineHeight: 18,
  },
  syncChecklist: {
    borderColor: p.border,
    borderTopWidth: 1,
  },
  syncChecklistContent: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  syncChecklistDetail: {
    color: p.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  syncChecklistHeading: {
    alignItems: "flex-start",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  syncChecklistIcon: {
    paddingTop: 1,
    width: 22,
  },
  syncChecklistLabel: {
    color: p.textSecondary,
    flexGrow: 1,
    fontSize: 13,
    fontWeight: "800",
  },
  syncChecklistMeta: {
    color: p.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  syncChecklistRow: {
    alignItems: "flex-start",
    borderBottomColor: p.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 8,
    paddingVertical: 9,
  },
  syncChecklistState: {
    color: p.text,
    fontSize: 12,
    fontWeight: "700",
  },
  syncDiagnostics: {
    backgroundColor: p.surface,
    gap: 12,
  },
  syncDiagnosticsHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "space-between",
  },
  syncDiagnosticsReason: {
    color: p.text,
    fontSize: 13,
    lineHeight: 18,
  },
  syncDiagnosticsTitleBlock: {
    flex: 1,
    gap: 4,
    minWidth: 220,
  },
  syncHistoryAt: {
    color: p.textSecondary,
    fontSize: 11,
  },
  syncHistoryNotice: {
    color: p.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  syncHistoryProcess: {
    color: p.text,
    fontSize: 12,
    fontWeight: "800",
  },
  syncHistoryRow: {
    borderBottomColor: p.border,
    borderBottomWidth: 1,
    gap: 3,
    paddingVertical: 8,
  },
  syncHistoryTransition: {
    color: p.text,
    fontSize: 12,
    fontWeight: "700",
  },
  syncSummaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  syncSummaryValue: {
    backgroundColor: p.surfaceSubtle,
    borderColor: p.border,
    borderRadius: 6,
    borderWidth: 1,
    flexBasis: 180,
    flexGrow: 1,
    gap: 3,
    minWidth: 0,
    padding: 9,
  },
  syncErrorFooter: {
    borderColor: p.dangerBorder,
    borderTopWidth: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "flex-end",
    paddingTop: 12,
  },
  syncErrorMessage: {
    color: p.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  syncErrorMessageBox: {
    backgroundColor: p.dangerSurface,
    borderColor: p.dangerBorder,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
    padding: 12,
  },
  syncErrorSubtitle: {
    color: p.danger,
    fontSize: 12,
    fontWeight: "700",
  },
  syncErrorTitleBlock: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  title: {
    color: p.text,
    fontSize: 26,
    fontWeight: "800",
  },
  titleCompact: {
    fontSize: 22,
  },
  titleBlock: {
    flexShrink: 1,
    minWidth: 0,
  },
  titleRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    minWidth: 0,
  },
  userAvatar: {
    alignItems: "center",
    backgroundColor: p.selection,
    borderRadius: 16,
    height: 32,
    justifyContent: "center",
    flexShrink: 0,
    width: 32,
  },
  userAvatarLarge: {
    alignItems: "center",
    backgroundColor: p.selection,
    borderRadius: 24,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  userAvatarLargeText: {
    color: p.onSecondary,
    fontWeight: "900",
  },
  userAvatarText: {
    color: p.onSecondary,
    fontSize: 12,
    fontWeight: "900",
  },
  userButton: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    maxWidth: 220,
    minHeight: metrics.controlMinHeight,
    minWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  userButtonText: {
    color: p.onSecondary,
    flexShrink: 1,
    fontWeight: "800",
    lineHeight: 18,
    textAlign: "right",
  },
  userButtonCompact: {
    justifyContent: "center",
    maxWidth: "100%",
    width: "100%",
  },
  userButtonTextCompact: {
    textAlign: "left",
  },
  userMenuBody: {
    minHeight: 20,
  },
  userMenuCloseButton: {
    alignItems: "center",
    borderRadius: 8,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  userMenuEmail: {
    color: p.text,
    flexShrink: 1,
    marginTop: 2,
  },
  userMenuFooter: {
    alignItems: "flex-end",
    borderTopColor: p.border,
    borderTopWidth: 1,
    paddingTop: 14,
  },
  userMenuHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  userMenuIdentity: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 12,
    minWidth: 0,
  },
  userMenuName: {
    color: p.text,
    flexShrink: 1,
    fontSize: 18,
    fontWeight: "800",
  },
  userMenuPanel: {
    backgroundColor: p.surfaceAlternate,
    borderRadius: 8,
    gap: 14,
    maxHeight: "86%",
    padding: 16,
    width: "100%",
  },
  userMenuPanelCompact: {
    maxWidth: 420,
  },
  userMenuPanelWide: {
    maxWidth: 460,
  },
  userMenuText: {
    flex: 1,
    minWidth: 0,
  },
});
}
const baseStyles = createShellBaseStyles();

const styles = baseStyles;
export function createShellDesktopStyles(p: ThemeColors = colors) {
  const base = createShellBaseStyles(p);
  return StyleSheet.create({
  ...desktopStyleColors(base),
  shell: { ...base.shell, flexDirection: "row" },
  headerIdentity: { ...base.headerIdentity, flex: 0, minWidth: 48 },
  headerWide: { ...base.headerWide, minHeight: 72, backgroundColor: p.surface },
});
}
const desktopStyles = createShellDesktopStyles();
