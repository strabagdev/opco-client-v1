import { Text, View } from "react-native";
import { ANALYSIS_OFFLINE_NOTICE } from "../lib/consultation-purpose";
import { colors } from "../theme/paint";
import { ExperienceHeading } from "./shell-experience-heading";

/** The blocked action explains itself in place; no transient header banner.
 * Renderers stay mounted so filters survive, but no controls/results are open. */
export function AnalysisOfflineContent({ name }: { name: string }) {
  return <View testID="analysis-access-blocked" style={{ padding: 20, gap: 12 }}>
    <ExperienceHeading><Text>{name}</Text></ExperienceHeading>
    <Text accessibilityLiveRegion="polite" style={{ color: colors.text }}>{ANALYSIS_OFFLINE_NOTICE}</Text>
  </View>;
}
