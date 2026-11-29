import { cloneElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Text } from "react-native";
import { ExperienceCardLink } from "./experience-card-link";
vi.mock("react-native", async () => import("react-native-web"));
vi.mock("expo-router", () => ({ Link: ({ children, href }: any) => cloneElement(children, { href }) }));
describe("offline analysis cards", () => {
  it("keeps an identifiable disabled link without an actionable href or keyboard focus target", () => {
    const html = renderToStaticMarkup(<ExperienceCardLink disabled href="/view/synthetic" style={{}}><Text>Analysis · Requiere conexión a internet</Text></ExperienceCardLink>);
    expect(html).toContain("Requiere conexión a internet"); expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain('href='); expect(html).toContain('tabindex="-1"');
  });
  it("keeps the existing link for operational or connected experiences", () => {
    const html = renderToStaticMarkup(<ExperienceCardLink disabled={false} href="/view/synthetic" style={{}}><Text>Open</Text></ExperienceCardLink>);
    expect(html).toContain('href="/view/synthetic"'); expect(html).not.toContain('aria-disabled="true"');
  });
});
