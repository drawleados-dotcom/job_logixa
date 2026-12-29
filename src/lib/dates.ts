import { tz, TZDate } from "@date-fns/tz";
import * as fns from "date-fns";
import { DEFAULT_TIME_ZONE, parseDay } from "./calendar-days";

/**
 * Dates in the users' time zone. The server runs in UTC, so date-fns on its own shows a 10:00 am
 * deadline as 4:30 am, and starts "today" at 5:30 am. Accounts have no time zone setting: everything is in
 * DEFAULT_TIME_ZONE (India), except interviews, which carry their own zone. Safe on the server and in the
 * browser, which therefore render the same text. Use these instead of date-fns for anything that depends on
 * where a day begins.
 */
const IN_ZONE = { in: tz(DEFAULT_TIME_ZONE) };
/** Back to an ordinary Date: a TZDate writes itself with an offset, which queries and JSON don't expect. */
const plain = (d: Date) => new Date(+d);

/** A date-fns pattern, e.g. "dd MMM yyyy", in a time zone. */
export const formatZoned = (d: Date | string, pattern: string, timeZone = DEFAULT_TIME_ZONE) => fns.format(new TZDate(+new Date(d), timeZone), pattern);

export const startOfDay = (d: Date) => plain(fns.startOfDay(d, IN_ZONE));
export const endOfDay = (d: Date) => plain(fns.endOfDay(d, IN_ZONE));
/** Monday. */
export const startOfWeek = (d: Date) => plain(fns.startOfWeek(d, { ...IN_ZONE, weekStartsOn: 1 }));
export const startOfMonth = (d: Date) => plain(fns.startOfMonth(d, IN_ZONE));
export const differenceInCalendarDays = (later: Date, earlier: Date) => fns.differenceInCalendarDays(later, earlier, IN_ZONE);
export const eachDay = (start: Date, end: Date) => fns.eachDayOfInterval({ start, end }, IN_ZONE).map(plain);
export const eachWeek = (start: Date, end: Date) => fns.eachWeekOfInterval({ start, end }, { ...IN_ZONE, weekStartsOn: 1 }).map(plain);
export const eachMonth = (start: Date, end: Date) => fns.eachMonthOfInterval({ start, end }, IN_ZONE).map(plain);
export const currentYear = (now = new Date()) => Number(formatZoned(now, "yyyy"));

/** The first and last moment of a day given as "yyyy-MM-dd", e.g. from a date filter. An Invalid Date for anything else. */
export const dayStart = (key: string) => {
  const [y, m, d] = (parseDay(key) ?? "").split("-").map(Number);
  return y && m && d ? plain(new TZDate(y, m - 1, d, DEFAULT_TIME_ZONE)) : new Date(NaN);
};
export const dayEnd = (key: string) => { const d = dayStart(key); return Number.isNaN(+d) ? d : endOfDay(d); };
