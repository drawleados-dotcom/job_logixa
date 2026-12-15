import type { UserRole } from "@prisma/client";
import { PORTAL_HOME } from "./auth/actor";
import { isAdminRole } from "./permissions";

/**
 * Validates a post-login "next" path. Only same-origin relative paths inside the user's own
 * portal are allowed (prevents open redirects like //evil.com or /\evil.com).
 */
export function safeNext(next: unknown, role: UserRole): string | null {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  const home = PORTAL_HOME[role];
  return next === home || next.startsWith(home + "/") || next.startsWith(home + "?") ? next : null;
}

/**
 * Where a user goes after signing in: onboarding until it is done, then `next` or their portal.
 * Students have no onboarding step: a new student opens on their
 * profile page instead, where a popup asks for what sign-up didn't (?setup=1).
 */
export function landingPath(user: { role: UserRole; onboardedAt: Date | null }, next?: string | null) {
  if (user.role === "STUDENT" && !user.onboardedAt) return "/student/profile?setup=1";
  if (!isAdminRole(user.role) && !user.onboardedAt) return "/onboarding";
  return safeNext(next, user.role) ?? PORTAL_HOME[user.role];
}
