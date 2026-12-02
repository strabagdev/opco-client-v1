import { useEffect, useState } from "react";
import { typography } from "../theme/tokens";
import { colors } from "../theme/paint";
import { AccessibilityInfo, ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";

// Existing consumers remain static. PANEL opts into a circular, motion-aware status.
export function ReadLoadingState({ compact = false, circular = false, mode }: { compact?: boolean; circular?: boolean; mode: "initial" | "refresh" }) {
  return <View accessibilityLiveRegion="polite" style={[styles.container, compact ? styles.compact : null, circular ? styles.row : null]}>
    {circular ? <ReadSpinner /> : null}
    <Text style={styles.label}>{circular ? mode === "initial" ? "Cargando información…" : "Actualizando…" : mode === "initial" ? "Esperando datos…" : "Actualizando este módulo…"}</Text>
  </View>;
}

function ReadSpinner() {
  return Platform.OS === "web" ? <>
    <ActivityIndicator testID="panel-read-spinner" size="small" color={colors.primary} accessible={false} />
    <style>{`@media (prefers-reduced-motion:reduce){[data-testid="panel-read-spinner"] *{animation:none!important}}`}</style>
  </> : <NativeReadSpinner />;
}

function NativeReadSpinner() {
  const reduced = useReducedMotion();
  return <ActivityIndicator size="small" color={colors.primary} animating={!reduced} hidesWhenStopped={false} accessible={false} />;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let mounted = true;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) setReduced(value);
    }).catch(() => undefined);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  return reduced;
}

const styles = StyleSheet.create({
  container: { justifyContent: "center", minHeight: 64 },
  compact: { minHeight: 28 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "flex-start", gap: 8 },
  label: { color: colors.textSecondary, ...typography.meta },
});
