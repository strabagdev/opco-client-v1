// @ts-expect-error Node types are intentionally absent from Expo config.
import { readFileSync } from "node:fs";
import React from "react";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { attendanceWorkspaceLayout } from "./attendance-workspace-layout";
import { formatDisplayDate } from "./attendance-workflow-logic";

function section() {
  const file = "src/renderers/workflows/attendance/attendance-day-section.tsx";
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const node = source.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "AttendanceDaySection")!;
  const state: unknown[] = []; let cursor = 0;
  const useState = (initial: unknown) => { const i = cursor++; if (!(i in state)) state[i] = initial; return [state[i], (next: any) => { state[i] = typeof next === "function" ? next(state[i]) : next; }]; };
  const dependencies = { React, useState, useId: () => "stable-section", View: "View", Pressable: "Pressable", Text: "Text", focusStyle: { outlineWidth: 2 }, s: { hidden: { display: "none" } } };
  const render = new Function(...Object.keys(dependencies), ts.transpileModule(node.getText(source).replace(/^export /, "") + ";return AttendanceDaySection;", { compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText)(...Object.values(dependencies));
  const child = <input defaultValue="unsaved" />;
  const props = { compact: true, count: 3 as number | null, complete: true, children: child };
  const draw = (patch = {}) => { Object.assign(props, patch); cursor = 0; const element = render(props); const children = React.Children.toArray(element.props.children) as React.ReactElement<any>[]; return { heading: children[0], body: children[1] }; };
  return { draw, child };
}

describe("continuous Attendance presentation", () => {
  it("folds mobile records without unmounting their descendants", () => {
    const h = section(), first = h.draw();
    expect(first.heading.props.accessibilityState.expanded).toBe(false);
    expect(first.heading.props["aria-expanded"]).toBe(false);
    expect(first.body.props.style).toContainEqual({ display: "none" });
    expect(first.body.props.children).toBe(h.child);
    first.heading.props.onPress(); const open = h.draw();
    expect(open.heading.props.accessibilityState.expanded).toBe(true);
    expect(open.heading.props["aria-expanded"]).toBe(true);
    expect(open.body.props.children).toBe(h.child);
    expect(open.body.props.style).not.toContainEqual({ display: "none" });
  });
  it("retains the chosen expansion through desktop, count updates and return to mobile", () => {
    const h = section(); h.draw().heading.props.onPress();
    const desktop = h.draw({ compact: false, count: 8 });
    expect(desktop.heading.props.accessibilityRole).toBe("header");
    expect(desktop.heading.props.disabled).toBe(true);
    expect(desktop.body.props.children).toBe(h.child);
    const mobile = h.draw({ compact: true });
    expect(mobile.heading.props.accessibilityState.expanded).toBe(true);
    expect(mobile.heading.props.accessibilityLabel).toBe("Registros del día · 8");
  });
  it("does not turn a collapsed mobile section into an expanded one after a wide layout", () => {
    const h = section(); h.draw({ compact: false });
    expect(h.draw({ compact: true }).heading.props.accessibilityState.expanded).toBe(false);
  });
  it("keeps desktop records visible when focus is inside them before switching to mobile", () => {
    const h = section(); h.draw({ compact: false }).body.props.onFocus();
    expect(h.draw({ compact: true }).heading.props.accessibilityState.expanded).toBe(true);
  });
  it("never labels a partial local count as complete or an unknown count as zero", () => {
    const h = section();
    expect(h.draw({ complete: false }).heading.props.accessibilityLabel).toBe("Registros del día · 3 disponibles");
    expect(h.draw({ count: null }).heading.props.accessibilityLabel).toBe("Registros del día");
    expect(h.draw({ count: 0, complete: true }).heading.props.accessibilityLabel).toBe("Registros del día · 0");
  });
  it("uses the current children, without retaining data from a previous scope", () => {
    const h = section(), next = <input defaultValue="other-scope" />;
    h.draw().heading.props.onPress();
    expect(h.draw({ children: next }).body.props.children).toBe(next);
  });
  it("keeps enough space for both columns after the existing sidebar folds or pins", () => {
    expect(attendanceWorkspaceLayout(390)).toEqual({ parallel: false, compactRecords: true });
    expect(attendanceWorkspaceLayout(900).parallel).toBe(false);
    expect(attendanceWorkspaceLayout(1024).parallel).toBe(true);
    expect(attendanceWorkspaceLayout(1200).parallel).toBe(false);
    expect(attendanceWorkspaceLayout(1440).parallel).toBe(true);
  });
  it("presents logical dates in Spanish without interpreting DATE as a UTC instant", () => {
    expect(formatDisplayDate("2026-01-01")).toMatch(/^1 ene.*2026$/);
    expect(formatDisplayDate("2026-11-30")).toMatch(/^30 nov.*2026$/);
  });
});
