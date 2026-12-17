import "server-only";
import { redirect } from "next/navigation";
import { getActor } from "./current";
import type { Actor } from "./actor";
import type { AccountType } from "./portal-paths";
import { isAdminRole } from "../permissions";
import { landingPath } from "../redirects";

/**
 * The sign-in and sign-up pages, for someone who is already signed in. A page for their own kind of account
 * (a student on the student sign-in) sends them on to their portal, or to `next`. A page for another kind
 * (a student on the employer or college sign-in) stays open, so they can sign in to that account instead;
 * the account they are signed in to is returned, for the page to say so. "ANY": a page for no kind in
 * particular (/login with no ?as=), which counts as their own.
 */
export async function redirectIfSignedInAs(page: AccountType | "ADMIN" | "ANY", next?: string | null): Promise<Actor | null> {
  const actor = await getActor();
  if (!actor || actor.status === "SUSPENDED") return null;
  const kind = isAdminRole(actor.role) ? "ADMIN" : actor.role;
  if (page === "ANY" || kind === page) redirect(landingPath({ role: actor.role, onboardedAt: actor.onboarded ? new Date() : null }, next));
  return actor;
}
