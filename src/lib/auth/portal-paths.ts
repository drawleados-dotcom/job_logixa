import { isAdminRole } from "@/lib/permissions";
import type { UserRole } from "@prisma/client";

/**
 * Addresses of the sign-in and sign-up pages. Each one is for a single kind of account (the visitor picks it in
 * the website's navigation bar), so a link always says which. Safe in the browser and in middleware.
 */
export const ACCOUNT_TYPES = ["STUDENT", "COMPANY", "COLLEGE"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
/** The ?as= of the sign-in page. */
export type SignInAs = Lowercase<AccountType>;

/** "student", "STUDENT"… → "STUDENT"; anything else → undefined. */
export const accountType = (v: unknown): AccountType | undefined =>
  typeof v === "string" ? ACCOUNT_TYPES.find((t) => t === v.toUpperCase()) : undefined;

/** The portal a page belongs to: "/company/jobs?x=1" → "COMPANY". */
export const accountTypeOfPath = (path: string | null | undefined): AccountType | undefined =>
  accountType(path?.match(/^\/(student|company|college)(?=[/?#]|$)/)?.[1]);

const withQuery = (path: string, params: Record<string, string | undefined>) => {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => e[1] !== undefined)).toString();
  return q ? `${path}?${q}` : path;
};

/** The sign-in page for `who` (an account type, a role or ?as=). Unknown: the student one, like "Get started". */
export function signInPath(who?: string | null, params: Record<string, string | undefined> = {}) {
  if (who?.toLowerCase() === "admin" || isAdminRole(who as UserRole | undefined)) return withQuery("/admin", params);
  return withQuery("/login", { as: (accountType(who) ?? "STUDENT").toLowerCase(), ...params });
}

/** The sign-up page for `who`. Unknown: the student one. */
export const signUpPath = (who?: string | null, params: Record<string, string | undefined> = {}) =>
  withQuery("/register", { type: accountType(who) ?? "STUDENT", ...params });
