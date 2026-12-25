import { vi } from "vitest";
import {operationPolicyKey,isOperationalFact} from "../lib/operation-integrity";
/** Additional renderer dependencies for existing AST-executed handler fixtures.
 * Assertions and persistence/network mocks remain owned by each original test. */
export function withCaptureHandlerContext<T extends Record<string, unknown>>(context: T): T {
  const c = context as Record<string, any>;
  c.isOperationalFact ??= isOperationalFact;
  c.operationPolicyKey ??= operationPolicyKey;
  c.searchSequenceRef ??= { current: c.requestSequenceRef?.current ?? 0 };
  c.localSearchPreview ??= false;
  c.setLocalSearchPreview ??= vi.fn();
  c.captureFocus ??= { arm: vi.fn(() => null), restore: vi.fn(), finish: vi.fn() };
  c.isPresentationReadCurrent ??= () => c.resolutionMountedRef?.current !== false &&
    c.api.isAuthSessionCurrent(c.authGeneration ?? 0) &&
    (!c.resolutionScopeRef || c.resolutionScopeRef.current === c.resolutionScope);
  return context;
}
