/** Presentation requests only: never authorizes writes or changes SQLite. */
export function createHistoryQuery(scope: string) {
  let sequence = 0, open = false;
  return {
    begin() { open = true; return { scope, sequence: ++sequence }; },
    close() { open = false; sequence++; },
    isOpen: () => open,
    isCurrent: (ticket: {scope: string; sequence: number}) => open && ticket.scope === scope && ticket.sequence === sequence,
  };
}
