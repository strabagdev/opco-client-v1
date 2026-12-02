import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { InlineHelp } from "./inline-help";
vi.mock("react-native", async () => import("react-native-web"));

it("starts compact and exposes an accessible help action without displaying its paragraph", () => {
  const html = renderToStaticMarkup(<InlineHelp label="Datos sincronizados" detail="No incluye operaciones pendientes." />);
  expect(html).toContain('role="button"'); expect(html).toContain('aria-label="Datos sincronizados"');
  expect(html).toContain('aria-expanded="false"'); expect(html).toContain("ⓘ");
  expect(html).not.toContain("No incluye operaciones pendientes.");
});
