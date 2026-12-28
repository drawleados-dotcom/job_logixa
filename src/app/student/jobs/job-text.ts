import { differenceInCalendarDays } from "date-fns";

export const WORK_MODE: Record<string, string> = { ONSITE: "In office", REMOTE: "Remote", HYBRID: "Hybrid" };

/** "Closes in 5 days", "Closes tomorrow"; null when the job has no deadline or it has passed. */
export function closesIn(deadline: Date | null) {
  if (!deadline || deadline.getTime() < Date.now()) return null;
  const days = differenceInCalendarDays(deadline, new Date());
  return `Closes ${days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}`;
}

/**
 * The one match rate a job shows, on the Jobs list and on its own page: the match with the student's preferences,
 * or without any, the share of its skills in their resume. 0 when the role or skills rule it out (`mismatch`).
 */
export function matchRate(j: { match?: { percent: number } | null; mismatch: boolean; skillsMatch?: { percent: number } | null }) {
  return j.mismatch ? 0 : j.match?.percent ?? j.skillsMatch?.percent ?? null;
}

export const list = (items: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(items);
