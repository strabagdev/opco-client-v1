import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ShellOperationalStatusIndicator } from "./shell-operational-status";
import { StyleSheet } from "react-native-web";
import { themes } from "../theme/tokens";
import type { ShellOperationalStatus } from "../lib/shell-status-presentation";
vi.mock("react-native", async () => import("react-native-web"));
// Native SVG/Flow is not the Node test renderer. Browser integration uses real icons.
vi.mock("lucide-react-native", () => Object.fromEntries(["Wifi","WifiOff","CircleHelp"].map(name => [name, (props: {testID?:string;color?:string}) => createElement("svg", {"data-testid":props.testID,"data-icon":name,stroke:props.color})])));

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

it.each(["online","offline","checking","unknown"] as const)("has one connection icon and semibold text for %s without another observer",kind=>{
 const tone=kind==="online"?"success":kind==="offline"?"danger":kind==="checking"?"warning":"neutral";
 const element=ShellOperationalStatusIndicator({model:{...model,connection:{kind,label:kind,tone}},active:false,attention:null,compact:true,onPress:vi.fn()});
 const summary=element.props.children[0],label=summary.props.children[2];
 expect(StyleSheet.flatten(label.props.style).fontWeight).toBe("600");
 const html=renderToStaticMarkup(element);expect(html.match(/data-testid="shell-connection-icon"/g)).toHaveLength(1);expect(html.match(/role="button"/g)).toHaveLength(1);
});
it.each(["light","dark"] as const)("meets text/icon contrast for the four connection tones in %s",theme=>{
 const linear=(n:number)=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
 const lum=(hex:string)=>{const values=[1,3,5].map(at=>linear(parseInt(hex.slice(at,at+2),16)));return values[0]*.2126+values[1]*.7152+values[2]*.0722;};
 const palette=themes[theme],bg=lum(palette.canvas);
 for(const role of ["success","warning","danger","textSecondary"] as const){const fg=lum(palette[role]);expect((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05),role).toBeGreaterThanOrEqual(4.5);}
});
