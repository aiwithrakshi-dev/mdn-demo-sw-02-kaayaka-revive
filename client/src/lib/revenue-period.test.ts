import { describe, it, expect } from "vitest";
import { revenueByPeriod, type RevenueWindow } from "./revenue-period";
const d = (s: string) => new Date(s + "T00:00:00Z");
const range: RevenueWindow = {
  start: d("2026-12-01"),
  end: d("2027-01-01"),
  previousStart: d("2026-11-01"),
  previousEnd: d("2026-12-01"),
};
const win = (s: string, amount = 100) => ({
  status: "won",
  attributed: true,
  wonAt: d(s).toISOString(),
  createdAt: d(s).toISOString(),
  amount,
});
describe("Revenue period chart matches KPI windows", () => {
  it("starts calendar month labels at month start and ends after five partial weeks", () => {
    const x = revenueByPeriod([], range);
    expect(x).toHaveLength(5);
    expect(x[0].startsAt).toBe(d("2026-12-01").toISOString());
    expect(x[4].startsAt).toBe(d("2026-12-29").toISOString());
  });
  it("clips current and previous months without double-counting boundary wins", () => {
    const x = revenueByPeriod(
      [
        win("2026-11-30", 200),
        win("2026-12-01", 300),
        win("2026-12-31", 400),
        win("2027-01-01", 900),
      ],
      range
    );
    expect(x.reduce((s, v) => s + v.recovered, 0)).toBe(700);
    expect(x.reduce((s, v) => s + v.previous, 0)).toBe(200);
  });
  it("excludes unattributed and non-won rows", () => {
    const x = revenueByPeriod(
      [
        { ...win("2026-12-03"), attributed: false },
        { ...win("2026-12-03"), status: "open" },
      ],
      range
    );
    expect(x.every(v => v.recovered === 0)).toBe(true);
  });
  it("uses thirteen clipped buckets for an exact 90-day window", () => {
    const start = d("2026-09-04"),
      end = d("2026-12-03"),
      previousStart = new Date(start.getTime() - 90 * 86400000);
    const x = revenueByPeriod(
      [win("2026-12-02", 500), win("2026-12-03", 900)],
      { start, end, previousStart, previousEnd: start }
    );
    expect(x).toHaveLength(13);
    expect(x.reduce((s, v) => s + v.recovered, 0)).toBe(500);
  });
});
