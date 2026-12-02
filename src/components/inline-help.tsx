import { useId, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, focusStyle } from "../theme/paint";

/** Local presentation only. Focus, touch and activation reveal the same explanation. */
export function InlineHelp({ label, detail, testID }: { label: string; detail: string; testID?: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  return <View testID={testID} style={s.container}>
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      {...(Platform.OS === "web" ? { "aria-expanded": open, "aria-controls": id, "aria-describedby": open ? id : undefined,
        onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); } } } : {})}
      onFocus={() => { setFocused(true); setOpen(true); }}
      onBlur={() => { setFocused(false); setOpen(false); }}
      onPress={() => setOpen(true)} style={[s.trigger, focused && focusStyle]}>
      <Text style={s.label}>{label} ⓘ</Text>
    </Pressable>
    {open ? <Text nativeID={id} style={s.detail}>{detail}</Text> : null}
  </View>;
}

const s = StyleSheet.create({
  container: { minWidth: 0, maxWidth: "100%", flexShrink: 1, alignSelf: "flex-end" },
  trigger: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4, borderRadius: 4 },
  label: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  detail: { color: colors.textSecondary, fontSize: 14, lineHeight: 20, maxWidth: 360, paddingBottom: 8 },
});
