/** Request coalescing only. Tokens describe a SQLite connection's write history,
 * never remote freshness, authorization, coverage, or a durable data cache. */
export function createLocalProjectionRefresh(scope = "") {
  let tail: Promise<unknown> = Promise.resolve();
  let generation = 0;
  let completed: { token: string; generation: number; value: number } | undefined;
  const pending = new Map<string, Promise<number | undefined>>();
  const run = (token: string | undefined, read: () => Promise<number | undefined>, current: () => boolean): Promise<number | undefined> => {
      if (!current()) return Promise.resolve(undefined);
      const epoch = generation;
      const key = token === undefined ? undefined : JSON.stringify([scope, epoch, token]);
      if (token !== undefined && completed?.token === token && completed.generation === epoch) return Promise.resolve(completed.value);
      if (key && pending.has(key)) return pending.get(key)!.then(value =>
        value === undefined && current() ? run(token, read, current) : current() ? value : undefined);
      const result = tail.catch(() => undefined).then(async () => {
        if (!current()) return undefined;
        const value = await read();
        if (token !== undefined && value !== undefined && current() && generation === epoch) completed = { token, generation: epoch, value };
        return value;
      });
      tail = result;
      if (key) {
        pending.set(key, result);
        void result.finally(() => { if (pending.get(key) === result) pending.delete(key); }).catch(() => undefined);
      }
      return result;
    };
  return { invalidate() { generation++; completed = undefined; }, run };
}
