import { describe, expect, it } from "vitest";
import { historicalEstimateCreatedAt } from "./demoChronology";

describe("historical demo estimate chronology", () => {
  it("keeps creation, sending, and wins ordered and before the reference clock", () => {
    for (const clock of [
      "2026-12-03T00:00:00Z",
      "2027-01-01T00:01:00Z",
      "2028-03-01T23:59:00Z",
    ]) {
      const reference = new Date(clock);
      for (let index = 0; index < 500; index++) {
        const created = historicalEstimateCreatedAt(index, reference);
        const sent = new Date(created.getTime() + 86400000);
        const won = new Date(created.getTime() + 6 * 86400000);
        expect(created.getTime()).toBeLessThan(sent.getTime());
        expect(sent.getTime()).toBeLessThan(won.getTime());
        expect(won.getTime()).toBeLessThan(reference.getTime());
        expect(historicalEstimateCreatedAt(index, reference)).toEqual(created);
      }
    }
  });
});
