import { randomInt } from "node:crypto";
import { db } from "../db";
import { hmac, randomToken, safeEqual, sha256 } from "../crypto";
import { AppError, ConflictError } from "../errors";
import { emailLayout, sendEmail } from "../email";
import { rateLimit } from "../rate-limit";
import { emailSchema } from "../validation/auth";

/**
 * Email confirmation on the sign-up form: a 6-digit code is emailed before the account exists, and
 * entering it returns a signed proof. The proof goes back with the registration, so the account is
 * created with its email already confirmed (no verification link).
 */

const CODE_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;
/** How long a confirmed address stays good for: long enough to finish the three-step student form. */
const PROOF_TTL_MS = 6 * 3600_000;

const codeHash = (nonce: string, email: string, code: string) => sha256(`signup-email:${nonce}:${email}:${code}`);

/** Emails a new code (earlier codes for the address stop working). Returns the code for the caller to show only when email can't be delivered. */
export async function requestSignupEmailCode(rawEmail: string, ip?: string) {
  const email = emailSchema.parse(rawEmail);
  rateLimit(`signup-code:${email}`, 5, 15 * 60_000);
  rateLimit(`signup-code-day:${email}`, 20, 24 * 3600_000);
  rateLimit(`signup-code-ip:${ip ?? "na"}`, 30, 15 * 60_000);
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) throw new ConflictError("An account with this email already exists. Sign in instead.");

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const nonce = randomToken(9);
  const now = new Date();
  // Drop this address's earlier codes and everyone's expired ones, so the collection stays small.
  await db.signupEmailCode.deleteMany({ where: { OR: [{ email }, { expiresAt: { lt: now } }] } });
  await db.signupEmailCode.create({ data: { email, codeHash: `${nonce}.${codeHash(nonce, email, code)}`, expiresAt: new Date(now.getTime() + CODE_TTL_MIN * 60_000) } });

  const sent = await sendEmail({
    to: email,
    subject: `${code} is your Logixa verification code`,
    html: emailLayout(
      "Confirm your email address",
      `Enter this code on the Logixa sign-up form to confirm your email address:
      <div style="margin:18px 0;font-family:Menlo,Consolas,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#012070">${code}</div>
      It expires in ${CODE_TTL_MIN} minutes. If you didn't start creating a Logixa account, you can ignore this email.`,
    ),
  });
  if (sent.error) throw new AppError("We couldn't send the email. Check the address and try again.");
  return { email, code };
}

/** Checks the code. Returns a signed proof that this address was confirmed, for `registerAccount`. */
export async function verifySignupEmailCode(rawEmail: string, rawCode: string) {
  const email = emailSchema.parse(rawEmail);
  const code = rawCode.replace(/\s/g, "");
  const t = await db.signupEmailCode.findFirst({ where: { email, usedAt: null }, orderBy: { createdAt: "desc" } });
  if (!t || t.expiresAt < new Date()) throw new AppError("This code has expired. Send a new one.");
  if (t.attempts >= MAX_ATTEMPTS) throw new AppError("Too many incorrect attempts. Send a new code.");
  const [nonce, hash] = t.codeHash.split(".");
  if (!/^\d{6}$/.test(code) || !safeEqual(hash ?? "", codeHash(nonce ?? "", email, code))) {
    await db.signupEmailCode.update({ where: { id: t.id }, data: { attempts: { increment: 1 } } });
    const left = MAX_ATTEMPTS - t.attempts - 1;
    throw new AppError(left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many incorrect attempts. Send a new code.");
  }
  await db.signupEmailCode.update({ where: { id: t.id }, data: { usedAt: new Date() } });
  return { email, proof: signProof(email) };
}

function signProof(email: string, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ email, exp: now + PROOF_TTL_MS })).toString("base64url");
  return `${body}.${hmac(`signup-email:${body}`)}`;
}

/** The address a proof from `verifySignupEmailCode` confirms, or null when it's missing, forged or expired. */
export function emailFromProof(proof: string | null | undefined, now = Date.now()): string | null {
  const [body, sig] = (proof ?? "").split(".");
  if (!body || !sig || !safeEqual(sig, hmac(`signup-email:${body}`))) return null;
  try {
    const d = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return typeof d.email === "string" && typeof d.exp === "number" && d.exp > now ? d.email : null;
  } catch {
    return null;
  }
}
