import { useId, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { colors as p, focusStyle } from "../../../theme/paint";

/** One mounted list at every width. Folding changes visibility, never its identity. */
export function AttendanceDaySection({ compact, count, complete, children, onDemand = false, open = false, onToggle, onRefresh, loading = false, error }: {
  compact: boolean; count: number | null; complete: boolean; children: ReactNode;
  onDemand?: boolean; open?: boolean; onToggle?():void; onRefresh?():void; loading?:boolean; error?:string|null;
}) {
  const [expanded, setExpanded] = useState(false);
  const [focused, setFocused] = useState(false);
  const id = useId();
  const visible = !compact || expanded;
  if (onDemand) return <View style={s.section} testID="attendance-day-section">
    <Pressable testID="attendance-day-toggle" accessibilityRole="button" accessibilityLabel={open ? "Cerrar historial" : "Ver historial"}
      accessibilityState={{expanded:open}} aria-expanded={open} aria-controls={id} onPress={onToggle} style={[s.heading,s.toggle]}>
      <Text style={s.title}>{open ? "Historial" : "Ver historial"}</Text><Text style={s.link}>{open ? "Cerrar" : "Ver"}</Text>
    </Pressable>
    {open ? <View nativeID={id} testID="attendance-day-content" style={s.content}>
      <Text>Consulta del estado local al abrir o actualizar. Para consultar cambios posteriores, pulsa Actualizar.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Actualizar historial" accessibilityState={{busy:loading}} onPress={onRefresh} style={s.toggle}><Text style={s.link}>Actualizar historial</Text></Pressable>
      {loading ? <ActivityIndicator accessibilityLabel="Consultando historial local" /> : null}
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      {children}
    </View> : null}
  </View>;
  const title = `Registros del día${count === null ? "" : ` · ${count}${complete ? "" : " disponibles"}`}`;
  return <View style={s.section} testID="attendance-day-section">
    <Pressable testID="attendance-day-toggle" accessibilityRole={compact ? "button" : "header"}
      accessibilityLabel={title} accessibilityState={compact ? { expanded: visible } : undefined}
      aria-expanded={compact ? visible : undefined}
      aria-controls={id} disabled={!compact} focusable={compact}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onPress={() => setExpanded(value => !value)} style={[s.heading, compact && s.toggle, compact && focused && focusStyle]}>
      <Text style={s.title}>{title}</Text>
      {compact ? <Text style={s.link}>{expanded ? "Ocultar" : "Ver"}</Text> : null}
    </Pressable>
    <View nativeID={id} testID="attendance-day-content" style={[s.content, !visible && s.hidden]}
      onFocus={() => { if (!compact) setExpanded(true); }}
      accessibilityElementsHidden={!visible} importantForAccessibility={visible ? "auto" : "no-hide-descendants"}>
      {children}
    </View>
  </View>;
}
const s = StyleSheet.create({
  section: { minWidth: 0, gap: 16 },
  heading: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, minWidth: 0 },
  toggle: { paddingVertical: 8 },
  title: { color: p.text, fontSize: 18, fontWeight: "700", flex: 1, minWidth: 0 },
  link: { color: p.primary, fontSize: 14, fontWeight: "700" },
  content: { gap: 20, minWidth: 0 }, hidden: { display: "none" },
});
