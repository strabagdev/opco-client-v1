import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PanelPeriodInput } from "../panels/PanelPeriodInput";
import { PanelReportActions } from "../panels/PanelReportActions";
import type { EntityField, PanelFilterConfig } from "../../lib/opco-api";
vi.mock("react-native", async () => import("react-native-web"));
vi.mock("./temporal-input", async () => import("./temporal-input.web"));
vi.mock("expo-router", () => ({ useIsFocused: () => true }));

const field = { id:"date", key:"date",name:"Fecha",type:"DATE",required:true } as EntityField;
const filter: PanelFilterConfig = { id:"date",label:"Fecha",valueType:"DATE",required:true,temporal:{modes:["DAY","PERIOD"],initialMode:"DAY"} };

it.each(["2026-12-02",'{"from":"2026-11-16","to":"2026-12-02"}'])("keeps the required native DATE controls while shortening their visual labels: %s", value => {
  const change=vi.fn();const html=renderToStaticMarkup(<PanelPeriodInput field={field} filter={filter} value={value} onChange={change}/>);
  expect(html).toContain('aria-label="Consulta"');expect(html).not.toContain("Modo de consulta");expect(html).not.toContain("(obligatorio)");expect(html).toContain('required=""');expect(html).toContain('value="2026-12-02"');expect(change).not.toHaveBeenCalled();
  if(value.startsWith("{")){expect(html).toContain("Desde (incluido)");expect(html).toContain("Hasta (incluido)");expect(html.match(/type="date"/g)).toHaveLength(2);}else expect(html).toContain('aria-label="Fecha"');
});

it("makes download limits available before generating, without a permanent paragraph or a request on render", () => {
  const api={getPanelReport:vi.fn()},activity=vi.fn(),visible=vi.fn();
  const html=renderToStaticMarkup(<PanelReportActions appView={{id:"v",type:"PANEL",name:"Vista",config:{}} as never} api={api as never} token="synthetic" contractId="c" scope="scope" offline={false} blocked={false} filters={{date:"2026-12-02"}} searchByDataset={{}} revision={"a".repeat(64)} limits={{maxRows:2000,maxSourceRows:10000,maxPdfPages:80,maxBytes:16777216,maxColumns:20}} onActivity={activity} onVisible={visible}/>);
  expect(html).toContain('aria-label="Descargar"');expect(html).toContain('aria-label="Límites de descarga"');expect(html).not.toContain("2000 filas");expect(html).not.toContain("Informe online:");expect(api.getPanelReport).not.toHaveBeenCalled();expect(activity).not.toHaveBeenCalled();expect(visible).not.toHaveBeenCalled();
});
