import { differenceInCalendarDays } from "date-fns";

export const WORK_MODE: Record<string, string> = { ONSITE: "On-site", REMOTE: "Remote", HYBRID: "Hybrid" };

export const names = (items: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(items);

export const duration = (months: number | null) => (months ? `${months} month${months === 1 ? "" : "s"}` : null);

/** "Closes in 5 days", or null without a deadline or once it has passed. */
export function closesIn(deadline: Date | null) {
  if (!deadline || deadline < new Date()) return null;
  const days = differenceInCalendarDays(deadline, new Date());
  return days <= 0 ? "Closes today" : days === 1 ? "Closes tomorrow" : `Closes in ${days} days`;
}
