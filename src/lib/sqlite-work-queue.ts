/** Scheduling only: active work is never interrupted and unknown work is a causal fence. */
export type SQLiteWorkPriority = "interactive" | "background" | "read" | "barrier";
type Work = { priority: SQLiteWorkPriority; run: () => Promise<void> };
export function createSQLiteWorkQueue(yieldToInteraction: () => Promise<void> = () => new Promise(resolve => setTimeout(resolve, 0))) {
  const waiting: Work[] = [];
  let drain: Promise<void> | null = null;
  let interactiveBurst = 0;
  let finishDrain: (() => void) | null = null;
  function nextIndex() {
    if (!["background", "read"].includes(waiting[0]?.priority) || interactiveBurst >= 3) return 0;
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
  if (["transaction:state-update-save", "transaction:state-update-subject-read", "transaction:records-create", "transaction:records-update"].includes(name)) return "interactive";
  // These read-only cache projections may observe a later interactive commit.
  // Auth/control metadata, unreviewed reads and every ordinary write remain fences.
  if (["read:cache_projection", "read:entity_records", "read:app_view_definitions", "read:entity_definitions", "read:sync_telemetry"].includes(name)) return "read";
  if (["transaction:attendance-snapshot", "transaction:records-upsert-remote", "transaction:records-reconcile-snapshot",
    "transaction:attendance-presentation", "transaction:subject-presentation", "transaction:attendance-catalog-apply"].includes(name)) return "background";
  return "barrier";
}

/** Only cache-projection metadata is independent; session/control keys remain fences. */
export function isIndependentSQLiteCacheRead(sql: unknown, bindings: readonly unknown[]) {
  if (typeof sql !== "string" || !/^\s*SELECT\b/i.test(sql)) return false;
  const tables=[...sql.matchAll(/\b(?:FROM|JOIN)\s+([a-z_]+)/gi)].map(match=>match[1].toLowerCase());
  if (!tables.length || tables.some(table=>table!=="app_metadata")) return false;
  const key=bindings[0];
  if(typeof key!=="string") return false;
  return ["state_update_v10_snapshot:","state_update_v10_manifest:","state_update_v10_current:"].some(prefix=>key.startsWith(prefix));
}
