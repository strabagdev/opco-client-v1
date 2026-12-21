import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { TextInput } from "react-native";

/** A successful capture owns one focus return, never the operator's later interaction. */
export function createCaptureFocusLease() {
  let interaction = 0;
  return {
    interact() { interaction++; },
    arm() { return interaction; },
    consume(ticket: number) { if (ticket !== interaction) return false; interaction++; return true; },
  };
}

export function useCaptureSearchFocus(scope: string, blocked: boolean, empty: boolean, input: RefObject<TextInput | null>) {
  const lease = useRef(createCaptureFocusLease());
  const [request, setRequest] = useState<{ scope: string; ticket: number } | null>(null);
  const consumedRequest = useRef<typeof request>(null);
  const activation = useRef<{ scope: string; ticket: number; control?: unknown } | null>(null);
  const inFlight = useRef(false);
  const restoring = useRef(false);
  const currentScope = useRef(scope);
  useLayoutEffect(() => { if (currentScope.current !== scope) { lease.current.interact(); activation.current = null; inFlight.current = false; restoring.current = false; currentScope.current = scope; } }, [scope]);
  useEffect(() => {
    const interact = (event: Event) => {
      const control = activation.current?.control;
      const repeatKey = event.type !== "keydown" || ["Enter", " "].includes((event as KeyboardEvent).key);
      if (inFlight.current && repeatKey && control instanceof Element && event.target instanceof Node && control.contains(event.target)) return;
      lease.current.interact();
    };
    if (typeof document === "undefined") return;
    // Capture before React handles the activation. A later tap, Tab, focus or key
    // retires the lease even while a durable save is still in flight.
    for (const event of ["pointerdown", "keydown", "focusin"]) document.addEventListener(event, interact, true);
    return () => { for (const event of ["pointerdown", "keydown", "focusin"]) document.removeEventListener(event, interact, true); };
  }, []);
  useLayoutEffect(() => {
    if (!request || consumedRequest.current === request) return;
    consumedRequest.current = request;
    if (request.scope === scope && empty && !blocked && lease.current.consume(request.ticket)) input.current?.focus();
    inFlight.current = false; restoring.current = false;
  }, [request, scope, blocked, empty, input]);
  return {
    activate: (control?: unknown) => { activation.current = { scope, ticket: lease.current.arm(), control }; },
    arm: () => { inFlight.current = true; restoring.current = false; return activation.current; },
    finish: () => { if (!restoring.current) inFlight.current = false; },
    restore: (ticket: { scope: string; ticket: number } | null) => { if (ticket) { restoring.current = true; setRequest(ticket); } else inFlight.current = false; },
    onTouchStart: (event: {target?: unknown}) => {
      const control = activation.current?.control;
      if (inFlight.current && typeof Element !== "undefined" && control instanceof Element && event.target instanceof Node && control.contains(event.target)) return;
      lease.current.interact();
    },
  };
}
