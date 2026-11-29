import { Link } from "expo-router";
import type { ReactElement } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";

/** No Link/href survives on a disabled card: pointer and keyboard activation
 * cannot bypass a visual-only disabled style. Operational links are unchanged. */
export function ExperienceCardLink({ href, disabled, style, children }: {
  href: string; disabled: boolean; style: StyleProp<ViewStyle>; children: ReactElement | ReactElement[];
}) {
  if (disabled) return <Pressable disabled accessibilityRole="link" accessibilityState={{ disabled: true }}
    focusable={false} style={[style, { opacity: 0.65 }]}>{children}</Pressable>;
  return <Link href={href as never} asChild><Pressable style={style}>{children}</Pressable></Link>;
}
