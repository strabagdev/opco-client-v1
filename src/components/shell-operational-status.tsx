import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { ShellOperationalStatus } from "../lib/shell-status-presentation";
import { colors } from "../theme/paint";
import { operationalPaint } from "../theme/operational-presentation";

/** A reserved activity slot and one diagnostic entry. No hooks, probes or timers. */
export function ShellOperationalStatusIndicator({ model, active, attention, compact = false, onPress }: {
  model: ShellOperationalStatus;
  active: boolean;
  attention: string | null;
  compact?: boolean;
  onPress(): void;
}) {
  const connection = operationalPaint(model.connection.tone);
  return <Pressable testID="shell-operational-status" accessibilityRole="button"
    accessibilityLabel={`Conexión: ${model.connection.label}. Sincronización: ${model.sync.label}.${active ? " Actividad en curso." : ""}${model.notice ? ` ${model.notice}.` : ""}`}
    accessibilityLiveRegion="polite"
    accessibilityHint="Abre Diagnóstico para revisar conexión, pendientes y problemas"
    onPress={onPress} style={[s.button, compact && s.compact]}>
    <View style={s.summary}>
      <View testID="shell-activity-slot" style={s.activity}>
        {active ? <ActivityIndicator testID="shell-activity-indicator" accessibilityLabel="Actividad en curso" size="small" color={colors.primary} /> : null}
      </View>
      <Text numberOfLines={2} style={[s.connection, { color: connection.color }]}>{model.connection.label}</Text>
    </View>
    <View style={s.attentionSlot}>
      {attention ? <Text testID="shell-attention" numberOfLines={1} style={[s.attention, { color: model.sync.kind === "error" ? colors.danger : colors.warning }]}>{attention}</Text> : null}
    </View>
    {Platform.OS === "web" ? <style>{`@media (prefers-reduced-motion:reduce){[data-testid="shell-activity-indicator"] *{animation:none!important}}`}</style> : null}
  </Pressable>;
}
const s = StyleSheet.create({
  button: { width: 154, height: 76, paddingHorizontal: 4, justifyContent: "center", borderRadius: 6, flexShrink: 0 },
  compact: { width: 112 },
  summary: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", minHeight: 34, gap: 6 },
  activity: { width: 18, height: 20, justifyContent: "center", alignItems: "center", flexShrink: 0 },
  connection: { color: colors.textSecondary, fontSize: 12, lineHeight: 16, flexShrink: 1, textAlign: "right" },
  attentionSlot: { height: 20, justifyContent: "center", alignItems: "flex-end" },
  attention: { fontSize: 11, lineHeight: 16 },
});
