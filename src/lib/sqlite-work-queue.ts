/** Scheduling only: active work is never interrupted and unknown work is a causal fence. */
export type SQLiteWorkPriority = "interactive" | "background" | "barrier";
type Work = { priority: SQLiteWorkPriority; run: () => Promise<void> };
export function createSQLiteWorkQueue(yieldToInteraction: () => Promise<void> = () => new Promise(resolve => setTimeout(resolve, 0))) {
  const waiting: Work[] = [];
  let drain: Promise<void> | null = null;
  let interactiveBurst = 0;
  let finishDrain: (() => void) | null = null;
  function nextIndex() {
    if (waiting[0]?.priority !== "background" || interactiveBurst >= 3) return 0;
    const fence = waiting.findIndex(work => work.priority === "barrier");
    const index = waiting.findIndex((work, index) => work.priority === "interactive" && (fence < 0 || index < fence));
    return index < 0 ? 0 : index;
  }
  async function pump() {
    while (waiting.length) {
      // Let browser input reach the queue before starting an independent secondary transaction.
      if (waiting[nextIndex()].priority === "background") await yieldToInteraction();
      const work = waiting.splice(nextIndex(), 1)[0];
      interactiveBurst = work.priority === "interactive" ? interactiveBurst + 1 : 0;
      await work.run();
    }
    const finish = finishDrain;
    drain = null;
    finishDrain = null;
    finish?.();
  }
  return {
    schedule<T>(operation: () => Promise<T>, priority: SQLiteWorkPriority) {
      let resolve!: (value: T) => void;
      let reject!: (reason: unknown) => void;
      const result = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
      waiting.push({ priority, run: async () => { try { resolve(await operation()); } catch (error) { reject(error); } } });
      if (!drain) {
        drain = new Promise<void>(resolve => { finishDrain = resolve; });
        void Promise.resolve().then(pump);
      }
      return { result, drained: drain };
    },
  };
}

export function sqliteWorkPriority(name: string): SQLiteWorkPriority {
  if (["transaction:state-update-save", "transaction:records-create", "transaction:records-update"].includes(name)) return "interactive";
  if (["transaction:attendance-snapshot", "transaction:records-upsert-remote", "transaction:records-reconcile-snapshot",
    "transaction:attendance-presentation", "transaction:subject-presentation", "transaction:attendance-catalog-apply"].includes(name)) return "background";
  return "barrier";
}
