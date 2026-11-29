import { buildAppViewHref, getAppViewCardMetadata } from "./app-views";
import { getOfflineAvailabilityText } from "./app-view-offline-readiness";
import { OfflineAvailability } from "./app-view-definitions-cache";
import { AppView } from "./opco-api";
import { HOME_EXPERIENCE_SECTIONS, getHomeExperienceSection, type HomeExperienceSection } from "./experience-category";
import { isAnalysisExperience, ANALYSIS_CARD_NOTICE } from "./consultation-purpose";
export { getHomeExperienceSection, type HomeExperienceSection, type HomeExperienceSectionId } from "./experience-category";

export type HomeExperienceCard = ReturnType<typeof buildHomeExperienceCard>;

export type HomeExperienceSectionGroup = HomeExperienceSection & {
  cards: HomeExperienceCard[];
};

export function getHomeExperienceCards(
  views: AppView[],
  offlineAvailabilityByViewId: Record<string, OfflineAvailability>,
  knownOffline = false,
) {
  return views.map((appView) => buildHomeExperienceCard(appView, offlineAvailabilityByViewId, knownOffline));
}

export function getHomeExperienceSections(cards: HomeExperienceCard[]): HomeExperienceSectionGroup[] {
  const cardsBySection = new Map<HomeExperienceSection["id"], HomeExperienceCard[]>(
    HOME_EXPERIENCE_SECTIONS.map((section) => [section.id, []]),
  );

  for (const card of cards) {
    const section = getHomeExperienceSection(card.appView.type);
    cardsBySection.get(section.id)?.push(card);
  }

  return HOME_EXPERIENCE_SECTIONS
    .map((section) => ({
      ...section,
      cards: cardsBySection.get(section.id) ?? [],
    }))
    .filter((section) => section.cards.length > 0);
}

function buildHomeExperienceCard(
  appView: AppView,
  offlineAvailabilityByViewId: Record<string, OfflineAvailability>,
  knownOffline: boolean,
) {
  return {
    appView,
    disabled: knownOffline && isAnalysisExperience(appView),
    availabilityLabel: isAnalysisExperience(appView) ? ANALYSIS_CARD_NOTICE : getHomeExperienceAvailabilityLabel(
      offlineAvailabilityByViewId[appView.id] ?? "definition-missing",
    ),
    href: buildAppViewHref(appView.id),
    metadata: getAppViewCardMetadata(appView),
  };
}

export function getHomeExperienceAvailabilityLabel(availability: OfflineAvailability) {
  if (availability === "ready") {
    return null;
  }

  return getOfflineAvailabilityText(availability);
}
