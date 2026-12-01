import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AttendanceDaySearchControl } from "./attendance-day-search-control";
vi.mock("react-native", async () => import("react-native-web"));
vi.mock("lucide-react-native", () => ({ Search: () => null, X: () => null }));
const draw = (patch: Partial<React.ComponentProps<typeof AttendanceDaySearchControl>> = {}) => renderToStaticMarkup(
  <AttendanceDaySearchControl value="term" onChange={vi.fn()} people={1} records={3} complete ready {...patch} />);
describe("compact day search accessibility and honest counts", () => {
  it("labels the separate search and clear action, with people and record counts", () => {
    const html = draw();
    expect(html).toContain('aria-label="Buscar en los registros del día"');
    expect(html).toContain('placeholder="Buscar en los registros del día"');
    expect(html).toContain('aria-label="Limpiar búsqueda de registros del día"');
    expect(html).toContain("1 persona · 3 registros coincidentes");
    expect(html).not.toContain("Cobertura del día parcial");
  });
  it("makes a local absence and unavailable presentation explicitly limited", () => {
    const partial = draw({ people: 0, records: 0, complete: false });
    expect(partial).toContain("Cobertura del día parcial");
    expect(partial).toContain("Sin coincidencias en los registros disponibles.");
    expect(partial).toContain("Una ausencia local no confirma");
    const missing = draw({ people: 0, records: 0, partialPresentation: true });
    expect(missing).toContain("la búsqueda en esos campos puede ser incompleta");
    expect(missing).toContain("Sin coincidencias en los registros disponibles.");
  });
  it("does not claim no matches while presentation is being resolved", () => {
    const html = draw({ people: 0, records: 0, ready: false });
    expect(html).toContain("Comprobando los registros disponibles");
    expect(html).not.toContain("Sin coincidencias");
    expect(draw({ value: "" })).not.toContain('aria-label="Limpiar búsqueda');
  });
});
