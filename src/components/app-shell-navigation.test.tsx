import { cloneElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AppShellHeader, createShellHeaderS } from "./app-shell-header";
import { AnalysisOfflineContent } from "./analysis-offline-content";
import { ExperienceHeading, ShellExperienceHeadingProvider } from "./shell-experience-heading";
import { AssignedExperienceNavigation } from "./assigned-experience-navigation";
import { appViewsFixture } from "../test/fixtures";
import { AppNavigationMenu } from "./app-navigation-menu";
const scope = vi.hoisted(() => ({ pathname: "/view/assigned/record/new", category: undefined as string | undefined, assigned: [{ id: "assigned", name: "Experiencia configurada larga", type: "RECORDS", config: {}, sortOrder: 0 }] }));
vi.mock("react-native", async () => import("react-native-web"));
vi.mock("react-native-safe-area-context", async () => ({ SafeAreaInsetsContext: (await import("react")).createContext(null) }));
vi.mock("lucide-react-native", () => ({ ChevronDown: () => null }));
vi.mock("./desktop-navigation", () => ({ useAssignedAppViews: () => scope.assigned }));
vi.mock("expo-router", () => ({
  usePathname: () => scope.pathname, useGlobalSearchParams: () => ({ category: scope.category }), useRouter: () => ({ replace: vi.fn() }),
  Link: ({ children, href }: { children: ReactElement<{ style: unknown; href?: string }>; href: string }) => { expect(Array.isArray(children.props.style)).toBe(false); return cloneElement(children, { href }); },
}));
vi.mock("../state/session", () => ({ useSession: () => ({ context: { organization: { name: "Organización sintética" }, contracts: [{ id: "c", name: "Contrato sintético", role: "ADMIN" }] }, selectedContractId: "c", setSelectedContractId: vi.fn() }) }));
const header = (width: number, pathname = scope.pathname, category?: string) => renderToStaticMarkup(<AppShellHeader pathname={pathname} category={category} contractName="Contrato sintético" width={width} wide={width >= 900} onContractPress={vi.fn()} status={<span>Estado verificado</span>} menu={<button>Menú</button>} onBack={vi.fn()} />);
describe("one assigned navigation across viewport sizes", () => {
  it.each([390, 768, 1024, 1440])("keeps the configured experience and back action at %d", width => {
    const html = header(width);
    expect(html).toContain("Experiencia configurada larga"); expect(html).toContain('aria-label="Volver"'); expect(html).toContain("Estado verificado");
    expect(html).not.toContain("Opco Client");
    expect(html.match(/Estado verificado/g)).toHaveLength(1);
    expect(html.match(/>Menú<\/button>/g)).toHaveLength(1);
    const style = createShellHeaderS();
    expect(style.back.minWidth).toBeGreaterThanOrEqual(44);
    expect(style.back.minHeight).toBeGreaterThanOrEqual(44);
    expect(style.middle.minWidth).toBe(0);
    if (width < 900) expect(html).toContain("Contrato: Contrato sintético");
  });
  it("never invents a category from an unassigned URL parameter", () => {
    expect(header(390, "/", "analytics")).toContain("Ubicación: Inicio");
    expect(header(390, "/", "records")).toContain("Ubicación: Registros");
    expect(header(390, "/")).not.toContain('aria-label="Volver"');
  });
  it("reuses only assigned categories and the existing contract selection", () => {
    const html = renderToStaticMarkup(<AppNavigationMenu showNavigation onNavigate={vi.fn()} />);
    expect(html).toContain("Inicio"); expect(html).toContain("Experiencia configurada larga"); expect(html).toContain("Registros"); expect(html).not.toContain("Flujos");
    expect(html).toContain("Contrato activo"); expect(html).toContain("Contrato sintético");
  });
  it("does not duplicate the desktop sidebar navigation in the account menu", () => {
    const html = renderToStaticMarkup(<AppNavigationMenu showNavigation={false} onNavigate={vi.fn()} />);
    expect(html).not.toContain("Experiencia configurada larga"); expect(html).toContain("Contrato activo");
  });
});

  it("retires only duplicate headings under the stable application shell", () => {
    const standalone = renderToStaticMarkup(<ExperienceHeading><h2>Configured title</h2></ExperienceHeading>);
    expect(standalone).toContain("Configured title");
    const shell = renderToStaticMarkup(<ShellExperienceHeadingProvider><ExperienceHeading><h2>Configured title</h2></ExperienceHeading><input aria-label="Draft" defaultValue="preserved" /></ShellExperienceHeadingProvider>);
    expect(shell).not.toContain("Configured title"); expect(shell).toContain('value="preserved"');
  });
  it("renders every assigned experience by full name and retains exact links", () => {
    const html = renderToStaticMarkup(<AssignedExperienceNavigation views={appViewsFixture} pathname="/" knownOffline={false} />);
    for (const view of appViewsFixture) { expect(html).toContain(view.name.replaceAll("&", "&amp;")); expect(html).toContain(`/view/${view.id}`); }
    expect(html).not.toContain("data-short");
  });
  it("exposes analysis offline without an href or an activation handler", () => {
    const views = appViewsFixture.filter(v => ["PANEL", "REPORT", "BOARD", "DASHBOARD"].includes(v.type));
    expect(views.length).toBeGreaterThan(0);
    const html = renderToStaticMarkup(<AssignedExperienceNavigation views={views} pathname="/" knownOffline />);
    expect(html).toContain("Requiere conexión a internet");
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(views.length);
    for (const view of views) expect(html).not.toContain(`/view/${view.id}`);
  });

  it("explains blocked analysis in place without duplicating the experience heading", () => {
    const html = renderToStaticMarkup(<ShellExperienceHeadingProvider><AnalysisOfflineContent name="Synthetic analysis" /></ShellExperienceHeadingProvider>);
    expect(html).toContain("Disponible sólo con conexión a internet");
    expect(html).not.toContain("Synthetic analysis");
    expect(html).toContain('data-testid="analysis-access-blocked"');
  });
