import type { TokenType, UserRole } from "@prisma/client";
import { ZodError } from "zod";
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
import { getSetting } from "../services/settings";
import { normalizePhone } from "./phone";
import { verifyFirebasePhoneToken } from "./firebase-token";
import { emailFromProof } from "./email-code";
import { issueMfaChallenge, readMfaChallenge, verifyMfaCode } from "./mfa";
import { notify, orgMemberIds } from "../notify";
import { PLACEMENT_ROLES, isAdminRole } from "../permissions";
import type { AccountType } from "./portal-paths";
import { reviewStudentInstitutions } from "../services/institutions";

const TOKEN_TTL_HOURS: Record<TokenType, number> = { EMAIL_VERIFY: 48, PASSWORD_RESET: 1, ACCOUNT_INVITE: 24 * 14, PHONE_OTP: 1 / 6 };

export async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>) {
  const root = slugify(base) || "item";
  let slug = root;
  for (let i = 0; await exists(slug); i++) slug = `${root}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, "")}${i}`;
  return slug;
}

export const orgSlug = (name: string, tx: Tx = db) => uniqueSlug(name, async (s) => !!(await tx.organization.findUnique({ where: { slug: s } })));
export const portfolioSlug = (name: string, tx: Tx = db) =>
  uniqueSlug(name, async (s) => !!(await tx.studentProfile.findFirst({ where: { portfolioSlug: s } })));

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

/**
 * Show a user the verification / activation link for *their own* new account when email can't be
 * delivered: always in development, and on review servers with SHOW_UNSENT_MESSAGES=true.
 * Never used for password-reset links (that would let anyone reset any account).
 */
export const showUnsentVerification = () => !env.smtpHost && (process.env.NODE_ENV !== "production" || process.env.SHOW_UNSENT_MESSAGES === "true");

export async function sendVerificationEmail(userId: string, email: string) {
  const token = await issueToken(userId, "EMAIL_VERIFY");
  const url = `${env.appUrl}/verify-email?token=${token}`;
  await sendEmail({ to: email, subject: "Verify your Logixa email", html: emailLayout("Confirm your email address", "Click the button below to verify your email and activate your Logixa account.", { label: "Verify email", url }) });
  if (emailIsSimulated() && process.env.NODE_ENV !== "test") console.info(`[dev] verification link for ${email}: ${url}`);
  return { token, url };
}

/**
 * Creates the user and, for organisation accounts, the Organization (PENDING verification),
 * the OWNER membership and a FREE subscription — atomically.
 */
export async function registerAccount(
  input: RegisterInput,
  opts: {
    externalAuthId?: string; ip?: string; skipEmail?: boolean;
    /** Signing up with a social account instead of a password. Their verified email counts as verified here. */
    identity?: { provider: string; subject: string; email: string | null; emailVerified: boolean };
    /** Refuse an email that isn't confirmed yet (by the sign-up code in `emailProof`, or by a social account). */
    requireConfirmedEmail?: boolean;
  } = {},
) {
  const data = registerSchema.parse(input);
  rateLimit(`register:${opts.ip ?? "na"}`, 10);
  const existing = await db.user.findUnique({ where: { email: data.email } });
  if (existing) throw new ConflictError("An account with this email already exists");
  if (opts.identity && (await db.authIdentity.findUnique({ where: { provider_subject: { provider: opts.identity.provider, subject: opts.identity.subject } } }))) {
    throw new ConflictError("This account is already connected to another Talentsphere account");
  }

  if (!data.password && !opts.externalAuthId && !opts.identity) throw new AppError("Choose a password");
  const emailConfirmed = (!!opts.identity?.emailVerified && opts.identity.email === data.email) || emailFromProof(data.emailProof) === data.email;
  // A field error, so the sign-up form shows it under the email and asks for a new code.
  if (opts.requireConfirmedEmail && !emailConfirmed) throw new ZodError([{ code: "custom", path: ["emailProof"], message: "Confirm your email with the 6-digit code we send you" }]);
  const passwordHash = opts.externalAuthId || !data.password ? null : await hashPassword(data.password);
  const emailVerifiedAt = emailConfirmed ? new Date() : null;
  const role = data.accountType as UserRole;

  // Students: mobile, college (pending verification), course details and address
  let phone: string | null = null;
  let college: { id: string; name: string } | null = null;
  if (role === "STUDENT") {
    phone = normalizePhone(data.phone ?? "");
    if (data.collegeId) {
      college = await db.organization.findFirst({ where: { id: data.collegeId, type: "COLLEGE", status: "VERIFIED" }, select: { id: true, name: true } });
      if (!college) throw new AppError("Selected college is not available");
    } else if ((await getSetting("studentRegistrationMode")) === "PARTNER_COLLEGES") {
      throw new AppError("Registration is currently open only to students of partner colleges. Select your college from the list.");
    }
  }

  let studentId: string | null = null;
  const user = await db.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { email: data.email, name: data.name, role, passwordHash, externalAuthId: opts.externalAuthId, phone, emailVerifiedAt } });
    if (opts.identity) await tx.authIdentity.create({ data: { userId: u.id, provider: opts.identity.provider, subject: opts.identity.subject, email: opts.identity.email, lastUsedAt: new Date() } });
    if (role === "STUDENT") {
      ({ id: studentId } = await tx.studentProfile.create({
        data: {
          userId: u.id,
          portfolioSlug: await portfolioSlug(data.name, tx),
          collegeId: college?.id ?? null,
          collegeLinkStatus: college ? "PENDING" : "NONE",
          collegeName: college ? null : data.collegeName ?? null,
          collegeCity: data.collegeCity ?? null, university: data.university ?? null,
          dateOfBirth: data.dateOfBirth && !Number.isNaN(Date.parse(data.dateOfBirth)) ? new Date(data.dateOfBirth) : null, gender: data.gender ?? null,
          degree: data.degree, branch: data.branch, graduationYear: data.graduationYear, rollNumber: data.rollNumber,
          addressLine: data.addressLine, city: data.city, state: data.state, pincode: data.pincode, country: data.country ?? "India",
        },
        select: { id: true },
      }));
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
    await audit({ actorId: u.id, action: "user.registered", entityType: "User", entityId: u.id, meta: { role, ...(opts.identity ? { via: opts.identity.provider } : {}) }, ip: opts.ip }, tx);
    return u;
  });

  // A college or university name that isn't in the lists waits for an admin; the account works meanwhile.
  if (studentId) await reviewStudentInstitutions(studentId).catch((e) => console.error("[institutions] review after sign-up failed", e));
  if (college) {
    await notify({
      userIds: await orgMemberIds(college.id, PLACEMENT_ROLES),
      type: "college.link_request",
      title: "Student verification request",
      body: `${user.name} registered as a student of ${college.name}. Verify them in Students → Pending verification.`,
      link: "/college/students?link=PENDING",
    });
  }
  const verification = opts.externalAuthId || opts.skipEmail || emailVerifiedAt ? null : await sendVerificationEmail(user.id, user.email);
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

