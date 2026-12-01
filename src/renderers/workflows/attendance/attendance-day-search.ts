import { formatRecordValue } from "../../../lib/entity-record-display";
import type { EntityField, EntityRecordValue } from "../../../lib/opco-api";
import { normalizeSearchComparison, simpleSearchFold, verifyWorkflowSearchComparison, type WorkflowSearchComparison } from "../../../lib/search-comparison";
import { parseSubjectPresentation, validSubjectProjection, verifyPresentationDefinition, type PresentedSubject, type SubjectPresentationDefinition } from "../../../lib/subject-presentation";
import type { groupAttendancePresentations } from "./attendance-record-presentation";

type Group = ReturnType<typeof groupAttendancePresentations>[number];
export type AttendanceDaySearchMetadata = {
  subjectConfig?: unknown;
  subjectDefinition?: SubjectPresentationDefinition;
  comparison?: WorkflowSearchComparison;
  sourceEntityTypeId?: string;
};
const fold = (text: string) => simpleSearchFold(text.normalize("NFD").replace(/\p{M}/gu, ""));

/** Index only the readable, compatible configured presentation, never placeholders or technical IDs. */
function presentationText(subject: PresentedSubject, metadata: AttendanceDaySearchMetadata) {
  if (metadata.subjectConfig === undefined) return [];
  try {
    const definition = verifyPresentationDefinition(metadata.subjectDefinition, metadata.sourceEntityTypeId, parseSubjectPresentation(metadata.subjectConfig)!);
    if (!validSubjectProjection(subject.presentation, definition, subject.id)) return [];
    return definition.fields.flatMap((field, index) => {
      const cell = subject.presentation!.cells[index];
      if (cell.status !== "value") return [];
      const values = Array.isArray(cell.value) ? cell.value : [cell.value];
      if (field.type === "RELATION") return field.relationReadable ? values.flatMap(value =>
        value && typeof value === "object" && "entityTypeId" in value && value.entityTypeId === field.targetEntityTypeId &&
        "displayName" in value && typeof value.displayName === "string" ? [value.displayName] : []) : [];
      if (field.type === "SELECT" || field.type === "MULTISELECT") return values.flatMap(value => {
        const option = field.options?.find(option => option.value === value);
        return option ? [option.label] : [];
      });
      return values.filter((value): value is string | number | boolean => ["string", "number", "boolean"].includes(typeof value))
        .map(value => formatRecordValue(value as EntityRecordValue, field as EntityField));
    });
  } catch { return []; }
}

/** Pure read filter. Its input is the existing whole-day list, with aliases already deduplicated. */
export function filterAttendanceDayGroups(groups: Group[], query: string, metadata: AttendanceDaySearchMetadata) {
  const needle = fold(query.trim());
  if (!needle) return groups;
  let identifierPolicies: NonNullable<WorkflowSearchComparison["fields"][number]["policy"]>[] = [];
  try {
    identifierPolicies = verifyWorkflowSearchComparison(metadata.comparison, metadata.sourceEntityTypeId).fields
      .filter(field => field.primary && field.policy).map(field => field.policy!);
  } catch { /* The available identification still supports plain text; never invent a policy. */ }
  return groups.filter(group => group.rows.some(({ record: { person } }) => {
    const text = presentationText(person, metadata);
    if ([person.displayName, ...text, text.join(" ")].some(value => fold(value).includes(needle))) return true;
    return identifierPolicies.some(policy => {
      try {
        const normalized = fold(normalizeSearchComparison(query.trim(), policy));
        return normalized.length > 0 && fold(normalizeSearchComparison(person.displayName, policy)).includes(normalized);
      } catch { return false; }
    });
  }));
}
