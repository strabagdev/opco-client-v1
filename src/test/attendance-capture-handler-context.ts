import { createHistoryQuery } from "../lib/history-query";
import { createLocalProjectionRefresh } from "../lib/local-projection-refresh";
import { vi } from "vitest";
import {operationPolicyKey,isOperationalFact} from "../lib/operation-integrity";
/** Additional renderer dependencies for existing AST-executed handler fixtures.
 * Assertions and persistence/network mocks remain owned by each original test. */
export function withCaptureHandlerContext<T extends Record<string, unknown>>(context: T): T {
  const c = context as Record<string, any>;
  c.historyOnDemand ??= false;
  c.historyQuery ??= createHistoryQuery("test");
  c.refreshLocalSyncIndicators ??= vi.fn(async () => 0);
  c.localDayRefresh ??= createLocalProjectionRefresh();
  c.getLocalDatabaseProjectionVersion ??= async () => undefined;
  c.isOperationalFact ??= isOperationalFact;
  c.operationPolicyKey ??= operationPolicyKey;
  c.searchSequenceRef ??= { current: c.requestSequenceRef?.current ?? 0 };
  c.localInteractionReady ??= false;
  c.localSearchPreview ??= false;
  c.setLocalSearchPreview ??= vi.fn();
  c.captureFocus ??= { arm: vi.fn(() => null), restore: vi.fn(), finish: vi.fn() };
  c.isPresentationReadCurrent ??= () => c.resolutionMountedRef?.current !== false &&
    c.api.isAuthSessionCurrent(c.authGeneration ?? 0) &&
    (!c.resolutionScopeRef || c.resolutionScopeRef.current === c.resolutionScope);
  return context;
}
