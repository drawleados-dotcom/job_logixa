import type { TokenType, UserRole } from "@prisma/client";
import { db, type Tx } from "../db";
import { env } from "../env";
import { randomToken, sha256 } from "../crypto";
import { AppError, ConflictError, ForbiddenError } from "../errors";
import { emailLayout, sendEmail } from "../email";
import { audit } from "../audit";
import { rateLimit } from "../rate-limit";
import { slugify } from "../utils";
import { hashPassword, verifyPassword } from "./password";
import { registerSchema, type RegisterInput } from "../validation/auth";

const TOKEN_TTL_HOURS: Record<TokenType, number> = { EMAIL_VERIFY: 48, PASSWORD_RESET: 1, ACCOUNT_INVITE: 24 * 14 };

export async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>) {
  const root = slugify(base) || "item";
  let slug = root;
  for (let i = 0; await exists(slug); i++) slug = `${root}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, "")}${i}`;
  return slug;
}

export const orgSlug = (name: string, tx: Tx = db) => uniqueSlug(name, async (s) => !!(await tx.organization.findUnique({ where: { slug: s } })));
export const portfolioSlug = (name: string, tx: Tx = db) =>
  uniqueSlug(name, async (s) => !!(await tx.studentProfile.findUnique({ where: { portfolioSlug: s } })));

export async function issueToken(userId: string, type: TokenType, tx: Tx = db) {
  const raw = randomToken();
  // Invalidate previous unused tokens of the same type
  await tx.verificationToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } });
  await tx.verificationToken.create({
    data: { userId, type, tokenHash: sha256(raw), expiresAt: new Date(Date.now() + TOKEN_TTL_HOURS[type] * 3600_000) },
  });
  return raw;
}

export async function consumeToken(raw: string, type: TokenType, tx: Tx = db) {
  const t = await tx.verificationToken.findUnique({ where: { tokenHash: sha256(raw) } });
  if (!t || t.type !== type || t.usedAt || t.expiresAt < new Date()) throw new AppError("This link is invalid or has expired");
  await tx.verificationToken.update({ where: { id: t.id }, data: { usedAt: new Date() } });
  return t.userId;
}

/** True when email can't actually be delivered (dev convenience: UI may show the link). */
export const emailIsSimulated = () => !env.smtpHost && process.env.NODE_ENV !== "production";

export async function sendVerificationEmail(userId: string, email: string) {
  const token = await issueToken(userId, "EMAIL_VERIFY");
  const url = `${env.appUrl}/verify-email?token=${token}`;
  await sendEmail({ to: email, subject: "Verify your JOB OS email", html: emailLayout("Confirm your email address", "Click the button below to verify your email and activate your JOB OS account.", { label: "Verify email", url }) });
  if (emailIsSimulated() && process.env.NODE_ENV !== "test") console.info(`[dev] verification link for ${email}: ${url}`);
  return { token, url };
}

/**
 * Creates the user and, for organisation accounts, the Organization (PENDING verification),
 * the OWNER membership and a FREE subscription — atomically.
 */
export async function registerAccount(input: RegisterInput, opts: { externalAuthId?: string; ip?: string; skipEmail?: boolean } = {}) {
  const data = registerSchema.parse(input);
  rateLimit(`register:${opts.ip ?? "na"}`, 10);
  const existing = await db.user.findUnique({ where: { email: data.email } });
  if (existing) throw new ConflictError("An account with this email already exists");

  const passwordHash = opts.externalAuthId ? null : await hashPassword(data.password);
  const role = data.accountType as UserRole;

  const user = await db.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { email: data.email, name: data.name, role, passwordHash, externalAuthId: opts.externalAuthId } });
    if (role === "STUDENT") {
      await tx.studentProfile.create({ data: { userId: u.id, portfolioSlug: await portfolioSlug(data.name, tx) } });
    } else {
      const org = await tx.organization.create({
        data: {
          type: role === "COMPANY" ? "COMPANY" : "COLLEGE",
          name: data.orgName!,
          slug: await orgSlug(data.orgName!, tx),
          officialEmail: data.email,
          subscription: { create: { plan: "FREE", status: "ACTIVE", seats: 3 } },
        },
      });
      await tx.orgMember.create({ data: { orgId: org.id, userId: u.id, role: "OWNER" } });
      await audit({ actorId: u.id, orgId: org.id, action: "org.registered", entityType: "Organization", entityId: org.id }, tx);
    }
    await audit({ actorId: u.id, action: "user.registered", entityType: "User", entityId: u.id, meta: { role }, ip: opts.ip }, tx);
    return u;
  });

  const verification = opts.externalAuthId || opts.skipEmail ? null : await sendVerificationEmail(user.id, user.email);
  return { user, verification };
}

