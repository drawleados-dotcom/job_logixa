import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { db } from "../db";
import { env } from "../env";
import { hmac, randomToken, safeEqual, sha256 } from "../crypto";
import { AppError } from "../errors";
import { audit } from "../audit";
import { BRAND } from "../brand";
import { verifyPassword } from "./password";

/**
 * Time-based one-time passwords (RFC 6238, SHA-1, 6 digits, 30 s) for multi-factor sign-in.
 * Works with Google Authenticator, Microsoft Authenticator, 1Password, Authy, …
 */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32Encode(buf: Buffer) {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
export function base32Decode(s: string) {
  const clean = s.replace(/=+$/, "").replace(/\s/g, "").toUpperCase();
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new AppError("Invalid secret");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export function totp(secret: string, at = Date.now(), step = 30, digits = 6) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / step)));
  const h = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = h[h.length - 1]! & 0xf;
  const code = ((h.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).toString();
  return code.padStart(digits, "0");
}

/** Accepts the current code and one step either side (clock drift). */
export function verifyTotp(secret: string, code: string, at = Date.now()) {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  return [-1, 0, 1].some((w) => safeEqual(totp(secret, at + w * 30_000), c));
}

// Secrets are encrypted at rest with a key derived from APP_SECRET.
const key = () => createHash("sha256").update(`${env.appSecret}:mfa`).digest();
export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
export function decryptSecret(blob: string) {
  const [iv, tag, enc] = blob.split(".").map((p) => Buffer.from(p, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv!);
  d.setAuthTag(tag!);
  return Buffer.concat([d.update(enc!), d.final()]).toString("utf8");
}

export const otpauthUri = (email: string, secret: string) =>
  `otpauth://totp/${encodeURIComponent(`${BRAND.name}:${email}`)}?secret=${secret}&issuer=${encodeURIComponent(BRAND.name)}&algorithm=SHA1&digits=6&period=30`;

/** Step 1: create a pending secret (not active until a code is confirmed). */
export async function beginMfaEnrollment(userId: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (u.mfaEnabledAt) throw new AppError("Two-factor authentication is already enabled");
  const secret = base32Encode(randomBytes(20));
  await db.user.update({ where: { id: userId }, data: { mfaSecret: encryptSecret(secret) } });
  return { secret, uri: otpauthUri(u.email, secret) };
}

/** Step 2: confirm with a code from the app. Returns one-time recovery codes (shown once). */
export async function confirmMfaEnrollment(userId: string, code: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!u.mfaSecret || u.mfaEnabledAt) throw new AppError("Start the setup again");
  if (!verifyTotp(decryptSecret(u.mfaSecret), code)) throw new AppError("That code didn't match. Check the time on your phone and try again.");
  const recovery = Array.from({ length: 8 }, () => randomToken(6).replace(/[^A-Za-z0-9]/g, "x").slice(0, 8).toUpperCase());
  await db.user.update({ where: { id: userId }, data: { mfaEnabledAt: new Date(), mfaRecoveryHashes: recovery.map((r) => sha256(r)) } });
  await audit({ actorId: userId, action: "user.mfa_enabled", entityType: "User", entityId: userId });
  return { recovery };
}

/** Confirmed with the password, or, for accounts that sign in with Google / Microsoft only, a current code. */
export async function disableMfa(userId: string, passwordOrCode: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (u.passwordHash) {
    if (!(await verifyPassword(passwordOrCode, u.passwordHash))) throw new AppError("Password is incorrect");
  } else if (!u.mfaSecret || !verifyTotp(decryptSecret(u.mfaSecret), passwordOrCode)) throw new AppError("That code didn't match");
  await db.user.update({ where: { id: userId }, data: { mfaSecret: null, mfaEnabledAt: null, mfaRecoveryHashes: [] } });
  await audit({ actorId: userId, action: "user.mfa_disabled", entityType: "User", entityId: userId });
}

/** Checks a TOTP code or consumes a recovery code. */
export async function verifyMfaCode(userId: string, code: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!u.mfaEnabledAt || !u.mfaSecret) return true;
  if (verifyTotp(decryptSecret(u.mfaSecret), code)) return true;
  const h = sha256(code.trim().toUpperCase());
  if (u.mfaRecoveryHashes.includes(h)) {
    await db.user.update({ where: { id: userId }, data: { mfaRecoveryHashes: u.mfaRecoveryHashes.filter((x) => x !== h) } });
    await audit({ actorId: userId, action: "user.mfa_recovery_code_used", entityType: "User", entityId: userId });
    return true;
  }
  return false;
}

// Short-lived signed challenge carried between the password step and the code step.
const CHALLENGE_TTL = 5 * 60;
export function issueMfaChallenge(userId: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + CHALLENGE_TTL;
  return `${userId}.${exp}.${hmac(`mfa:${userId}:${exp}`)}`;
}
export function readMfaChallenge(challenge: string, now = Date.now()) {
  const [userId, expRaw, sig] = challenge.split(".");
  const exp = Number(expRaw);
  if (!userId || !sig || !Number.isFinite(exp) || exp < now / 1000 || !safeEqual(sig, hmac(`mfa:${userId}:${exp}`))) throw new AppError("Your sign-in session expired. Please sign in again.", 401);
  return userId;
}
