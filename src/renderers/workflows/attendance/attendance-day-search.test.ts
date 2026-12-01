import { describe, expect, it } from "vitest";
import { comparisonFingerprint, type WorkflowSearchComparison } from "../../../lib/search-comparison";
import { presentationFingerprint, projectSubject, type SubjectPresentationDefinition } from "../../../lib/subject-presentation";
import { filterAttendanceDayGroups } from "./attendance-day-search";
import { groupAttendancePresentations, type AttendanceRecordPresentation } from "./attendance-record-presentation";
const config = { version: 1 as const, titleFieldIds: ["given", "family"], secondaryFieldIds: ["job"] };
const fields = [
  { id: "given", key: "first", name: "Nombre", type: "TEXT", multiple: false },
  { id: "family", key: "last", name: "Apellidos", type: "TEXT", multiple: false },
  { id: "job", key: "position", name: "Presentación secundaria", type: "TEXT", multiple: false },
];
const definition: SubjectPresentationDefinition = { version: 1, sourceEntityTypeId: "source", config, fields, fingerprint: presentationFingerprint("source", config, fields) };
const comparisonFields = [{ id: "identity", key: "reference", type: "TEXT", primary: true, policy: { version: 1 as const, ignoreCase: true, ignoreCharacters: ["-", "."], ignoreWhitespace: false, match: "contains" as const } }];
const comparison: WorkflowSearchComparison = { version: 1, sourceEntityTypeId: "source", fields: comparisonFields, fingerprint: comparisonFingerprint("source", comparisonFields), applied: { mode: "definition" } };
const metadata = { subjectConfig: config, subjectDefinition: definition, comparison, sourceEntityTypeId: "source" };
function row(id: string, subjectId = "subject", given = "José", family = "Muñoz", identifier = "00.123.450-K"): AttendanceRecordPresentation {
  return { record: { recordId: id, person: { id: subjectId, displayName: identifier,
    presentation: projectSubject(definition, subjectId, { first: given, last: family, position: subjectId === "other" ? "Administrativo" : "Técnico" }) },
    updatedAt: "2026-12-01T12:00:00Z", statusLabel: "A", statusOptionId: "state", observation: "Not searchable" },
    reference: id, referenceKind: "server", fields: [], timestamps: [] };
}
const ids = (groups: ReturnType<typeof groupAttendancePresentations>) => groups.flatMap(group => group.rows.map(row => row.record.recordId));
describe("whole-day configured presentation filter", () => {
  it.each(["00123450k", "jose", "MUÑOZ", "jose munoz", "tecnico"])("matches %s while retaining every distinct record of the person", query => {
    const groups = groupAttendancePresentations([row("one"), row("two"), row("three", "other", "Other", "Person", "OTHER")]);
    expect(ids(filterAttendanceDayGroups(groups, query, metadata))).toEqual(["one", "two"]);
    expect(groups).toHaveLength(2); expect(ids(groups)).toHaveLength(3);
  });
  it("searches beyond the first 100 records and counts records separately from people", () => {
    const groups = groupAttendancePresentations(Array.from({ length: 137 }, (_, i) => row("event-" + i, "person-" + Math.floor(i / 2), "Persona " + Math.floor(i / 2), "Apellido", "ID-" + Math.floor(i / 2))));
    const matches = filterAttendanceDayGroups(groups, "Persona 66", metadata);
    expect(matches).toHaveLength(1); expect(ids(matches)).toEqual(["event-132", "event-133"]);
    expect(ids(groups)).toHaveLength(137);
  });
  it("clearing returns the same groups and never collapses independent records or changes ordering", () => {
    const groups = groupAttendancePresentations([row("newer"), row("older"), row("separate", "other")]);
    expect(filterAttendanceDayGroups(groups, " ", metadata)).toBe(groups);
    expect(filterAttendanceDayGroups(groups, "no match", metadata)).toEqual([]);
    expect(ids(filterAttendanceDayGroups(groups, "", metadata))).toEqual(["newer", "older", "separate"]);
    expect(filterAttendanceDayGroups([], "José", metadata)).toEqual([]);
  });
  it("never searches observations, raw record IDs, missing-data messages or incompatible presentation", () => {
    const record = row("technical-reference");
    for (const query of ["Not searchable", "technical-reference", "Dato no preparado"]) expect(filterAttendanceDayGroups(groupAttendancePresentations([record]), query, metadata)).toEqual([]);
    const incompatible = { ...record, record: { ...record.record, person: { ...record.record.person,
      presentation: { ...record.record.person.presentation!, fingerprint: "another-revision" } } } };
    expect(filterAttendanceDayGroups(groupAttendancePresentations([incompatible]), "Jose", metadata)).toEqual([]);
    expect(ids(filterAttendanceDayGroups(groupAttendancePresentations([incompatible]), "00123450k", metadata))).toEqual(["technical-reference"]);
    expect(filterAttendanceDayGroups(groupAttendancePresentations([record]), "Jose", { ...metadata, sourceEntityTypeId: "other-source" })).toEqual([]);
  });
  it("does not reuse another scope's identifier policy or invent punctuation normalization", () => {
    const groups = groupAttendancePresentations([row("one")]);
    expect(filterAttendanceDayGroups(groups, "00123450k", { ...metadata, comparison: undefined })).toEqual([]);
    expect(filterAttendanceDayGroups(groups, "00123450k", { ...metadata, sourceEntityTypeId: "different" })).toEqual([]);
    expect(filterAttendanceDayGroups(groups, "00123450k", { ...metadata, comparison: { ...comparison, fingerprint: "invalid" } })).toEqual([]);
    expect(filterAttendanceDayGroups(groups, ".-", metadata)).toEqual([]);
  });
  it("does not index inaccessible cells or cells belonging to another person", () => {
    const record = row("one");
    record.record.person.presentation!.cells.forEach(cell => { cell.status = "inaccessible"; });
    expect(filterAttendanceDayGroups(groupAttendancePresentations([record]), "José", metadata)).toEqual([]);
    record.record.person.presentation!.subjectId = "different";
    expect(filterAttendanceDayGroups(groupAttendancePresentations([record]), "Muñoz", metadata)).toEqual([]);
  });
  it("incorporates newly loaded rows without mutating a retained group's identity", () => {
    const first = row("one"); const original = groupAttendancePresentations([first]);
    const next = groupAttendancePresentations([first, row("two")]);
    expect(filterAttendanceDayGroups(next, "José", metadata)[0].rows).toHaveLength(2);
    expect(ids(original)).toEqual(["one"]);
  });
});