/**
 * Which sign-in page is used: "admin" (/admin) for Super Admins and Platform Admins only; STUDENT, COMPANY
 * or COLLEGE (/login?as=…) for that kind of account only; "app" for any account but an administrator's.
 * Left out, any account can sign in (scripts and tests).
 */
export type LoginPortal = "app" | "admin" | AccountType;

/** The sign-in pages' names, as their titles say them (login/form.tsx). */
export const SIGN_IN_PAGE: Record<AccountType, string> = { STUDENT: "Student sign in", COMPANY: "Corporate sign in", COLLEGE: "College sign in" };
const ACCOUNT_KIND: Record<AccountType, string> = { STUDENT: "student", COMPANY: "corporate", COLLEGE: "college" };

/**
 * Refuses an account on another kind's sign-in page: a company account on the Student sign in, a student
 * on the Corporate sign in, and so on. Only checked, and so only said, after the password is right.
 */
export function checkLoginPortal(role: UserRole, portal: LoginPortal | undefined) {
  if (!portal) return;
  if (portal === "admin") {
    if (!isAdminRole(role)) throw new AppError("This sign-in is only for Talentsphere administrators. Sign in at /login instead.", 403, "WRONG_PORTAL");
    return;
  }
  if (isAdminRole(role)) throw new AppError("Administrator accounts sign in at /admin.", 403, "WRONG_PORTAL");
  if (portal !== "app" && role !== portal) {
    const kind = role as AccountType;
    throw new AppError(`${SIGN_IN_PAGE[portal]} is for ${ACCOUNT_KIND[portal]} accounts only. This is a ${ACCOUNT_KIND[kind]} account: use ${SIGN_IN_PAGE[kind]} instead.`, 403, "WRONG_PORTAL");
  }
}

