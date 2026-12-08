type Win = {
  status: string;
  attributed?: boolean;
  wonAt?: string | null;
  createdAt: string;
  amount: number;
};
export type RevenueWindow = {
  start: Date;
  end: Date;
  previousStart: Date;
  previousEnd: Date;
};
const WEEK = 7 * 86400000;
/** Partial final weeks are clipped to the same windows used by the KPIs. */
export function revenueByPeriod(estimates: Win[], range: RevenueWindow) {
  const count = Math.ceil((range.end.getTime() - range.start.getTime()) / WEEK);
  const sum = (start: number, end: number) =>
    estimates
      .filter(
        e =>
          e.status === "won" &&
          e.attributed &&
          new Date(e.wonAt || e.createdAt).getTime() >= start &&
          new Date(e.wonAt || e.createdAt).getTime() < end
      )
      .reduce((total, e) => total + e.amount, 0);
  return Array.from({ length: count }, (_, i) => {
    const start = range.start.getTime() + i * WEEK;
    const stop = Math.min(start + WEEK, range.end.getTime());
    const previousStart = range.previousStart.getTime() + i * WEEK;
    const previousStop = Math.min(
      previousStart + WEEK,
      range.previousEnd.getTime()
    );
    return {
      startsAt: new Date(start).toISOString(),
      recovered: sum(start, stop),
      previous:
        previousStart < range.previousEnd.getTime()
          ? sum(previousStart, previousStop)
          : 0,
    };
  });
}
