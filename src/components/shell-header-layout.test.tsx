import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AppShellHeader } from "./app-shell-header";
import { ShellExperienceHeadingProvider } from "./shell-experience-heading";
import { UnsupportedRenderer } from "../renderers/unsupported/UnsupportedRenderer";
import { UnsupportedWorkflow } from "../renderers/workflows/unsupported/UnsupportedWorkflow";

const fixture = vi.hoisted(() => ({ title: "Experiencia configurada con un nombre extenso para consultar información de operaciones", contract: "Contrato configurado de servicios y coordinación de actividades en varias instalaciones" }));
vi.mock("react-native", async () => import("react-native-web"));
vi.mock("react-native-safe-area-context", async () => ({ SafeAreaInsetsContext: (await import("react")).createContext(null) }));
vi.mock("./desktop-navigation", () => ({ useAssignedAppViews: () => [{ id: "assigned", name: fixture.title, type: "RECORDS", config: {}, sortOrder: 0 }] }));
vi.mock("./app-icon", () => ({ AppIcon: () => null }));
vi.mock("@/theme/paint", async () => import("../theme/paint"));
vi.mock("@/components/app-icon", () => ({ AppIcon: () => null }));
vi.mock("@/lib/app-views", async () => import("../lib/app-views"));
vi.mock("@/renderers/experience-opening", () => ({ useExperienceOpeningTelemetry: () => undefined }));
vi.mock("../state/session", () => ({ useSession: () => ({ connectivityStatus: "online", status: "authenticated" }) }));
vi.mock("../renderers/use-experience-activity", () => ({ useExperienceActivityReporter: () => undefined }));
vi.mock("../renderers/experience-opening", () => ({ useExperienceOpeningTelemetry: () => undefined }));

it.each([320, 599, 600, 820, 1440])("keeps one configured identity and every existing action at %d without invoking navigation", width => {
  const back = vi.fn(), contract = vi.fn();
  const html = renderToStaticMarkup(<AppShellHeader pathname="/view/assigned/record/new" width={width} wide={width >= 900} contractName={fixture.contract}
    status={<button>Online</button>} menu={<button>Menú</button>} onBack={back} onContractPress={contract} />);
  expect(html.match(/data-testid="shell-experience-title"/g)).toHaveLength(1);
  expect(html).toContain(`Ubicación: ${fixture.title}`);
  expect(html).toContain(`Contrato: ${fixture.contract}. Cambiar contrato`);
  expect(html.match(/>Menú<\/button>/g)).toHaveLength(1);
  expect(html.match(/>Online<\/button>/g)).toHaveLength(1);
  expect(html).toContain('aria-label="Volver"');
  expect(html.indexOf('data-testid="shell-header-tools"')).toBeLessThan(html.indexOf('data-testid="shell-header-identity"'));
  expect(back).not.toHaveBeenCalled(); expect(contract).not.toHaveBeenCalled();
});

it.each(["view", "workflow"])("retires only the duplicate %s title under the shell while preserving the unsupported explanation", kind => {
  const appView = { id: "assigned", name: fixture.title, type: kind === "view" ? "BOARD" : "WORKFLOW", config: { workflowKey: "unsupported" }, sortOrder: 0 };
  const content = kind === "view" ? <UnsupportedRenderer appView={appView as never} /> : <UnsupportedWorkflow appView={appView as never} />;
  expect(renderToStaticMarkup(content)).toContain(fixture.title);
  const html = renderToStaticMarkup(<ShellExperienceHeadingProvider>{content}</ShellExperienceHeadingProvider>);
  expect(html).not.toContain(fixture.title);
  expect(html).toContain("todavia no esta disponible");
});