export async function loginWithPassword(emailIn: string, password: string, meta: { ip?: string; userAgent?: string } = {}, portal?: LoginPortal) {
  const email = emailIn.trim().toLowerCase();
  rateLimit(`login:${email}`, 8);
  rateLimit(`login-ip:${meta.ip ?? "na"}`, 30);
  const user = await db.user.findUnique({ where: { email } });
  // Constant-ish time: always run a bcrypt compare
  const ok = await verifyPassword(password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalid");
  if (!user || !user.passwordHash || !ok) throw new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  checkLoginPortal(user.role, portal);
  if (user.status === "SUSPENDED") throw new ForbiddenError("Your account has been suspended. Contact support.");
  if (!user.emailVerifiedAt) throw new AppError("Please verify your email before signing in", 403, "EMAIL_NOT_VERIFIED");
  // Two-factor: no session until the authenticator code is checked (completeMfaLogin)
  if (user.mfaEnabledAt) return { user, token: null, mfaChallenge: issueMfaChallenge(user.id) };
  return { user, token: await startSession(user.id, meta), mfaChallenge: null };
}

/** `via`: the social sign-in used, recorded in the audit log. */
export async function startSession(userId: string, meta: { ip?: string; userAgent?: string }, via?: string) {
  const token = await createSession(userId, meta);
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  await audit({ actorId: userId, action: "user.login", entityType: "User", entityId: userId, ip: meta.ip, ...(via ? { meta: { via } } : {}) });
  return token;
}

/** Second sign-in step for accounts with two-factor authentication. */
export async function completeMfaLogin(challenge: string, code: string, meta: { ip?: string; userAgent?: string } = {}) {
  const userId = readMfaChallenge(challenge);
  rateLimit(`mfa:${userId}`, 6);
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.status === "SUSPENDED") throw new ForbiddenError("Your account has been suspended. Contact support.");
  if (!(await verifyMfaCode(userId, code))) {
    await audit({ actorId: userId, action: "user.mfa_failed", entityType: "User", entityId: userId, ip: meta.ip });
    throw new AppError("Incorrect code", 401, "INVALID_MFA_CODE");
  }
  return { user, token: await startSession(userId, meta) };
}

export async function requestPasswordReset(emailIn: string) {
  const email = emailIn.trim().toLowerCase();
  rateLimit(`reset:${email}`, 3);
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.status === "SUSPENDED") return null; // never reveal whether an account exists
  const token = await issueToken(user.id, "PASSWORD_RESET");
  const url = `${env.appUrl}/reset-password?token=${token}`;
  await sendEmail({ to: email, subject: "Reset your Logixa password", html: emailLayout("Password reset", "We received a request to reset your password. This link expires in 1 hour. If you didn't request it, ignore this email.", { label: "Reset password", url }) });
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

// ───────── Forgot password by mobile number (Firebase SMS code) ─────────

type FirebaseOpts = Parameters<typeof verifyFirebasePhoneToken>[1];

/** "a•••@gmail.com": enough for the person to recognise their account, not enough to harvest addresses. */
export const maskEmail = (email: string) => {
  const [name = "", domain = ""] = email.split("@");
  return `${name.slice(0, 1)}${"•".repeat(Math.max(3, Math.min(name.length - 1, 8)))}@${domain}`;
};

/**
 * The one account whose VERIFIED mobile number is the number on the Firebase token. An unverified
 * number could be a typo for someone else's, so it never unlocks an account.
 */
async function accountForPhoneToken(idToken: string, opts: FirebaseOpts) {
  const { phone: raw } = await verifyFirebasePhoneToken(idToken, opts);
  const phone = normalizePhone(raw);
  rateLimit(`reset-phone:${phone}`, 10, 60 * 60_000);
  const users = await db.user.findMany({ where: { phone, phoneVerifiedAt: { not: null }, status: { not: "SUSPENDED" } }, select: { id: true, email: true, externalAuthId: true, passwordHash: true }, take: 2 });
  if (!users.length) throw new AppError("No account has this verified mobile number. Reset your password with your email instead.", 404, "NO_PHONE_ACCOUNT");
  if (users.length > 1) throw new AppError("More than one account uses this mobile number. Reset your password with your email instead.", 409, "AMBIGUOUS_PHONE");
  const user = users[0]!;
  if (!user.passwordHash && user.externalAuthId) throw new AppError("This account's password is managed elsewhere");
  return { user, phone };
}

/** After the SMS code: which account the password is about to be reset for. */
export async function findAccountByPhone(idToken: string, opts: FirebaseOpts = {}) {
  const { user } = await accountForPhoneToken(idToken, opts);
  return { email: maskEmail(user.email) };
}

/** Sets a new password for the account with this verified number and signs it out everywhere. */
export async function resetPasswordWithPhone(idToken: string, password: string, opts: FirebaseOpts = {}) {
  const { user, phone } = await accountForPhoneToken(idToken, opts);
  const hash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash: hash } });
    await tx.verificationToken.updateMany({ where: { userId: user.id, type: "PASSWORD_RESET", usedAt: null }, data: { usedAt: new Date() } });
    await tx.session.deleteMany({ where: { userId: user.id } }); // log out everywhere
    await audit({ actorId: user.id, action: "user.password_reset", entityType: "User", entityId: user.id, meta: { via: "phone", phone } }, tx);
  });
  return user.id;
}

/** Accounts that sign in only with a social account have no password yet; they set one without `current`. */
export async function changePassword(userId: string, current: string | undefined, next: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (u.passwordHash && !(current && (await verifyPassword(current, u.passwordHash)))) throw new AppError("Current password is incorrect");
  if (!u.passwordHash && u.externalAuthId) throw new AppError("This account's password is managed elsewhere");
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
