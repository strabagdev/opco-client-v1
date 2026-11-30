import { ThemeSelection } from "../theme/theme-selection";
import { type ThemeColors } from "../theme/tokens";
import { colors } from "../theme/paint";
import { usePathname, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { CompactSelect } from "./compact-select";
import { AssignedExperienceNavigation } from "./assigned-experience-navigation";
import { useAssignedAppViews } from "./desktop-navigation";
import { useSession } from "../state/session";

/** Reuses the assigned navigation catalog and existing contract/session handler. No data fetching. */
export function AppNavigationMenu({ onNavigate, showNavigation }: { onNavigate(): void; showNavigation: boolean }) {
  const { context, connectivityStatus, selectedContractId, setSelectedContractId } = useSession();
  const router = useRouter();
  const views = useAssignedAppViews();
  const pathname = usePathname();
  return <View style={s.content}>
    <View style={s.group}>
      <Text accessibilityRole="header" style={s.label}>Contexto de trabajo</Text>
      <Text style={s.text}>{context?.organization.name ?? "Organización no disponible"}</Text>
      {context?.contracts.length ? <CompactSelect label="Contrato activo" required value={selectedContractId ?? ""}
        options={context.contracts.map(contract => ({ value: contract.id, label: `${contract.name} · ${contract.role}` }))}
        onChange={value => {
          onNavigate();
          if (String(value) !== selectedContractId) { void setSelectedContractId(String(value)); router.replace("/"); }
        }} /> : <Text style={s.text}>No hay contratos disponibles.</Text>}
    </View>
    {showNavigation ? <AssignedExperienceNavigation views={views} pathname={pathname} knownOffline={connectivityStatus === "offline"} onNavigate={onNavigate} /> : null}
    <ThemeSelection />
  </View>;
}

export function createNavigationMenuS(p: ThemeColors = colors) {
  return StyleSheet.create({
  content: { gap: 20 }, group: { gap: 8, minWidth: 0 },
  label: { color: p.textSecondary, fontSize: 13, fontWeight: "700" },
  text: { color: p.text, fontSize: 15, lineHeight: 21 },
  link: { paddingHorizontal: 12, paddingVertical: 12, borderRadius: 8, minHeight: 44, justifyContent: "center" },
  active: { backgroundColor: p.selection }, linkText: { color: p.primary, fontSize: 16, fontWeight: "600" },
});
}
const s = createNavigationMenuS();
