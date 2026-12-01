// @ts-expect-error Node types are intentionally absent from Expo config.
import { readFileSync } from "node:fs";
import React, { type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ts from "typescript";
import { View, Pressable, Text } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { SubjectIdentity } from "../../../components/subject-identity";
import { subjectPresentationView } from "../../../lib/subject-presentation-display";
import { presentationFingerprint, projectSubject } from "../../../lib/subject-presentation";
import { actionSurface } from "../../../theme/operational-presentation";
import { colors as p } from "../../../theme/paint";
import { revisionCanonical } from "../../../lib/revision-receipts";
import { recordAttendanceLocalRead } from "./attendance-local-read-trace";
import { AttendanceRecordRow, type AttendanceRecordGroup } from "./attendance-record-list";
import { distinctAttendancePresentations, loadAttendanceRecordPresentation, type AttendanceRecordPresentation } from "./attendance-record-presentation";
vi.mock("react-native", async () => import("react-native-web"));
vi.mock("lucide-react-native", () => ({ ChevronDown: () => null, ChevronUp: () => null }));
type Props = Parameters<typeof AttendanceRecordGroup>[0];
type Element = React.ReactElement<Record<string, unknown>>;
const config = { version: 1 as const, titleFieldIds: ["given", "family"], secondaryFieldIds: ["job"] };
const fields = ["given", "family", "job"].map(id => ({ id, key: id, name: `Etiqueta ${id}`, type: "TEXT", multiple: false }));
const definition = { version: 1 as const, sourceEntityTypeId: "people", config, fields, fingerprint: presentationFingerprint("people", config, fields) };
const person = { id: "person", displayName: "fallback", presentation: projectSubject(definition, "person", { given: "Nombre", family: "Apellidos", job: "Puesto configurado" }) };
const row = (id: string): AttendanceRecordPresentation => ({ reference: id, referenceKind: "server", serverId: id,
  record: { recordId: id, person, statusLabel: "Opción", statusOptionId: "option", updatedAt: "2026-11-30T12:00Z", observation: "Texto registrado" },
  fields: [{ key: "status", label: "Estado configurado", fullWidth: false, values: [{ text: "Opción", status: "value" }] },
    { key: "context", label: "Contexto configurable", fullWidth: false, values: [{ text: "Catálogo local", status: "value" }] }],
  timestamps: [], capture: { compact: "09:00", detail: "2026-11-30T12:00:00.000Z" } });
function nodes(node: ReactNode): Element[] {
  const result: Element[] = [];
  React.Children.forEach(node, item => { if (React.isValidElement<Record<string, unknown>>(item)) { result.push(item); result.push(...nodes(item.props.children as ReactNode)); } });
  return result;
}
function harness(records: AttendanceRecordPresentation[], editable = true) {
  const file = process.env.ATTENDANCE_COMPACT_BASE_SOURCE ?? "src/renderers/workflows/attendance/attendance-record-list.tsx";
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const declarations = source.statements.filter(n => ts.isFunctionDeclaration(n) && ["AttendanceRecordGroup", "AttendanceEditAction"].includes(n.name?.text ?? "")).map(n => n.getText(source)).join("\n");
  const code = ts.transpileModule(declarations + "\nexport const drawGroup=AttendanceRecordGroup;", { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React } }).outputText;
  const state: unknown[] = [], effects: { deps: unknown[]; cleanup?: () => void }[] = []; let cursor = 0, effectCursor = 0;
  const useState = (initial: unknown) => { const i = cursor++; if (!(i in state)) state[i] = initial; return [state[i], (next: unknown) => { state[i] = typeof next === "function" ? (next as (v: unknown) => unknown)(state[i]) : next; }]; };
  const useRef = (initial: unknown) => { const i = cursor++; if (!(i in state)) state[i] = { current: initial }; return state[i]; };
  const useEffect = (work: () => (() => void) | void, deps: unknown[]) => { const i = effectCursor++, old = effects[i]; if (!old || deps.some((d, n) => d !== old.deps[n])) { old?.cleanup?.(); effects[i] = { deps, cleanup: work() || undefined }; } };
  const edits = vi.fn(), store = { getCachedRecord: vi.fn(async () => null), getAttendanceDailyRecords: vi.fn(async () => []) };
  const props: Props = { group: { subject: person, rows: records }, complete: true, fields: [], statuses: [], scope: { ownerKey: "owner", contractId: "contract", appViewId: "view", targetEntityTypeId: "events", date: "2026-11-30" }, store,
    rowProps: row => ({ row, onEdit: editable ? () => edits(row.record.recordId) : undefined }), subjectConfig: config, subjectDefinition: definition, isCurrent: () => true };
  const exports: Record<string, unknown> = {};
  const deps = { React, useState, useRef, useEffect, revisionCanonical, View, Pressable, Text, ChevronUp, ChevronDown, SubjectIdentity, subjectPresentationView, actionSurface, p,
    AttendanceRecordRow, recordAttendanceLocalRead, loadAttendanceRecordPresentation, distinctAttendancePresentations, s: new Proxy({}, { get: () => ({}) }) };
  new Function("exports", ...Object.keys(deps), code)(exports, ...Object.values(deps));
  const render = exports.drawGroup as (props: Props) => Element;
  const draw = (patch: Partial<Props> = {}) => { Object.assign(props, patch); cursor = effectCursor = 0; return render(props); };
  const disclosure = (element: Element) => nodes(element).find(e => typeof e.props["aria-expanded"] === "boolean" || (e.props.accessibilityState as { expanded?: boolean })?.expanded !== undefined)!;
  return { draw, edits, store, props, disclosure };
}
describe("compact day groups, configured identity and existing exact-record actions", () => {
  it("places the real count beside the configured name and exposes one direct edit without expanding or loading", () => {
    const h = harness([row("exact-id")]), element = h.draw(), html = renderToStaticMarkup(element);
    expect(html).toContain("Nombre Apellidos · 1"); expect(html).toContain("Puesto configurado"); expect(html).not.toContain("Ver detalle");
    const edit = nodes(element).find(e => e.props.reference === "exact-id")!; expect(edit).toBeDefined();
    const button = (edit.type as (props: Record<string, unknown>) => Element)(edit.props); const stopPropagation = vi.fn();
    (button.props.onPress as (e: { stopPropagation(): void }) => void)({ stopPropagation });
    expect(stopPropagation).toHaveBeenCalledOnce(); expect(h.edits).toHaveBeenCalledExactlyOnceWith("exact-id");
    expect((h.disclosure(h.draw()).props.accessibilityState as { expanded: boolean }).expanded).toBe(false);
    expect(h.store.getCachedRecord).not.toHaveBeenCalled(); expect(h.store.getAttendanceDailyRecords).not.toHaveBeenCalled();
  });
  it("expands multiple distinct rows with their own exact edit IDs and keeps the expansion through equivalent updates", () => {
    const h = harness([row("one"), row("two")]), closed = h.draw();
    expect(renderToStaticMarkup(closed)).toContain("Nombre Apellidos · 2"); expect(nodes(closed).filter(e => e.props.reference)).toHaveLength(0);
    (h.disclosure(closed).props.onPress as () => void)();
    const opened = h.draw(); const rows = nodes(opened).filter(e => e.type === AttendanceRecordRow);
    expect(rows.map(e => (e.props.row as AttendanceRecordPresentation).record.recordId)).toEqual(["one", "two"]);
    (rows[1].props.onEdit as () => void)(); expect(h.edits).toHaveBeenCalledExactlyOnceWith("two");
    expect((h.disclosure(h.draw({ group: { subject: { ...person }, rows: [row("one"), row("two")] } })).props.accessibilityState as { expanded: boolean }).expanded).toBe(true);
  });
  it.each(["Guardado local · pendiente", "Error de sincronización", "Conflicto pendiente"])("retains a read-only disclosure and configured data with %s", syncLabel => {
    const record = { ...row("read-only"), syncLabel }, h = harness([record], false), first = h.draw();
    expect(nodes(first).some(e => e.props.reference === "read-only")).toBe(false); expect(renderToStaticMarkup(first)).toContain(syncLabel);
    (h.disclosure(first).props.onPress as () => void)(); const html = renderToStaticMarkup(h.draw());
    for (const text of ["Contexto configurable", "Catálogo local", "Texto registrado", "09:00", "Detalle técnico"]) expect(html).toContain(text);
    expect(html).not.toContain(">Editar<"); expect(h.edits).not.toHaveBeenCalled();
  });
  it("does not claim a partial singleton is the only record or load it just by mounting", () => {
    const h = harness([row("partial")]); const load = vi.fn(); const element = h.draw({ complete: false, onLoad: load });
    expect(renderToStaticMarkup(element)).toContain("Nombre Apellidos · 1 disponibles");
    expect(nodes(element).some(e => e.props.reference === "partial")).toBe(false); expect(load).not.toHaveBeenCalled();
  });
  it("keeps the unavailable identity and count when presentation metadata is incompatible", () => {
    const h = harness([row("one")]); const html = renderToStaticMarkup(h.draw({ subjectDefinition: { ...definition, fingerprint: "incompatible" } }));
    expect(html).toContain("fallback · 1"); expect(html).not.toContain("Nombre Apellidos"); expect(html).not.toContain("Puesto configurado");
  });
  it("adds no suffix or changed projection semantics for other identity consumers", () => {
    const normal = renderToStaticMarkup(<SubjectIdentity subject={person} config={config} definition={definition} />);
    expect(normal).toContain("Nombre Apellidos"); expect(normal).toContain("Puesto configurado"); expect(normal).not.toContain("· 1");
  });
  it("keeps an empty day empty rather than fabricating a person or record count", () => {
    expect(distinctAttendancePresentations([])).toEqual([]);
    const source = readFileSync("src/renderers/workflows/attendance/attendance-record-list.tsx", "utf8");
    expect(source).toContain("if (records.length === 0 && !daySearch) return null;");
  });
});
