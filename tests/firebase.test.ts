import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { verifyFirebasePhoneToken } from "@/lib/auth/firebase-token";
import { verifyPhoneWithFirebase } from "@/lib/auth/phone";
import { createSession, findAccountByPhone, loginWithPassword, maskEmail, resetPasswordWithPhone, userIdFromSession } from "@/lib/auth/service";
import { PASSWORD, makeStudent, resetDb } from "./helpers";

beforeAll(resetDb);

const PROJECT = "logixa-test";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
const keys = async (kid: string) => (kid === "k1" ? publicKey : null);
const opts = { projectId: PROJECT, keys };

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
function idToken(claims: Record<string, unknown> = {}, { kid = "k1", key = privateKey as KeyObject, alg = "RS256" } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg, kid, typ: "JWT" });
  const body = b64({
    iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: "fb-uid-1", iat: now, exp: now + 3600, auth_time: now,
    phone_number: "+919876500001", firebase: { sign_in_provider: "phone", identities: { phone: ["+919876500001"] } },
    ...claims,
  });
  return `${head}.${body}.${sign("RSA-SHA256", Buffer.from(`${head}.${body}`), key).toString("base64url")}`;
}

describe("Firebase ID token verification", () => {
  it("accepts a fresh phone sign-in token for this project", async () => {
    const r = await verifyFirebasePhoneToken(idToken(), opts);
    expect(r).toMatchObject({ uid: "fb-uid-1", phone: "+919876500001" });
  });

  it("rejects forged, foreign, stale and non-phone tokens", async () => {
    const now = Math.floor(Date.now() / 1000);
    const bad = [
      idToken({}, { key: other.privateKey }), // wrong signature
      idToken({}, { kid: "unknown" }),
      idToken({}, { alg: "HS256" }),
      idToken({ aud: "another-project" }),
      idToken({ iss: "https://securetoken.google.com/another-project" }),
      idToken({ exp: now - 600 }),
      idToken({ auth_time: now - 3600 }), // code entered an hour ago
      idToken({ firebase: { sign_in_provider: "password" } }),
      idToken({ phone_number: undefined }),
      "not-a-token",
    ];
    for (const t of bad) await expect(verifyFirebasePhoneToken(t, opts)).rejects.toThrow(/Mobile verification failed/);
    const [h, , s] = idToken().split(".");
    await expect(verifyFirebasePhoneToken(`${h}.${b64({ aud: PROJECT })}.${s}`, opts)).rejects.toThrow(/Mobile verification failed/); // tampered body
  });
});

describe("Mobile number verification and password reset with Firebase", () => {
  it("marks the number on the token as the account's verified number", async () => {
    const s = await makeStudent("Firebase Student", "fb@student.test");
    await db.user.update({ where: { id: s.id }, data: { phone: "+919876500001", phoneVerifiedAt: null } });
    const r = await verifyPhoneWithFirebase(s.id, idToken({ phone_number: "+919876500001" }), opts);
    expect(r.phone).toBe("+919876500001");
    expect((await db.user.findUniqueOrThrow({ where: { id: s.id } })).phoneVerifiedAt).toBeInstanceOf(Date);
  });

  it("resets the password of the account with that verified number and signs it out everywhere", async () => {
    const u = await db.user.findUniqueOrThrow({ where: { email: "fb@student.test" } });
    const session = await createSession(u.id);
    const token = idToken({ phone_number: "+919876500001" });
    expect(await findAccountByPhone(token, opts)).toEqual({ email: maskEmail("fb@student.test") });
    expect(maskEmail("fb@student.test")).toBe("f•••@student.test");

    await resetPasswordWithPhone(token, "N3wPassword!", opts);
    expect(await userIdFromSession(session)).toBeNull();
    await expect(loginWithPassword("fb@student.test", PASSWORD)).rejects.toThrow(/Invalid email or password/);
    const { user } = await loginWithPassword("fb@student.test", "N3wPassword!");
    expect(user.id).toBe(u.id);
  });

  it("refuses numbers that aren't verified on exactly one account", async () => {
    await expect(findAccountByPhone(idToken({ phone_number: "+919999999999" }), opts)).rejects.toThrow(/No account has this verified mobile number/);

    const u = await db.user.findUniqueOrThrow({ where: { email: "fb@student.test" } });
    await db.user.update({ where: { id: u.id }, data: { phoneVerifiedAt: null } }); // unverified number: could be a typo for someone else's
    await expect(findAccountByPhone(idToken({ phone_number: "+919876500001" }), opts)).rejects.toThrow(/No account/);
    await db.user.update({ where: { id: u.id }, data: { phoneVerifiedAt: new Date() } });

    const twin = await makeStudent("Twin Student", "twin@student.test");
    await db.user.update({ where: { id: twin.id }, data: { phone: "+919876500001", phoneVerifiedAt: new Date() } });
    await expect(resetPasswordWithPhone(idToken({ phone_number: "+919876500001" }), "An0therPass!", opts)).rejects.toThrow(/More than one account/);
  });
});
