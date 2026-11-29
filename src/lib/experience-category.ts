import type { AppViewType } from "./opco-api";

export type HomeExperienceSectionId = "records" | "workflows" | "analytics";
export type HomeExperienceSection = { id: HomeExperienceSectionId; title: string };

export const HOME_EXPERIENCE_SECTIONS: HomeExperienceSection[] = [
  { id: "records", title: "Registros" },
  { id: "workflows", title: "Flujos" },
  { id: "analytics", title: "Análisis" },
];

/** Current visual category decision. Shared by navigation and offline policy;
 * not persisted configuration, purpose, permissions or a new AppView type. */
export function getHomeExperienceSection(type: AppViewType | string): HomeExperienceSection {
  if (type === "RECORDS") return HOME_EXPERIENCE_SECTIONS[0];
  if (type === "WORKFLOW") return HOME_EXPERIENCE_SECTIONS[1];
  return HOME_EXPERIENCE_SECTIONS[2];
}
