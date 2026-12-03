import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { buildAppViewHref } from "../lib/app-views";
import { desktopNavigation } from "../lib/desktop-navigation";
import { isAnalysisExperience, ANALYSIS_CARD_NOTICE } from "../lib/consultation-purpose";
import { appViewIdFromPathname } from "../lib/write-feedback";
import type { AppView } from "../lib/opco-api";
import { colors } from "../theme/paint";
import type { ThemeColors } from "../theme/tokens";

/** One assigned navigation projection for both the sidebar and the existing menu. */
export function AssignedExperienceNavigation({ views, pathname, knownOffline, onNavigate }: { views: AppView[]; pathname: string; knownOffline: boolean; onNavigate?(): void }) {
  const navigation = desktopNavigation(views, pathname, undefined);
  const activeId = appViewIdFromPathname(pathname);
  return <View testID="assigned-experience-navigation" style={styles.navigation}>
    <Link href="/" asChild><Pressable onPress={onNavigate} accessibilityRole="link" accessibilityState={{ selected: pathname === "/" }}
      {...(pathname === "/" ? { "aria-current": "page" as const } : {})}
      style={StyleSheet.flatten([styles.link, pathname === "/" && styles.active])}><Text style={styles.linkText}>Inicio</Text></Pressable></Link>
    {navigation.sections.map(section => <View key={section.id} style={styles.group}>
      <Text accessibilityRole="header" style={styles.caption}>{section.title}</Text>
      {section.cards.map(({ appView }) => {
        const disabled = knownOffline && isAnalysisExperience(appView);
        const selected = activeId === appView.id;
        const body = <><Text style={[styles.linkText, selected && styles.activeText]}>{appView.name}</Text>
          {disabled ? <Text style={styles.notice}>{ANALYSIS_CARD_NOTICE}</Text> : null}</>;
        const style = StyleSheet.flatten([styles.link, styles.groupLink, selected && styles.active]);
        return disabled ? <Pressable key={appView.id} disabled focusable={false} accessibilityRole="link" accessibilityLabel={`${appView.name}. ${ANALYSIS_CARD_NOTICE}`} accessibilityState={{ disabled: true }} style={style}>{body}</Pressable>
          : <Link key={appView.id} href={buildAppViewHref(appView.id)} asChild><Pressable onPress={onNavigate} accessibilityRole="link" accessibilityState={{ selected }}
            {...(selected ? { "aria-current": "page" as const } : {})} style={style}>{body}</Pressable></Link>;
      })}
    </View>)}
  </View>;
}

export function createAssignedNavigationStyles(p: ThemeColors = colors) {
  return StyleSheet.create({
    navigation: { gap: 16, minWidth: 0 }, group: { gap: 4, minWidth: 0, paddingTop: 8 },
    caption: { color: p.textSecondary, fontSize: 12, lineHeight: 18, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.8, marginHorizontal: 10, marginBottom: 4 },
    notice: { color: p.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 4 },
    link: { paddingHorizontal: 10, paddingVertical: 12, borderRadius: 6, minHeight: 44, minWidth: 0 },
    groupLink: { marginStart: 12 },
    active: { backgroundColor: p.selection }, activeText: { color: p.primary, fontWeight: "700" },
    linkText: { color: p.text, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  });
}
const styles = createAssignedNavigationStyles();