export async function verifyEmail(rawToken: string) {
  return db.$transaction(async (tx) => {
    const userId = await consumeToken(rawToken, "EMAIL_VERIFY", tx);
    const u = await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
    await audit({ actorId: userId, action: "user.email_verified", entityType: "User", entityId: userId }, tx);
    return u;
  });
}

export async function resendVerification(email: string) {
  rateLimit(`resend:${email}`, 3);
  const u = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!u || u.emailVerifiedAt) return null; // don't leak existence
  return sendVerificationEmail(u.id, u.email);
}

export async function createSession(userId: string, meta: { ip?: string; userAgent?: string } = {}) {
  const raw = randomToken();
  await db.session.create({
    data: { userId, tokenHash: sha256(raw), expiresAt: new Date(Date.now() + env.sessionTtlDays * 86400_000), ip: meta.ip, userAgent: meta.userAgent?.slice(0, 250) },
  });
  return raw;
}

export async function userIdFromSession(raw: string | undefined | null) {
  if (!raw) return null;
  const s = await db.session.findUnique({ where: { tokenHash: sha256(raw) } });
  if (!s) return null;
  if (s.expiresAt < new Date()) {
    await db.session.delete({ where: { id: s.id } }).catch(() => {});
    return null;
  }
  return s.userId;
}

export async function destroySession(raw: string | undefined | null) {
  if (raw) await db.session.deleteMany({ where: { tokenHash: sha256(raw) } });
}

export async function loginWithPassword(emailIn: string, password: string, meta: { ip?: string; userAgent?: string } = {}) {
  const email = emailIn.trim().toLowerCase();
  rateLimit(`login:${email}`, 8);
  rateLimit(`login-ip:${meta.ip ?? "na"}`, 30);
  const user = await db.user.findUnique({ where: { email } });
  // Constant-ish time: always run a bcrypt compare
  const ok = await verifyPassword(password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalid");
  if (!user || !user.passwordHash || !ok) throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  if (user.status === "SUSPENDED") throw new ForbiddenError("Your account has been suspended. Contact support.");
  if (!user.emailVerifiedAt) throw new AppError("Please verify your email before signing in", 403, "EMAIL_NOT_VERIFIED");
  const token = await createSession(user.id, meta);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit({ actorId: user.id, action: "user.login", entityType: "User", entityId: user.id, ip: meta.ip });
  return { user, token };
}

export async function requestPasswordReset(emailIn: string) {
  const email = emailIn.trim().toLowerCase();
  rateLimit(`reset:${email}`, 3);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.status === "SUSPENDED") return null; // never reveal whether an account exists
  const token = await issueToken(user.id, "PASSWORD_RESET");
  const url = `${env.appUrl}/reset-password?token=${token}`;
  await sendEmail({ to: email, subject: "Reset your JOB OS password", html: emailLayout("Password reset", "We received a request to reset your password. This link expires in 1 hour. If you didn't request it, ignore this email.", { label: "Reset password", url }) });
  if (emailIsSimulated() && process.env.NODE_ENV !== "test") console.info(`[dev] reset link for ${email}: ${url}`);
  return { token, url };
}

export async function resetPassword(rawToken: string, password: string) {
  const hash = await hashPassword(password);
  return db.$transaction(async (tx) => {
    const userId = await consumeToken(rawToken, "PASSWORD_RESET", tx);
    await tx.user.update({ where: { id: userId }, data: { passwordHash: hash, emailVerifiedAt: new Date() } });
    await tx.session.deleteMany({ where: { userId } }); // log out everywhere
    await audit({ actorId: userId, action: "user.password_reset", entityType: "User", entityId: userId }, tx);
    return userId;
  });
}

export async function changePassword(userId: string, current: string, next: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!u.passwordHash || !(await verifyPassword(current, u.passwordHash))) throw new AppError("Current password is incorrect");
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
  await audit({ actorId: userId, action: "user.password_changed", entityType: "User", entityId: userId });
}

/** Student accounts pre-created by a college (manual add / CSV import) are activated here. */
export async function acceptAccountInvite(rawToken: string, name: string, password: string) {
  const hash = await hashPassword(password);
  return db.$transaction(async (tx) => {
    const userId = await consumeToken(rawToken, "ACCOUNT_INVITE", tx);
    const u = await tx.user.update({ where: { id: userId }, data: { name, passwordHash: hash, status: "ACTIVE", emailVerifiedAt: new Date() } });
    await audit({ actorId: userId, action: "user.invite_accepted", entityType: "User", entityId: userId }, tx);
    return u;
  });
}
