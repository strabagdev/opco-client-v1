type Delivery = "confirmed" | "pending" | "conflict" | "failed" | "superseded" | "discarded";

/** Observe the committed outbox result, not completion of provider diagnostics.
 * The existing sync keeps running and owns all writes/retries. Notifications only
 * invalidate the read: they are never proof of ACK by themselves.
 */
export async function awaitAttendanceDelivery(input: {
  sync(): Promise<void>;
  readOutcome(): Promise<Delivery>;
  subscribe(listener: () => void): () => void;
  signal?: AbortSignal;
}): Promise<{ delivery: Delivery; syncFailure?: unknown }> {
  const assertActive = () => {
    if (input.signal?.aborted) throw new Error("ATTENDANCE_DELIVERY_RETIRED");
  };
  assertActive();
  let wake: (() => void) | undefined;
  let changed = false;
  let finished = false;
  let syncFailure: unknown;
  let disposed = false;
  const stop = input.subscribe(() => { changed = true; wake?.(); });
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    stop();
    input.signal?.removeEventListener("abort", retire);
  };
  const retire = () => { dispose(); wake?.(); };
  input.signal?.addEventListener("abort", retire, { once: true });
  // Attach rejection handling immediately, including after a terminal durable
  // result releases the caller while diagnostics are still running. Retiring the
  // observer never aborts or rewrites this existing sync's HTTP operation.
  void Promise.resolve().then(input.sync).then(
    () => { finished = true; wake?.(); },
    error => { syncFailure = error; finished = true; wake?.(); },
  );
  try {
    for (;;) {
      assertActive();
      if (!changed && !finished) await new Promise<void>(resolve => { wake = resolve; });
      assertActive();
      changed = false;
      const delivery = await input.readOutcome();
      assertActive();
      if (delivery !== "pending" || finished) return { delivery, syncFailure };
    }
  } finally { dispose(); }
}
