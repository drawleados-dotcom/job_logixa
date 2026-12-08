import { randomInt } from "node:crypto";
import { db } from "../db";
import { randomToken, safeEqual, sha256 } from "../crypto";
import { AppError } from "../errors";
import { audit } from "../audit";
import { rateLimit } from "../rate-limit";
import { sendSms, smsIsSimulated } from "../sms";
import { normalizePhone } from "../phone-format";
import { verifyFirebasePhoneToken } from "./firebase-token";

const OTP_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;

export { normalizePhone } from "../phone-format";

const otpHash = (nonce: string, userId: string, phone: string, code: string) => sha256(`${nonce}:${userId}:${phone}:${code}`);

/** Sends a 6-digit code by SMS. In development without an SMS gateway the code is returned for display. */
export async function requestPhoneOtp(userId: string, rawPhone?: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const phone = normalizePhone(rawPhone ?? u.phone ?? "");
  rateLimit(`otp:${userId}`, 5, 10 * 60_000);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const nonce = randomToken(9);
  await db.$transaction(async (tx) => {
    await tx.verificationToken.updateMany({ where: { userId, type: "PHONE_OTP", usedAt: null }, data: { usedAt: new Date() } });
    await tx.verificationToken.create({ data: { userId, type: "PHONE_OTP", tokenHash: `${nonce}.${otpHash(nonce, userId, phone, code)}`, expiresAt: new Date(Date.now() + OTP_TTL_MIN * 60_000) } });
    if (phone !== u.phone) await tx.user.update({ where: { id: userId }, data: { phone, phoneVerifiedAt: null } });
  });
  await sendSms(phone, `${code} is your Logixa verification code. It expires in ${OTP_TTL_MIN} minutes. Do not share it.`);
  return { phone, devCode: smsIsSimulated() ? code : null };
}

export async function verifyPhoneOtp(userId: string, codeRaw: string) {
  const code = codeRaw.replace(/\s/g, "");
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  const t = await db.verificationToken.findFirst({ where: { userId, type: "PHONE_OTP", usedAt: null }, orderBy: { createdAt: "desc" } });
  if (!t || t.expiresAt < new Date() || !u.phone) throw new AppError("This code has expired. Request a new one.");
  if (t.attempts >= MAX_ATTEMPTS) throw new AppError("Too many incorrect attempts. Request a new code.");
  const [nonce, hash] = t.tokenHash.split(".");
  if (!/^\d{6}$/.test(code) || !safeEqual(hash ?? "", otpHash(nonce ?? "", userId, u.phone, code))) {
    await db.verificationToken.update({ where: { id: t.id }, data: { attempts: { increment: 1 } } });
    throw new AppError(`Incorrect code. ${Math.max(0, MAX_ATTEMPTS - t.attempts - 1)} attempt(s) left.`);
  }
  await db.$transaction(async (tx) => {
    await tx.verificationToken.update({ where: { id: t.id }, data: { usedAt: new Date() } });
    await tx.user.update({ where: { id: userId }, data: { phoneVerifiedAt: new Date() } });
    await audit({ actorId: userId, action: "user.phone_verified", entityType: "User", entityId: userId, meta: { phone: u.phone } }, tx);
  });
  return { phone: u.phone };
}

/**
 * Firebase variant: the browser sent the SMS code through Firebase and signed in with it; the ID token
 * proves this number belongs to the person. The number on the token becomes the account's verified number.
 */
export async function verifyPhoneWithFirebase(userId: string, idToken: string, opts: Parameters<typeof verifyFirebasePhoneToken>[1] = {}) {
  rateLimit(`otp-firebase:${userId}`, 10, 10 * 60_000);
  const { phone: raw, uid } = await verifyFirebasePhoneToken(idToken, opts);
  const phone = normalizePhone(raw);
  await db.$transaction(async (tx) => {
    await tx.verificationToken.updateMany({ where: { userId, type: "PHONE_OTP", usedAt: null }, data: { usedAt: new Date() } });
    await tx.user.update({ where: { id: userId }, data: { phone, phoneVerifiedAt: new Date() } });
    await audit({ actorId: userId, action: "user.phone_verified", entityType: "User", entityId: userId, meta: { phone, via: "firebase", firebaseUid: uid } }, tx);
  });
  return { phone };
}
