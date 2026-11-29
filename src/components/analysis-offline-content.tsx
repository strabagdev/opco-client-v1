import { Text, View } from "react-native";

/** The single existing experience communication sector supplies the notice.
 * Renderers stay mounted so filters survive, but no controls/results are open. */
export function AnalysisOfflineContent({ name }: { name: string }) {
  return <View testID="analysis-access-blocked" style={{ padding: 20 }}><Text>{name}</Text></View>;
}
