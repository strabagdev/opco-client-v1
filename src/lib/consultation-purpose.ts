import type { AppView, OpcoApi } from "./opco-api";
import { getHomeExperienceSection } from "./experience-category";

/** Current decision by Client's visual category; retain earlier online restrictions.
 * No inference from experience names, roles or KPIs, and no persisted category. */
export type ConsultationPurpose = "OPERATIONAL" | "ANALYSIS";
export function isAnalysisExperience(view: Pick<AppView, "type" | "config"> | undefined) {
  return Boolean(view && (getHomeExperienceSection(view.type).id === "analytics" || (view.type === "REPORT"
    ? ["TABLE", "MATRIX"].includes((view.config as { presentationMode?: string }).presentationMode ?? "")
    : view.type === "PANEL" && (view.config as { purpose?: ConsultationPurpose }).purpose === "ANALYSIS")));
}
export const ANALYSIS_CARD_NOTICE = "Requiere conexión a internet";
export const ANALYSIS_OFFLINE_NOTICE = "Disponible sólo con conexión a internet";
export const ANALYSIS_UPDATE_NOTICE = "No fue posible actualizar el análisis. Comprueba la conexión con Opco y vuelve a intentarlo.";
export class AnalysisUnavailableError extends Error {
  readonly code: "ANALYSIS_ONLINE_REQUIRED" | "ANALYSIS_UPDATE_FAILED";
  constructor(offline: boolean) {
    super(offline ? ANALYSIS_OFFLINE_NOTICE : ANALYSIS_UPDATE_NOTICE);
    this.name = "AnalysisUnavailableError";
    this.code = offline ? "ANALYSIS_ONLINE_REQUIRED" : "ANALYSIS_UPDATE_FAILED";
  }
}

/** One existing readiness request per analytical query, never a poll or cached
 * availability proof. A valid data/negotiation response is still required. */
export async function verifyAnalysisCore(api: Partial<Pick<OpcoApi, "getReady">>, assertActive: () => void) {
  assertActive();
  if (!api.getReady) throw new AnalysisUnavailableError(false);
  await api.getReady();
  assertActive();
}
