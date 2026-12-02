import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PanelReadFeedback, panelReadFeedbackItem } from "./PanelReadFeedback";
import { ReadLoadingState } from "../../components/read-loading-indicator";
import type { PanelResponse } from "../../lib/opco-api";
vi.mock("react-native", async () => import("react-native-web"));

const panel = { datasets: [{ id: "rows", rows: [], pagination: { total: 0, hasMore: false } }] } as unknown as PanelResponse;
type ReadState = NonNullable<Parameters<typeof panelReadFeedbackItem>[2]>;
const state: ReadState = { isLoading: false, error: null, errorCode: null, panel };
const item = (value: ReadState | undefined = undefined) => panelReadFeedbackItem("rows", "Resultados configurados", value);
const draw = (...items: ReturnType<typeof item>[]) => renderToStaticMarkup(<PanelReadFeedback items={items} />);

describe("PANEL body read feedback", () => {
  it("shows a circular initial read in the body, with polite text and reduced motion CSS", () => {
    const html = draw(item());
    expect(html).toContain("Cargando…"); expect(html).toContain('data-testid="panel-read-spinner"');
    expect(html).toContain('aria-live="polite"'); expect(html).toContain("prefers-reduced-motion:reduce");
    expect(html).toContain("animation:none!important"); expect(html).not.toContain("No hay registros");
  });
  it("retains the compatible query while showing refresh, without certifying an empty result", () => {
    const html = draw(item({ ...state, isLoading: true })); expect(html).toContain("Actualizando…"); expect(html).not.toContain("No hay registros");
  });
  it("only declares empty after a successful complete zero result, never for a partial page", () => {
    expect(draw(item(state))).toContain("No hay registros para esta consulta.");
    for (const pagination of [{ total: 20, hasMore: true }, { total: 20, hasMore: false }, { total: 0, hasMore: true }]) {
      expect(draw(item({ ...state, panel: { ...panel, datasets: [{ ...panel.datasets[0], pagination: { ...panel.datasets[0].pagination, ...pagination } }] } }))).not.toContain("No hay registros");
    }
    expect(draw(item({ ...state, panel: null }))).toContain("Información no disponible");
  });
  it("keeps failed and loading datasets independent of another dataset's success", () => {
    const failure = item({ ...state, panel: null, error: "Error conservado", errorCode: "PANEL_READ_FAILED" });
    const loading = { ...item(), id: "held", title: "Lectura retenida" };
    const html = draw(item(state), failure, loading);
    expect(html).toContain("Error conservado"); expect(html).toContain("Cargando…"); expect(html).toContain("Lectura retenida");
    expect(draw({ ...failure, recovering: true })).toContain("Actualizando…");
    expect(draw(item({ ...state, error: "Selecciona fecha" }))).not.toContain("No hay registros");
  });
  it("leaves other renderers' static loading presentation unchanged", () => {
    const html = renderToStaticMarkup(<ReadLoadingState mode="initial" />);
    expect(html).toContain("Esperando datos…"); expect(html).not.toContain('data-testid="panel-read-spinner"');
    expect(renderToStaticMarkup(<ReadLoadingState mode="refresh" />)).toContain("Actualizando este módulo…");
  });
});

it("does not enumerate successful modules or repeat empty results already shown by the grid", () => {
 const ready = { id:"first",title:"Título configurado que debe quedarse en el módulo",kind:"ready" as const };
 expect(renderToStaticMarkup(<PanelReadFeedback items={[ready]} resultsVisible />)).toBe("");
 expect(renderToStaticMarkup(<PanelReadFeedback items={[item(state)]} resultsVisible />)).toBe("");
 const html=renderToStaticMarkup(<PanelReadFeedback items={[ready,{id:"second",title:"Otra consulta",kind:"initial"}]} resultsVisible={false}/>);
 expect(html).not.toContain(ready.title);expect(html).toContain("Otra consulta");expect(html).toContain("Cargando…");
});
