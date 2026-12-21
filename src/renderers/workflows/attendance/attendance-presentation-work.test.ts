import { describe, expect, it } from "vitest";
import { readAttendancePresentationBatch } from "./attendance-presentation-work";
describe("history read scheduling", () => {
  it("preserves row order and values while bounding shared-connection fan-out", async () => {
    let active = 0, peak = 0;
    const values = Array.from({length: 143}, (_, i) => i);
    const result = await readAttendancePresentationBatch(values, async value => {
      active++; peak = Math.max(peak, active);
      await Promise.resolve(); active--; return value * 2;
    }, () => true);
    expect(result).toEqual(values.map(value => value * 2)); expect(peak).toBe(4);
  });
  it("stops retired history reads before scheduling more SQLite work", async () => {
    const seen: number[] = []; let current = true;
    const result = await readAttendancePresentationBatch(Array.from({length: 200}, (_, i) => i), async value => {
      seen.push(value); current = false; return value;
    }, () => current);
    expect(result).toBeNull(); expect(seen).toEqual([0, 1, 2, 3]);
  });
  it("does not hide a real read failure or publish a partial success", async () => {
    await expect(readAttendancePresentationBatch([1, 2], async () => {throw Error("SQL_READ_FAILED");}, () => true)).rejects.toThrow("SQL_READ_FAILED");
  });
});
