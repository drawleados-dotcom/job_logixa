import { subDays } from "date-fns";
import { startOfDay } from "./dates";

/** Periods offered by the dashboard and trend filters. Safe to import in client components. */
export const TREND_RANGES = [
  { key: "7d", label: "7 days", option: "Last 7 days", days: 7 },
  { key: "1m", label: "1 month", option: "Last 30 days", days: 30 },
  { key: "3m", label: "3 months", option: "Last 3 months", days: 90 },
  { key: "6m", label: "6 months", option: "Last 6 months", days: 182 },
  { key: "12m", label: "12 months", option: "Last 12 months", days: 365 },
  { key: "all", label: "All", option: "All time", days: null },
] as const;
export type TrendRangeKey = (typeof TREND_RANGES)[number]["key"];

const find = (v?: string) => TREND_RANGES.find((r) => r.key === v);
export function toTrendRange(v?: string): TrendRangeKey {
  return find(v)?.key ?? "1m";
}

/** The bottleneck pages look at everyone in progress unless a period is chosen. */
export const toApplied = (v?: string): TrendRangeKey => find(v)?.key ?? "all";

/** The first moment of a period that ends now; null for all time (or a period that doesn't exist). */
export function periodStart(key: string | undefined, now = new Date()): Date | null {
  const days = find(key)?.days;
  return days ? startOfDay(subDays(now, days - 1)) : null;
}
