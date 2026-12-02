import { StyleSheet, Text, View } from "react-native";
import { ReadLoadingState } from "../../components/read-loading-indicator";
import type { PanelResponse } from "../../lib/opco-api";
import { colors } from "../../theme/paint";

export type PanelReadFeedbackItem = {
  id: string;
  title: string;
  kind: "initial" | "refresh" | "empty" | "ready" | "error" | "input" | "unavailable";
  message?: string;
  recovering?: boolean;
};

/** A presentation of the existing read state, not a second request lifecycle. */
export function panelReadFeedbackItem(id: string, title: string, state: {
  isLoading: boolean;
  error: string | null;
  errorCode: string | null;
  panel: PanelResponse | null;
} | undefined): PanelReadFeedbackItem {
  const item = { id, title };
  // A retained error remains actionable even while its explicit recovery is reading.
  if (state?.error) return { ...item, kind: state.errorCode ? "error" : "input", message: state.error, recovering: state.isLoading };
  if (!state || state.isLoading) return { ...item, kind: state?.panel ? "refresh" : "initial" };
  const dataset = state.panel?.datasets.find(dataset => dataset.id === id);
  if (!dataset) return { ...item, kind: "unavailable", message: "Información no disponible para este conjunto de datos." };
  return { ...item, kind: dataset.rows.length === 0 && dataset.pagination.total === 0 && !dataset.pagination.hasMore ? "empty" : "ready" };
}

/** Always outside the results gate; reserve one status row per configured dataset. */
export function PanelReadFeedback({ items, resultsVisible = false }: { items: PanelReadFeedbackItem[]; resultsVisible?: boolean }) {
  const visible = items.filter(item => item.kind !== "ready" && !(resultsVisible && item.kind === "empty"));
  if (!visible.length) return null;
  return <View testID="panel-read-feedback" style={s.container}>
    {visible.map(item => <View key={item.id} testID={`panel-read-feedback-${item.id}`}
      accessibilityLiveRegion="polite" style={s.slot}>
      {item.recovering ? <ReadLoadingState circular compact mode="refresh" /> : null}
      {item.kind === "initial" || item.kind === "refresh" ? <ReadLoadingState circular compact mode={item.kind} />
        : <Text style={[s.message, item.kind === "error" && s.error]}>{item.kind === "empty" ? "No hay registros para esta consulta."
          : item.kind === "ready" ? "" : item.message}</Text>}
      {items.length > 1 ? <Text style={s.title}>· {item.title}</Text> : null}
    </View>)}
  </View>;
}

const s = StyleSheet.create({
  container: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4, paddingVertical: 4 },
  slot: { minHeight: 28, flexDirection: "row", alignItems: "center", flexWrap: "wrap", maxWidth: "100%", gap: 4 },
  title: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
  message: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  error: { color: colors.danger },
});
