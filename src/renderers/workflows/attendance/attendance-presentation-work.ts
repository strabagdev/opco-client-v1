/** Bound read fan-out on the shared SQLite connection. Retired work stops before
 * scheduling another batch; already running reads remain read-only and settle. */
export async function readAttendancePresentationBatch<T, R>(
  values: readonly T[], read: (value: T, index: number) => Promise<R>, current: () => boolean,
): Promise<R[] | null> {
  const rows: R[] = [];
  for (let offset = 0; offset < values.length; offset += 4) {
    if (!current()) return null;
    const batch = await Promise.all(values.slice(offset, offset + 4).map((value, index) => read(value, offset + index)));
    if (!current()) return null;
    rows.push(...batch);
    // Give interactive work a turn without splitting any SQLite transaction.
    if (offset + 4 < values.length) await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  return current() ? rows : null;
}
