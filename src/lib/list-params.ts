/**
 * The filters in a list's address (?status=…). Anyone can type anything there, and the database refuses a value it
 * doesn't know, which showed as a server error. Lists read their address through this: a value that isn't one of the
 * filter's own is dropped, as if the filter weren't set, and one given twice counts once.
 */
type Allowed = readonly string[] | Record<string, unknown> | ((value: string) => boolean);

/** For filters compared with a whole number, such as a graduation year. */
export const wholeNumber = (v: string) => /^\d{1,6}$/.test(v);

const fits = (allowed: Allowed, v: string) => (typeof allowed === "function" ? allowed(v) : Array.isArray(allowed) ? allowed.includes(v) : Object.hasOwn(allowed, v));

/** `allowed`: what each filter accepts, as a list, an object with those keys (a Prisma enum) or a check. Others are free text. */
export function readParams(raw: object, allowed: Record<string, Allowed> = {}): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, value] of Object.entries(raw) as [string, unknown][]) {
    const v: unknown = Array.isArray(value) ? value[0] : value;
    if (typeof v !== "string") continue;
    if (v && allowed[k] && !fits(allowed[k], v)) continue;
    out[k] = v;
  }
  return out;
}
export const listParams = async (searchParams: Promise<object>, allowed?: Record<string, Allowed>) => readParams(await searchParams, allowed);
