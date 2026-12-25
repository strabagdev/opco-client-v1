// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { mkdtempSync, rmSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fileDatabase } from '../test/session-sqlite-fixture';
import { __resetLocalDatabaseForTests, closeLocalDatabase, getLocalDatabase, subscribeSQLiteCoordinatorIdle } from './local-db';

const sqlite = vi.hoisted(() => ({ openDatabaseAsync: vi.fn() }));
vi.mock('expo-sqlite', () => sqlite);
let directory: string, raw: ReturnType<typeof fileDatabase>;
let db: ReturnType<typeof fileDatabase>;
const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(r => { resolve = r; }); return { promise, resolve }; };
beforeEach(async () => {
  directory = mkdtempSync('/tmp/opco-a011-idle-');
  __resetLocalDatabaseForTests(); raw = fileDatabase(directory + '/cache.sqlite');
  sqlite.openDatabaseAsync.mockResolvedValue(raw);
  await getLocalDatabase().getSelectedContractId();
  db = (globalThis as unknown as { __opcoClientLocalDatabaseState: { coordinatedDatabase: typeof db } }).__opcoClientLocalDatabaseState.coordinatedDatabase;
});
afterEach(async () => { await closeLocalDatabase(); __resetLocalDatabaseForTests(); rmSync(directory, { recursive: true, force: true }); });

it('coalesces queued statements into one notification after the entire drain, outside SQL', async () => {
  const entered = deferred(), release = deferred(), idle = deferred(); let count = 0;
  raw.control.afterRead = async sql => { if (sql === 'SELECT 1 AS held') { entered.resolve(); await release.promise; } };
  const held = db.getFirstAsync('SELECT 1 AS held'); await entered.promise;
  const second = db.getFirstAsync('SELECT 2 AS queued');
  const stop = subscribeSQLiteCoordinatorIdle(() => {
    const state = (globalThis as unknown as { __opcoClientLocalDatabaseState: { coordinatorActive: unknown; coordinatorWaiting: unknown[]; connectionOperationPromise: unknown } }).__opcoClientLocalDatabaseState;
    expect(state.coordinatorActive).toBeNull(); expect(state.coordinatorWaiting).toHaveLength(0); expect(state.connectionOperationPromise).toBeNull();
    count++; idle.resolve();
  });
  expect(count).toBe(0); release.resolve(); await Promise.all([held, second, idle.promise]);
  expect(count).toBe(1); stop();
});

it('notifies after rejected SQL and isolates a failing observer from following observers', async () => {
  const idle = deferred(); const throws = vi.fn(() => { throw Error('observer only'); });
  const stopBad = subscribeSQLiteCoordinatorIdle(throws), stopGood = subscribeSQLiteCoordinatorIdle(() => idle.resolve());
  await expect(db.getFirstAsync('SELECT * FROM deliberately_missing_a011_table')).rejects.toThrow(); await idle.promise;
  expect(throws).toHaveBeenCalledOnce(); stopBad(); stopGood();
  expect(await db.getFirstAsync('SELECT 7 AS value')).toEqual({ value: 7 });
});

it('deduplicates the same listener and makes unsubscribe idempotent', async () => {
  const first = deferred(); const listener = vi.fn(() => first.resolve());
  const stop = subscribeSQLiteCoordinatorIdle(listener), stopAgain = subscribeSQLiteCoordinatorIdle(listener);
  await db.getFirstAsync('SELECT 1'); await first.promise; expect(listener).toHaveBeenCalledOnce();
  stop(); stop(); stopAgain(); await db.getFirstAsync('SELECT 2'); await Promise.resolve(); await Promise.resolve();
  expect(listener).toHaveBeenCalledOnce();
});

it('permits a listener to schedule new work without reentrancy into the completed transaction', async () => {
  const idle = deferred(); let followup: Promise<unknown> | undefined, calls = 0;
  const stop = subscribeSQLiteCoordinatorIdle(() => { calls++; if (calls === 1) followup = db.getFirstAsync('SELECT 9 AS next'); else idle.resolve(); });
  await db.getFirstAsync('SELECT 8 AS first'); await idle.promise;
  expect(await followup).toEqual({ next: 9 }); expect(calls).toBe(2); stop();
});
