import { ExperienceHeading } from "../../../components/shell-experience-heading";
import { colors } from "@/theme/paint";
import { StyleSheet, Text, View } from "react-native";

import { AppIcon } from "@/components/app-icon";
import { WorkflowAppView } from "@/lib/opco-api";
import { AppViewRendererProps } from "@/renderers/types";
import { useExperienceOpeningTelemetry } from "@/renderers/experience-opening";

export function UnsupportedWorkflow({ appView }: AppViewRendererProps<WorkflowAppView>) {
  useExperienceOpeningTelemetry(appView, {
    errorCode: "UNSUPPORTED_WORKFLOW",
    firstUseful: false,
    ready: true,
    result: "error",
    source: "none",
  });
  const workflowKey = typeof appView.config.workflowKey === "string" ? appView.config.workflowKey : null;

  return (
    <View style={styles.content}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <AppIcon icon={appView.icon} size={26} />
        </View>
        <View style={styles.headerText}>
          <ExperienceHeading><Text style={styles.title}>{appView.name}</Text></ExperienceHeading>
          <Text style={styles.meta}>{workflowKey ? `Flujo ${workflowKey}` : "Flujo"}</Text>
        </View>
      </View>
      <Text style={styles.message}>Este flujo todavia no esta disponible en esta version de Opco Client.</Text>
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
