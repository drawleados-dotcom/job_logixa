import type { UserRole } from "@prisma/client";
import { PORTAL_HOME } from "./auth/actor";

/**
 * Validates a post-login "next" path. Only same-origin relative paths inside the user's own
 * portal are allowed (prevents open redirects like //evil.com or /\evil.com).
 */
export function safeNext(next: unknown, role: UserRole): string | null {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  const home = PORTAL_HOME[role];
  return next === home || next.startsWith(home + "/") || next.startsWith(home + "?") ? next : null;
}
