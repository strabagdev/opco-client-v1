import { actionSurface } from "../theme/operational-presentation";
import { type ThemeColors } from "../theme/tokens";
import { colors } from "../theme/paint";
import { useContext, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useAssignedAppViews } from "./desktop-navigation";
import { desktopNavigation } from "../lib/desktop-navigation";
import { appViewIdFromPathname } from "../lib/write-feedback";
import { APP_NAVIGATION_PINNED_BREAKPOINT } from "../lib/app-shell-layout";

type Props = {
  pathname: string;
  contractName?: string;
  fallbackTitle?: string | null;
  category?: unknown;
  width: number;
  wide: boolean;
  status: ReactNode;
  menu: ReactNode;
  onBack(): void;
  onContractPress(): void;
};

/** One controls/identity tree at every width; content stays mounted outside it. */
export function AppShellHeader({ pathname, contractName, fallbackTitle, category, width, wide, status, menu, onBack, onContractPress }: Props) {
  const views = useAssignedAppViews();
  const insets = useContext(SafeAreaInsetsContext);
  const home = pathname === "/";
  const viewId = appViewIdFromPathname(pathname);
  const navigation = desktopNavigation(views, pathname, category);
  const homeTitle = navigation.sections.find(section => section.id === navigation.selectedCategory)?.title ?? "Inicio";
  const title = home ? homeTitle : views.find(view => view.id === viewId)?.name ?? fallbackTitle ?? "Experiencia";
  const compact = width < 600;
  return <View testID={wide ? "desktop-header" : "compact-header"} style={[s.header, { paddingTop: (insets?.top ?? 0) + 8 }, wide && s.headerWide]}>
    <View style={s.row}>
      <View testID="shell-header-tools" pointerEvents="box-none" style={[s.tools, !compact && s.toolsWide]}>
        <View style={s.menu}>{menu}</View>
        <View style={s.status}>{status}</View>
      </View>
      <View testID="shell-header-identity" pointerEvents="box-none" style={[s.middle, !compact && { paddingLeft: width < APP_NAVIGATION_PINNED_BREAKPOINT ? 50 : 0, paddingRight: 176 }]}>
        <View style={s.titleRow}>
          {!home ? <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack} style={interaction => [s.back, actionSurface(false, interaction)]}><Text style={s.backText}>←</Text></Pressable> : null}
          <Text testID="shell-experience-title" accessibilityRole="header" aria-level={1} accessibilityLabel={`Ubicación: ${title}`} style={[s.title, compact && s.titleCompact]}>{title}</Text>
        </View>
        <Pressable testID="shell-contract-selector" accessibilityRole="button" accessibilityLabel={`Contrato: ${contractName ?? "Selecciona un contrato"}. Cambiar contrato`} onPress={onContractPress} style={[s.contractAction, !home && s.contractIndented]}>
          <Text style={s.contract}>{contractName ?? "Selecciona un contrato"} ⌄</Text>
        </Pressable>
      </View>
    </View>
  </View>;
}

export function createShellHeaderS(p: ThemeColors = colors) {
  return StyleSheet.create({
    header: { backgroundColor: p.canvas, paddingHorizontal: 12, paddingBottom: 8, minWidth: 0, flexShrink: 0 },
    headerWide: { paddingHorizontal: 24 },
    row: { position: "relative", minWidth: 0, minHeight: 76 },
    tools: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 76, minWidth: 0 },
    toolsWide: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 },
    menu: { flexShrink: 0 },
    back: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 8 },
    backText: { color: p.primary, fontSize: 22 },
    middle: { minWidth: 0 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0, minHeight: 44 },
    contractAction: { minHeight: 44, justifyContent: "center", minWidth: 0 },
    contractIndented: { marginStart: 50 },
    contract: { color: p.textSecondary, fontSize: 12, lineHeight: 17 },
    title: { color: p.text, fontSize: 22, lineHeight: 27, fontWeight: "700", flex: 1, minWidth: 0 },
    titleCompact: { fontSize: 20, lineHeight: 25 },
    status: { flexShrink: 0, alignItems: "flex-end" },
  });
}
const s = createShellHeaderS();
