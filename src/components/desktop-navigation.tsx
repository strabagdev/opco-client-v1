import { AssignedExperienceNavigation } from "./assigned-experience-navigation";
import { scopedDesktopCatalog } from "../lib/desktop-navigation";
import { type ThemeColors } from "../theme/tokens";
import { colors } from "../theme/paint";
import { usePathname } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { subscribeLocalDatabaseCacheChanges } from "../lib/local-db";
import { revisionCanonical } from "../lib/revision-receipts";
import type { AppView } from "../lib/opco-api";
import { useSession } from "../state/session";

const Catalog = createContext<(scope: string, views: AppView[]) => void>(() => undefined);
const Views = createContext<AppView[]>([]);
export const usePublishDesktopCatalog = () => useContext(Catalog);
export const useAssignedAppViews = () => useContext(Views);

export function DesktopNavigationProvider({ children }: { children: ReactNode }) {
  const { api, ownerKey, selectedContractId, definitionCache } = useSession();
  const authGeneration = api.getAuthSessionGeneration();
  const scope = JSON.stringify([ownerKey, selectedContractId]);
  const [catalog, setCatalog] = useState<{ scope: string; authGeneration: number; views: AppView[] } | null>(null);
  const generation = useRef(0);
  const publish = useCallback((scope: string, views: AppView[]) => {
    generation.current += 1;
    setCatalog(previous => previous?.scope === scope && previous.authGeneration === authGeneration &&
      revisionCanonical(previous.views) === revisionCanonical(views) ? previous : { scope, authGeneration, views });
  }, [authGeneration]);
  useEffect(() => {
    let active = true, sequence = 0;
    async function read() {
      const request = ++sequence;
      const revision = generation.current;
      if (!ownerKey || !selectedContractId) return;
      try {
        const snapshot = await definitionCache.getAppViews(ownerKey, selectedContractId);
        if (active && api.isAuthSessionCurrent(authGeneration) && request === sequence && revision === generation.current && snapshot) {
          setCatalog(previous => previous?.scope === scope && previous.authGeneration === authGeneration &&
            revisionCanonical(previous.views) === revisionCanonical(snapshot.views) ? previous : { scope, authGeneration, views: snapshot.views });
        }
      } catch { /* Navigation never substitutes another scope or requests extra remote data. */ }
    }
    void read();
    const unsubscribe = ownerKey && selectedContractId ? subscribeLocalDatabaseCacheChanges(() => { void read(); },
      { ownerKey, contractId: selectedContractId, kinds: ["navigation"] }) : () => undefined;
    return () => { active = false; unsubscribe(); };
  }, [api, authGeneration, definitionCache, ownerKey, selectedContractId, scope]);
  const views = scopedDesktopCatalog(catalog?.authGeneration === authGeneration ? catalog : null, ownerKey, selectedContractId);
  return <Catalog.Provider value={publish}><Views.Provider value={views}>{children}</Views.Provider></Catalog.Provider>;
}

export function DesktopSidebar({ width, visible, footer }: { width: number; visible: boolean; footer?: ReactNode }) {
  const { context, connectivityStatus } = useSession();
  const views = useAssignedAppViews();
  const pathname = usePathname();
  return <View testID="desktop-sidebar" style={[styles.sidebar, { width, display: visible ? "flex" : "none" }]}>
    <Text style={styles.brand}>Opco</Text>
    <Text style={styles.organization}>{context?.organization.name ?? "-"}</Text>
    <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
      <AssignedExperienceNavigation views={views} pathname={pathname} knownOffline={connectivityStatus === "offline"} />
    </ScrollView>
    {footer}
    {Platform.OS === "web" ? <style>{`
      [data-testid="assigned-experience-navigation"] [role="link"]:hover {background:${colors.surfaceSubtle}}
      [data-testid="assigned-experience-navigation"] [role="link"][aria-current="page"] {background:${colors.selection}}
      [data-testid="assigned-experience-navigation"] [role="link"]:focus-visible,
      [data-testid="shell-navigation-menu"] :focus-visible,
      [data-testid="compact-header"] [role="button"]:focus-visible,
      [data-testid="desktop-sidebar"] [role="link"]:focus-visible,
      [data-testid="desktop-sidebar"] [role="button"]:focus-visible {outline:3px solid ${colors.focus};outline-offset:2px}
      [data-testid="desktop-contract-choices"] [role="button"]:focus-visible {outline-color:${colors.primary}}
      [data-testid="desktop-sidebar"] [role="button"] {overflow-wrap:anywhere}
      [data-testid="desktop-header"] [role="button"]:focus-visible,
      [data-testid="desktop-home"] [role="link"]:focus-visible,
      [data-testid="desktop-home"] [role="button"]:focus-visible,
      [data-testid="desktop-attendance"] [role="button"]:focus-visible,
      [data-testid="desktop-attendance"] input:focus-visible,
      [data-testid="desktop-attendance"] textarea:focus-visible {outline:3px solid ${colors.primary};outline-offset:2px}
      [data-testid="desktop-attendance"] [data-testid="attendance-person-row"]:hover {background:${colors.selection}}
    `}</style> : null}
  </View>;
}
export function createDesktopNavigationStyles(p: ThemeColors = colors) {
  return StyleSheet.create({
  sidebar: { backgroundColor: p.surfaceAlternate, padding: 16, paddingTop: 22, flexShrink: 0, zIndex: 10 },
  brand: { color: p.primary, fontSize: 26, fontWeight: "800" },
  organization: { color: p.textSecondary, marginTop: 8, marginBottom: 20, fontSize: 12 },
  scroll: { flex: 1, minHeight: 0 },
});
}
const styles = createDesktopNavigationStyles();
