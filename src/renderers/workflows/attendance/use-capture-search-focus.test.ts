import { describe, expect, it } from "vitest";
import { createCaptureFocusLease } from "./use-capture-search-focus";
describe("capture focus ownership", () => {
  it("allows exactly one return after a successful untouched capture", () => {
    const lease = createCaptureFocusLease(), ticket = lease.arm();
    expect(lease.consume(ticket)).toBe(true); expect(lease.consume(ticket)).toBe(false);
  });
  it("does not steal focus after another touch, key, focus or retired scope", () => {
    const lease = createCaptureFocusLease(), ticket = lease.arm();
    lease.interact(); expect(lease.consume(ticket)).toBe(false);
    expect(lease.consume(lease.arm())).toBe(true);
  });
});
