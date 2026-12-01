// @ts-expect-error Node types are intentionally absent from Expo config.
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { View, Text } from "react-native";
import { expect, it, vi } from "vitest";
import ts from "typescript";
import { FormActions, FormAction } from "../../components/form-actions";
vi.mock("react-native", async () => import("react-native-web"));
function fixture() {
  const file = process.env.PANEL_RECOVERY_RENDERER_SOURCE ?? "src/renderers/panels/PanelRenderer.tsx";
  const ast = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let expression: string | undefined;
  function visit(node: ts.Node) {
    if (ts.isJsxExpression(node) && node.expression && ts.isConditionalExpression(node.expression) && node.expression.getText(ast).includes('testID="panel-read-error"')) expression = node.expression.getText(ast);
    ts.forEachChild(node, visit);
  }
  visit(ast); if (!expression) throw Error("Read error state not rendered outside result grid");
  const code = ts.transpileModule(`export const draw = () => (${expression});`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React } }).outputText;
  let retries = 0;
  function draw({ analysis = true, resultsVisible = false, errors = ["Los datos cambiaron", "Los datos cambiaron"], loading = false } = {}) {
    const exports: { draw?: () => React.ReactElement<{ children?: React.ReactNode }> | null } = {};
    const env = { React, View, Text, FormActions, FormAction, styles: {}, analysis, resultsVisible, reportedFailures: errors.map(error => ({ error })), reportedDatasetStates: [{ isLoading: loading }], setRetryVersion: (next: (v: number) => number) => { retries = next(retries); } };
    new Function("exports", ...Object.keys(env), code)(exports, ...Object.values(env)); return exports.draw!();
  }
  return { draw, retries: () => retries };
}
it("shows one readable error when the analytical grid is withheld and uses the existing retry", () => {
  const f = fixture(), ui = f.draw()!;
  const html = renderToStaticMarkup(ui); expect(html.match(/Los datos cambiaron/g)).toHaveLength(1); expect(html).toContain('role="alert"'); expect(html).toContain("Reintentar");
  const children = React.Children.toArray(ui.props.children) as React.ReactElement<{ children: React.ReactElement<{ onPress(): void; disabled: boolean }> }>[];
  const action = children.at(-1)!.props.children; expect(action.props.disabled).toBe(false); action.props.onPress(); expect(f.retries()).toBe(1);
});
it("does not enable overlapping manual recovery while the current read is active", () => {
  const f = fixture(), html = renderToStaticMarkup(f.draw({ loading: true })); expect(html).toContain("Los datos cambiaron"); expect(html).toContain("disabled"); expect(f.retries()).toBe(0);
});
it("does not retain the error block after valid recovery or expose it outside its current failures", () => {
  const f = fixture(); expect(f.draw({ resultsVisible: true })).toBeNull(); expect(f.draw({ errors: [] })).toBeNull(); expect(f.draw({ analysis: false })).toBeNull();
});
