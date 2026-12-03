import { ExperienceHeading } from "../../components/shell-experience-heading";
import { colors } from "@/theme/paint";
import { StyleSheet, Text, View } from "react-native";

import { AppIcon } from "@/components/app-icon";
import { getAppViewTypeLabel } from "@/lib/app-views";
import { AppViewRendererProps } from "@/renderers/types";
import { useExperienceOpeningTelemetry } from "@/renderers/experience-opening";
import { useExperienceActivityReporter } from "../use-experience-activity";
import { useSession } from "../../state/session";
import { isAnalysisExperience, ANALYSIS_OFFLINE_NOTICE } from "../../lib/consultation-purpose";
import { AnalysisOfflineContent } from "../../components/analysis-offline-content";

export function UnsupportedRenderer({ appView }: AppViewRendererProps) {
  const { connectivityStatus, status } = useSession();
  const offline = isAnalysisExperience(appView) && (connectivityStatus === "offline" || status === "offline");
  useExperienceActivityReporter(appView, { activeCount: 0, errorCode: null, result: null,
    notice: offline ? ANALYSIS_OFFLINE_NOTICE : null });
  useExperienceOpeningTelemetry(appView, {
    errorCode: "UNSUPPORTED_APP_VIEW",
    firstUseful: false,
    ready: true,
    result: "error",
    source: "none",
  });
  if (offline) return <AnalysisOfflineContent name={appView.name} />;
  return (
    <View style={styles.content}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <AppIcon icon={appView.icon} size={26} />
        </View>
        <View style={styles.headerText}>
          <ExperienceHeading><Text style={styles.title}>{appView.name}</Text></ExperienceHeading>
          <Text style={styles.meta}>{getAppViewTypeLabel(appView.type)}</Text>
        </View>
      </View>
      <Text style={styles.message}>Esta experiencia todavia no esta disponible en esta version de Opco Client.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 16,
    padding: 20,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
  },
  headerText: {
    flex: 1,
  },
  icon: {
    alignItems: "center",
    backgroundColor: colors.selection,
    borderRadius: 8,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  message: {
    color: colors.textSecondary,
    fontSize: 16,
    lineHeight: 22,
  },
  meta: {
    color: colors.textSecondary,
    marginTop: 3,
  },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "800",
  },
});
