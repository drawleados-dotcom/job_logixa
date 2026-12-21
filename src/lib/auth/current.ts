import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRole } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { loadActor, PORTAL_HOME, type Actor } from "./actor";
import { signInPath } from "./portal-paths";
import { isAdminRole } from "../permissions";
import { getSetting } from "../services/settings";
import { destroySession, userIdFromSession } from "./service";

import { SESSION_COOKIE } from "./cookie";
export { SESSION_COOKIE };

/** Resolves the signed-in user for this request (memoised per request). */
export const getActor = cache(async (): Promise<Actor | null> => {
  let userId: string | null = null;
  if (env.authProvider === "supabase") {
    const { supabaseUserId } = await import("./supabase");
    const extId = await supabaseUserId();
    if (extId) userId = (await db.user.findFirst({ where: { externalAuthId: extId }, select: { id: true } }))?.id ?? null;
  } else {
    const store = await cookies();
    userId = await userIdFromSession(store.get(SESSION_COOKIE)?.value);
  }
  return userId ? loadActor(userId) : null;
});

export async function setSessionCookie(token: string) {
  const store = await cookies();
  // Signing in to another account (a student switching to an employer account) ends the session it replaces.
  const previous = store.get(SESSION_COOKIE)?.value;
  if (previous && previous !== token) await destroySession(previous);
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: env.sessionTtlDays * 86400,
  });
}

export async function readSessionCookie() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function requestMeta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? undefined, userAgent: h.get("user-agent") ?? undefined };
}

/**
 * Page-level gate for the portals. Every page calls it itself, not only the portal's layout: going from
 * page to page, Next.js renders only the page, so the layout's check doesn't run (tests/page-access.test.ts
 * fails for a page without it). Redirects unauthenticated users to /login, users who
 * have not finished onboarding to /onboarding, and users in the wrong portal to their own.
 * (Data access is still authorised again inside every service call.)
 */
export async function requirePortal(role: UserRole): Promise<Actor> {
  const actor = await getActor();
  // A session that has ended: back to the sign-in of this portal (administrators have their own).
  if (!actor) redirect(isAdminRole(role) ? "/admin-login" : signInPath(role));
  if (actor.status === "SUSPENDED") redirect("/suspended");
  // The admin portal serves both Super Admins and Platform Admins
  const allowed = isAdminRole(role) ? isAdminRole(actor.role) : actor.role === role;
  if (!allowed) redirect(PORTAL_HOME[actor.role]);
  if (isAdminRole(actor.role)) {
    if (!actor.mfaEnabled && (await getSetting("requireMfaForAdmins"))) redirect("/account/security?required=1");
  } else if (!actor.onboarded) redirect("/onboarding");
  if (actor.org && (actor.org.status === "SUSPENDED" || actor.org.status === "REJECTED")) redirect("/suspended");
  // A company or college opens its portal only once an admin has approved it.
  if (actor.org?.status === "PENDING") redirect("/pending-approval");
  return actor;
}

/** Page-level gate for Super-Admin-only admin pages (settings, billing, admin accounts). */
export async function requireSuperAdminPage(): Promise<Actor> {
  const actor = await requirePortal("SUPER_ADMIN");
  if (actor.role !== "SUPER_ADMIN") redirect("/admin?denied=1");
  return actor;
}
