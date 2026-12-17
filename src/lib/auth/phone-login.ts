import { randomInt } from "node:crypto";
import { db } from "../db";
import { randomToken, safeEqual, sha256 } from "../crypto";
import { AppError } from "../errors";
import { audit } from "../audit";
import { rateLimit } from "../rate-limit";
import { sendSms, smsProvider } from "../sms";
import { normalizePhone } from "../phone-format";
import { SITE_BRAND } from "../brand";
import type { AccountType } from "./portal-paths";
import { issueMfaChallenge } from "./mfa";
import { startSession } from "./service";

/**
 * "Login with phone" on the Student, Corporate and College sign-in pages: a 6-digit code by SMS to the
 * account's VERIFIED mobile number signs it in, like a password would (two-factor still asks for its code).
 * Each page signs in its own kind of account only. Whether an account uses a number is never said.
 */

const OTP_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;

/**
 * Codes go out by SMS only where an SMS gateway is set up, and are shown on screen only in development.
 * A review server showing unsent messages (SHOW_UNSENT_MESSAGES) must not show them: anyone could then
 * sign in to any account by typing its number.
 */
export const phoneLoginAvailable = () => smsProvider() !== "log" || process.env.NODE_ENV !== "production";
const showCode = () => smsProvider() === "log" && process.env.NODE_ENV !== "production";

// Another formula than phone verification's (lib/auth/phone.ts), so one code can't be used for the other.
const codeHash = (nonce: string, userId: string, phone: string, code: string) => sha256(`login:${nonce}:${userId}:${phone}:${code}`);

/** The one account of this kind with this verified number; none when two share it. */
async function accountFor(phone: string, type: AccountType) {
  const users = await db.user.findMany({ where: { phone, phoneVerifiedAt: { not: null }, role: type, status: { not: "SUSPENDED" } }, take: 2 });
  return users.length === 1 ? users[0]! : null;
}

/** Texts a sign-in code when an account of this kind uses the number; the answer is the same either way. */
export async function requestPhoneLoginCode(rawPhone: string, type: AccountType, ip?: string) {
  if (!phoneLoginAvailable()) throw new AppError("Signing in with a mobile number isn't available yet. Use your email and password.");
  const phone = normalizePhone(rawPhone);
  rateLimit(`login-otp:${phone}`, 5, 10 * 60_000);
  rateLimit(`login-otp-ip:${ip ?? "na"}`, 20, 10 * 60_000);
  const user = await accountFor(phone, type);
  if (!user) return { phone, devCode: null };
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const nonce = randomToken(9);
  await db.$transaction(async (tx) => {
    await tx.verificationToken.updateMany({ where: { userId: user.id, type: "PHONE_OTP", usedAt: null }, data: { usedAt: new Date() } });
    await tx.verificationToken.create({ data: { userId: user.id, type: "PHONE_OTP", tokenHash: `${nonce}.${codeHash(nonce, user.id, phone, code)}`, expiresAt: new Date(Date.now() + OTP_TTL_MIN * 60_000) } });
  });
  await sendSms(phone, `${code} is your ${SITE_BRAND.name} sign-in code. It expires in ${OTP_TTL_MIN} minutes. Do not share it.`);
  return { phone, devCode: showCode() ? code : null };
}

/** Checks the code and signs in: a session, or a two-factor challenge for accounts with an authenticator app. */
export async function verifyPhoneLoginCode(rawPhone: string, codeRaw: string, type: AccountType, meta: { ip?: string; userAgent?: string } = {}) {
  const phone = normalizePhone(rawPhone);
  const code = codeRaw.replace(/\s/g, "");
  rateLimit(`login-otp-check:${phone}`, 10, 10 * 60_000);
  const user = await accountFor(phone, type);
  const t = user && (await db.verificationToken.findFirst({ where: { userId: user.id, type: "PHONE_OTP", usedAt: null }, orderBy: { createdAt: "desc" } }));
  if (!user || !t || t.expiresAt < new Date()) throw new AppError("This code is incorrect or has expired. Request a new one.", 401);
  if (t.attempts >= MAX_ATTEMPTS) throw new AppError("Too many incorrect attempts. Request a new code.", 401);
  const [nonce, hash] = t.tokenHash.split(".");
  if (!/^\d{6}$/.test(code) || !safeEqual(hash ?? "", codeHash(nonce ?? "", user.id, phone, code))) {
    await db.verificationToken.update({ where: { id: t.id }, data: { attempts: { increment: 1 } } });
    throw new AppError(`Incorrect code. ${Math.max(0, MAX_ATTEMPTS - t.attempts - 1)} attempt(s) left.`, 401);
  }
  await db.verificationToken.update({ where: { id: t.id }, data: { usedAt: new Date() } });
  if (!user.emailVerifiedAt) throw new AppError("Please verify your email before signing in", 403, "EMAIL_NOT_VERIFIED");
  await audit({ actorId: user.id, action: "user.phone_login_code_used", entityType: "User", entityId: user.id, ip: meta.ip });
  if (user.mfaEnabledAt) return { user, token: null, mfaChallenge: issueMfaChallenge(user.id) };
  return { user, token: await startSession(user.id, meta, "phone"), mfaChallenge: null };
}
