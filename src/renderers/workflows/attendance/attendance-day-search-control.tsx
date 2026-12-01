import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Search, X } from "lucide-react-native";
import { useFieldAccessibility } from "../../../components/field-accessibility";
import { colors as p, focusStyle } from "../../../theme/paint";
import { actionSurface } from "../../../theme/operational-presentation";

export function AttendanceDaySearchControl({ value, onChange, people, records, complete, ready, partialPresentation = false }: {
  value: string; onChange(value: string): void; people: number; records: number; complete: boolean; ready: boolean; partialPresentation?: boolean;
}) {
  const a11y = useFieldAccessibility("Buscar en los registros del día");
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  return <View style={s.block} testID="attendance-day-search">
    <Text nativeID={a11y.labelId} style={s.label}>Buscar en los registros del día</Text>
    <View style={[s.control, focused && focusStyle]}>
      <View accessible={false} aria-hidden><Search size={18} color={p.textSecondary} /></View>
      <TextInput ref={input} {...a11y.controlProps} placeholder="Buscar en los registros del día" value={value} onChangeText={onChange}
        autoCapitalize="none" autoCorrect={false} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={s.input} />
      {value ? <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda de registros del día"
        onPress={() => { onChange(""); input.current?.focus(); }} style={interaction => [s.clear, actionSurface(false, interaction, false)]}>
        <X size={18} color={p.textSecondary} />
      </Pressable> : null}
    </View>
    {value.trim() ? <Text accessibilityLiveRegion="polite" style={s.hint}>
      {!ready ? "Comprobando los registros disponibles…" : `${people} ${people === 1 ? "persona" : "personas"} · ${records} ${records === 1 ? "registro coincidente" : "registros coincidentes"}${complete && !partialPresentation ? "" : " disponibles"}`}
    </Text> : null}
    {!complete ? <Text style={s.hint}>Cobertura del día parcial: se busca sólo en los registros disponibles. Una ausencia local no confirma que no existan otros registros.</Text> : null}
    {partialPresentation ? <Text style={s.hint}>Faltan algunos datos de presentación; la búsqueda en esos campos puede ser incompleta.</Text> : null}
    {ready && value.trim() && people === 0 ? <Text accessibilityLiveRegion="polite" style={s.hint}>Sin coincidencias{complete && !partialPresentation ? "" : " en los registros disponibles"}.</Text> : null}
  </View>;
}
const s = StyleSheet.create({
  label: { position: "absolute", width: 1, height: 1, overflow: "hidden" },
  block: { gap: 6, minWidth: 0 },
  control: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, backgroundColor: p.surfaceSubtle, borderRadius: 8, paddingLeft: 12, minWidth: 0 },
  input: { flex: 1, minWidth: 0, minHeight: 44, fontSize: 16, color: p.text, paddingVertical: 8 },
  clear: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  hint: { color: p.textSecondary, fontSize: 14, lineHeight: 20 },
});
