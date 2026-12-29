/**
 * Calendar days as "yyyy-MM-dd" keys. An interview belongs to the day it falls on in its own time
 * zone, whatever zone the server runs in.
 */
export const DEFAULT_TIME_ZONE = "Asia/Kolkata";

export const dayKey = (d: Date, timeZone = DEFAULT_TIME_ZONE) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

const utc = (key: string) => new Date(`${key}T00:00:00Z`);
const isDay = (v?: string): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(+utc(v)) && utc(v).toISOString().startsWith(v);
/** The value when it is a real day or month, else null. */
export const parseDay = (v?: string) => (isDay(v) ? v : null);
export const parseMonth = (v?: string) => (v && /^\d{4}-\d{2}$/.test(v) && isDay(`${v}-01`) ? v : null);

export const addDays = (key: string, n: number) => new Date(+utc(key) + n * 86_400_000).toISOString().slice(0, 10);
export function addMonths(month: string, n: number) {
  const d = utc(`${month}-01`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)).toISOString().slice(0, 7);
}
/** Monday to Sunday around a day. */
export function weekOf(key: string) {
  const from = addDays(key, -((utc(key).getUTCDay() + 6) % 7));
  return { from, to: addDays(from, 6) };
}
/** The weeks of a month, Monday first, with the days either side that complete them. */
export function monthGrid(month: string) {
  const first = weekOf(`${month}-01`).from;
  const last = weekOf(addDays(`${addMonths(month, 1)}-01`, -1)).to;
  const days: string[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
  return days;
}
/** Bounds for a query that can't miss any time zone's version of these days; check dayKey on the results. */
export const aroundDays = (from: string, to: string) => ({ gte: new Date(+utc(from) - 14 * 3_600_000), lte: new Date(+utc(to) + 38 * 3_600_000) });
/** A day key written out, e.g. "Friday 18 December". */
export const dayLabel = (key: string, o: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...o }).format(utc(key));

/** Browsers still report India by its old name, Asia/Calcutta. One name for it, so a list of zones has it once. */
export const currentZoneName = (zone?: string | null) => (!zone || zone === "Asia/Calcutta" ? DEFAULT_TIME_ZONE : zone);
