import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ShellOperationalStatusIndicator } from "./shell-operational-status";
import type { ShellOperationalStatus } from "../lib/shell-status-presentation";
vi.mock("react-native", async () => import("react-native-web"));
const model: ShellOperationalStatus = { connection: { kind: "online", label: "Online", tone: "success" }, sync: { kind: "pending", label: "3 pendientes", tone: "warning" }, notice: null };
describe("reserved global state, not a synchronization receipt", () => {
  it("names both axes once and keeps one diagnostic action", () => {
    const onPress = vi.fn(); const element = ShellOperationalStatusIndicator({ model, active: false, attention: "3 pendientes", onPress });
    const html = renderToStaticMarkup(element);
    expect(html).toContain('aria-label="Conexión: Online. Sincronización: 3 pendientes."');
    expect(html.match(/role="button"/g)).toHaveLength(1); expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain("Sin operaciones en curso");
    expect(html).toContain('data-testid="shell-activity-slot"');
    expect(html).not.toMatch(/<[^>]+data-testid="shell-activity-indicator"/);
    element.props.onPress(); expect(onPress).toHaveBeenCalledTimes(1);
  });
  it("retains failure details and a concrete entry without a moving progress bar", () => {
    const html = renderToStaticMarkup(<ShellOperationalStatusIndicator model={{ ...model, notice: "Preparación offline incompleta" }} active={false} attention="Revisar preparación" onPress={vi.fn()} />);
    expect(html).toContain("Preparación offline incompleta"); expect(html).toContain("Revisar preparación");
    expect(html).not.toContain('role="progressbar"'); expect(html).not.toContain("procesadas");
  });
  it("mounts an indicator only during actual activity; idle and active reserve the same slots", () => {
    const render = (active: boolean) => renderToStaticMarkup(<ShellOperationalStatusIndicator model={model} active={active} attention={null} onPress={vi.fn()} />);
    const active = render(true), idle = render(false);
    expect(active).toMatch(/<[^>]+data-testid="shell-activity-indicator"/);
    expect(idle).not.toMatch(/<[^>]+data-testid="shell-activity-indicator"/);
    for (const html of [active, idle]) expect(html).toContain('data-testid="shell-activity-slot"');
    expect(idle).not.toContain(">Sincronizado<");
  });
});
