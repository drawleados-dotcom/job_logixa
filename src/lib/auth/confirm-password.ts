import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import { clearRateLimit, rateLimit } from "../rate-limit";
import type { Actor } from "./actor";
import { verifyPassword } from "./password";

/**
 * The signed-in admin's own password, asked again before something is deleted for good: an unlocked
 * computer or a stolen session is not enough. After five wrong tries it waits for a minute.
 */
export async function confirmPassword(actor: Actor, password: unknown) {
  if (typeof password !== "string" || !password) throw new AppError("Enter your password");
  const key = `confirm-password:${actor.id}`;
  rateLimit(key, 5);
  const u = await db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { passwordHash: true } });
  if (!u.passwordHash) throw new AppError("Your account has no password yet. Set one in Account settings, then delete this.");
  if (!(await verifyPassword(password, u.passwordHash))) throw new AppError("Password is incorrect");
  clearRateLimit(key);
}
