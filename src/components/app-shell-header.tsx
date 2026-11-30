import { actionSurface } from "../theme/operational-presentation";
import { type ThemeColors } from "../theme/tokens";
import { colors } from "../theme/paint";
import { useContext, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useAssignedAppViews } from "./desktop-navigation";
import { desktopNavigation } from "../lib/desktop-navigation";
import { appViewIdFromPathname } from "../lib/write-feedback";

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

/** Same tree at every width. Header activity never changes the content's geometry. */
export function AppShellHeader({ pathname, contractName, fallbackTitle, category, width, wide, status, menu, onBack, onContractPress }: Props) {
  const views = useAssignedAppViews();
  const insets = useContext(SafeAreaInsetsContext);
  const home = pathname === "/";
  const viewId = appViewIdFromPathname(pathname);
  const navigation = desktopNavigation(views, pathname, category);
  const homeTitle = navigation.sections.find(section => section.id === navigation.selectedCategory)?.title ?? "Inicio";
  const title = home ? homeTitle : views.find(view => view.id === viewId)?.name ?? fallbackTitle ?? "Experiencia";
  const compact = width < 600;
  return <View testID={wide ? "desktop-header" : "compact-header"} style={[s.header, { height: (compact ? 104 : 88) + (insets?.top ?? 0), paddingTop: insets?.top ?? 0 }, wide && s.headerWide]}>
    <View style={s.row}>
      <View style={s.menu}>{menu}</View>
      {!home ? <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack} style={interaction => [s.back, actionSurface(false, interaction)]}><Text style={s.backText}>←</Text></Pressable> : null}
      <View style={s.middle}>
        <Text accessibilityRole="header" aria-level={1} accessibilityLabel={`Ubicación: ${title}`} numberOfLines={compact ? 2 : 1} style={[s.title, compact && s.titleCompact]}>{title}</Text>
        <Pressable testID="shell-contract-selector" accessibilityRole="button" accessibilityLabel={`Contrato: ${contractName ?? "Selecciona un contrato"}. Cambiar contrato`} onPress={onContractPress} style={s.contractAction}>
          <Text numberOfLines={1} style={s.contract}>{contractName ?? "Selecciona un contrato"} ⌄</Text>
        </Pressable>
      </View>
      <View style={s.status}>{status}</View>
    </View>
  </View>;
}

export function createShellHeaderS(p: ThemeColors = colors) {
  return StyleSheet.create({
    header: { backgroundColor: p.canvas, paddingHorizontal: 12, minWidth: 0, flexShrink: 0, justifyContent: "center" },
    headerWide: { paddingHorizontal: 24 },
    row: { flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0 },
    menu: { flexShrink: 0 },
    back: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 8 },
    backText: { color: p.primary, fontSize: 22 },
    middle: { flex: 1, minWidth: 0 },
    contractAction: { minHeight: 44, justifyContent: "center", minWidth: 0 },
    contract: { color: p.textSecondary, fontSize: 12, lineHeight: 17 },
    title: { color: p.text, fontSize: 22, lineHeight: 27, fontWeight: "700" },
    titleCompact: { fontSize: 17, lineHeight: 21 },
    status: { flexShrink: 0, alignItems: "flex-end" },
  });
}
const s = createShellHeaderS();
