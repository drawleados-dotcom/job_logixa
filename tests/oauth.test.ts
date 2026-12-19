import { createHash, createSign, generateKeyPairSync } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { beginMfaEnrollment, confirmMfaEnrollment, disableMfa, totp } from "@/lib/auth/mfa";
import { changePassword, completeMfaLogin, loginWithPassword, registerAccount } from "@/lib/auth/service";
import {
  OAuthError, enabledProviders, finishOAuth, oauthSignIn, profileFromFacebook, profileFromGitHub, profileFromIdToken, profileFromLinkedIn, profileFromX, resolveOAuthAccount, seal, startOAuth, unlinkIdentity, unseal,
  type OAuthFlow, type OAuthProfile,
} from "@/lib/auth/oauth";
import { verifyGoogleIdToken } from "@/lib/auth/google-id";
import { registerSchema } from "@/lib/validation/auth";
import { PASSWORD, resetDb, studentRegistration } from "./helpers";

process.env.GOOGLE_CLIENT_ID = "google-client";
process.env.GOOGLE_CLIENT_SECRET = "google-secret";
process.env.MICROSOFT_CLIENT_ID = "ms-client";
process.env.MICROSOFT_CLIENT_SECRET = "ms-secret";
for (const p of ["GITHUB", "LINKEDIN", "FACEBOOK", "X"]) {
  process.env[`${p}_CLIENT_ID`] = `${p.toLowerCase()}-client`;
  process.env[`${p}_CLIENT_SECRET`] = `${p.toLowerCase()}-secret`;
}

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (claims: object) => `${b64({ alg: "RS256" })}.${b64(claims)}.signature`;
const exp = Math.floor(Date.now() / 1000) + 600;
const WORK_TENANT = "11111111-2222-3333-4444-555555555555";
const CONSUMER_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";
const google = (over: object = {}) => ({ iss: "https://accounts.google.com", aud: "google-client", sub: "g-1", email: "Priya@Gmail.com", email_verified: true, name: "Priya Sharma", nonce: "n1", exp, ...over });
const microsoft = (over: object = {}) => ({ iss: `https://login.microsoftonline.com/${WORK_TENANT}/v2.0`, tid: WORK_TENANT, aud: "ms-client", sub: "pairwise", oid: "oid-1", email: "ravi@contoso.com", name: "Ravi", nonce: "n1", exp, ...over });
const googleProfile = (p: OAuthProfile) => profileFromIdToken(p.provider, jwt(google()), { clientId: "google-client", nonce: "n1" });
const flow = (over: Partial<OAuthFlow> = {}): OAuthFlow => ({ provider: "google", state: "s", verifier: "v", nonce: "n1", intent: "login", ...over });
const profile = (over: Partial<OAuthProfile> = {}): OAuthProfile => ({ provider: "google", subject: "g-1", email: "priya@gmail.com", emailVerified: true, name: "Priya", ...over });

afterEach(() => vi.unstubAllGlobals());

describe("ID tokens", () => {
  it("accepts a Google token for this app and reads the verified email", () => {
    expect(googleProfile(profile())).toEqual({ provider: "google", subject: "g-1", email: "priya@gmail.com", emailVerified: true, name: "Priya Sharma" });
  });

  it("rejects another app's token, a replayed nonce, an expired token and a foreign issuer", () => {
    const check = (claims: object) => () => profileFromIdToken("google", jwt(claims), { clientId: "google-client", nonce: "n1" });
    expect(check(google({ aud: "someone-else" }))).toThrow(/Invalid/);
    expect(check(google({ nonce: "old" }))).toThrow(/Invalid/);
    expect(check(google({ exp: Math.floor(Date.now() / 1000) - 3600 }))).toThrow(/Invalid/);
    expect(check(google({ iss: "https://evil.example" }))).toThrow(/Invalid/);
    expect(() => profileFromIdToken("google", "not-a-jwt", { clientId: "google-client", nonce: "n1" })).toThrow(/Invalid/);
  });

  it("trusts a Microsoft email only for personal accounts or a verified domain", () => {
    const ms = (over: object) => profileFromIdToken("microsoft", jwt(microsoft(over)), { clientId: "ms-client", nonce: "n1" });
    expect(ms({})).toMatchObject({ subject: `${WORK_TENANT}:oid-1`, email: "ravi@contoso.com", emailVerified: false });
    expect(ms({ xms_edov: true }).emailVerified).toBe(true);
    expect(ms({ tid: CONSUMER_TENANT, iss: `https://login.microsoftonline.com/${CONSUMER_TENANT}/v2.0`, email: "ravi@outlook.com" }).emailVerified).toBe(true);
    // No email claim: the username pre-fills the form but is never trusted
    expect(ms({ email: undefined, preferred_username: "Ravi@Contoso.com" })).toMatchObject({ email: "ravi@contoso.com", emailVerified: false });
    // The issuer must name the token's own tenant
    expect(() => ms({ iss: "https://login.microsoftonline.com/other-tenant/v2.0" })).toThrow(/Invalid/);
  });
});

describe("Google's in-page sign-in", () => {
  // The token comes through the browser there, so it must carry Google's signature.
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const signed = (claims: object, key = privateKey) => {
    const body = `${b64({ alg: "RS256", kid: "k1" })}.${b64(claims)}`;
    return `${body}.${createSign("RSA-SHA256").update(body).sign(key, "base64url")}`;
  };
  const certs = () => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" }] }), { headers: { "cache-control": "max-age=60" } })));
  const opts = { clientId: "google-client", nonce: "n1" };

  it("accepts a token Google signed, for this app and this try", async () => {
    certs();
    await expect(verifyGoogleIdToken(signed(google()), opts)).resolves.toMatchObject({ provider: "google", subject: "g-1", email: "priya@gmail.com", emailVerified: true });
  });

  it("rejects an unsigned or forged token, one signed by another key, and another try's nonce", async () => {
    certs();
    await expect(verifyGoogleIdToken(jwt(google()), opts)).rejects.toThrow(/Invalid/);
    const [head, , sig] = signed(google()).split(".");
    await expect(verifyGoogleIdToken(`${head}.${b64(google({ email: "admin@logixa.test" }))}.${sig}`, opts)).rejects.toThrow(/Invalid/);
    await expect(verifyGoogleIdToken(signed(google(), generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey), opts)).rejects.toThrow(/Invalid/);
    await expect(verifyGoogleIdToken(signed(google({ nonce: "old" })), opts)).rejects.toThrow(/Invalid/);
  });
});

describe("GitHub, LinkedIn, Facebook and X accounts", () => {
  const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
  /** Runs the whole flow against a fake provider: `api` answers by URL; the token request is returned. */
  async function signInWith(provider: "github" | "linkedin" | "facebook" | "x", api: Record<string, unknown>, token: unknown = { access_token: "tok" }) {
    const { url, cookie } = startOAuth(provider, { intent: "register", type: "COMPANY" });
    const flow = unseal<OAuthFlow>(cookie)!;
    let tokenRequest: { url: string; body: URLSearchParams; headers: Record<string, string> } | undefined;
    const calls: { url: URL; headers: Record<string, string> }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string, init: RequestInit) => {
      const headers = init.headers as Record<string, string>;
      if (init.method === "POST") { tokenRequest = { url: u, body: init.body as URLSearchParams, headers }; return json(token); }
      calls.push({ url: new URL(u), headers });
      const key = new URL(u).pathname;
      return key in api ? json(api[key]) : json({}, 404);
    }));
    const done = finishOAuth(provider, new URLSearchParams({ code: "abc", state: flow.state }), cookie);
    return { authorize: new URL(url), flow, profile: (await done).profile, tokenRequest: tokenRequest!, calls };
  }

  it("shows a provider only when both its values are set", () => {
    expect(enabledProviders()).toEqual(["google", "github", "linkedin", "facebook", "x", "microsoft"]);
    vi.stubEnv("X_CLIENT_SECRET", "");
    expect(enabledProviders()).not.toContain("x");
    vi.unstubAllEnvs();
  });

  it("GitHub: uses the numeric id and a verified address, primary first, never the noreply relay", async () => {
    const user = { id: 42, login: "priya-dev", name: null };
    expect(profileFromGitHub(user, [
      { email: "42+priya@users.noreply.github.com", primary: true, verified: true },
      { email: "old@x.com", primary: false, verified: false },
      { email: "Priya@Gmail.com", primary: false, verified: true },
    ])).toEqual({ provider: "github", subject: "42", email: "priya@gmail.com", emailVerified: true, name: "priya-dev" });
    expect(profileFromGitHub(user, [{ email: "new@x.com", primary: true, verified: false }])).toMatchObject({ email: "new@x.com", emailVerified: false });
    expect(profileFromGitHub(user, [])).toMatchObject({ email: null, emailVerified: false });
    expect(() => profileFromGitHub({ login: "x" }, [])).toThrow(/Invalid/);

    const r = await signInWith("github", { "/user": { id: 7, login: "ravi", name: "Ravi K" }, "/user/emails": [{ email: "ravi@x.com", primary: true, verified: true }] });
    expect(r.authorize.host + r.authorize.pathname).toBe("github.com/login/oauth/authorize");
    expect(r.authorize.searchParams.get("scope")).toBe("read:user user:email");
    expect(r.calls.every((c) => c.headers.authorization === "Bearer tok")).toBe(true);
    expect(r.profile).toEqual({ provider: "github", subject: "7", email: "ravi@x.com", emailVerified: true, name: "Ravi K" });
    // A failed exchange comes back as 200 with an error
    await expect(signInWith("github", {}, { error: "bad_verification_code" })).rejects.toMatchObject({ code: "failed" });
  });

  it("LinkedIn: trusts the email only when LinkedIn verified it, and knows its cancel codes", async () => {
    const r = await signInWith("linkedin", { "/v2/userinfo": { sub: "li-9", name: "Meera", email: "Meera@x.com", email_verified: true } });
    expect(r.profile).toEqual({ provider: "linkedin", subject: "li-9", email: "meera@x.com", emailVerified: true, name: "Meera" });
    expect(profileFromLinkedIn({ sub: "li-1", given_name: "Priya", family_name: "Sharma", email: "p@x.com" })).toMatchObject({ name: "Priya Sharma", emailVerified: false });
    expect(() => profileFromLinkedIn({ email: "p@x.com" })).toThrow(/Invalid/);
    const { cookie } = startOAuth("linkedin", { intent: "login" });
    const state = unseal<OAuthFlow>(cookie)!.state;
    await expect(finishOAuth("linkedin", new URLSearchParams({ error: "user_cancelled_login", state }), cookie)).rejects.toMatchObject({ code: "cancelled" });
  });

  it("Facebook: signs its API call and never counts the email as verified", async () => {
    const r = await signInWith("facebook", { "/v27.0/me": { id: "1001", name: "Asha Rao", email: "Asha@Gmail.com" } });
    expect(r.authorize.searchParams.get("redirect_uri")).toBe("http://localhost:3000/auth/oauth/facebook/callback");
    expect(r.calls[0]!.url.searchParams.get("appsecret_proof")).toMatch(/^[0-9a-f]{64}$/);
    expect(r.profile).toEqual({ provider: "facebook", subject: "1001", email: "asha@gmail.com", emailVerified: false, name: "Asha Rao" });
    expect(profileFromFacebook({ id: "1", name: "No Email" })).toMatchObject({ email: null, emailVerified: false });
  });

  it("X: uses PKCE, puts the secret in the Authorization header only, and never counts the email as verified", async () => {
    const r = await signInWith("x", { "/2/users/me": { data: { id: "55", name: "Kiran", username: "kiran", confirmed_email: "Kiran@x.com" } } });
    expect(r.authorize.searchParams.get("code_challenge")).toBe(createHash("sha256").update(r.flow.verifier).digest("base64url"));
    expect(r.tokenRequest.headers.authorization).toBe(`Basic ${Buffer.from("x-client:x-secret").toString("base64")}`);
    expect([r.tokenRequest.body.get("code_verifier"), r.tokenRequest.body.get("client_secret")]).toEqual([r.flow.verifier, null]);
    expect(r.profile).toEqual({ provider: "x", subject: "55", email: "kiran@x.com", emailVerified: false, name: "Kiran" });
    expect(profileFromX({ id: "55", username: "kiran" })).toMatchObject({ email: null, name: "kiran" });
    await expect(signInWith("x", {})).rejects.toMatchObject({ code: "failed" }); // the API refused
  });

  it("doesn't open an existing account from an unverified Facebook or X email, but signs in once linked", async () => {
    const u = await db.user.create({ data: { email: "owner@social.test", name: "Owner", role: "STUDENT", emailVerifiedAt: new Date() } });
    for (const provider of ["facebook", "x"] as const) {
      const profile: OAuthProfile = { provider, subject: `${provider}-1`, email: u.email, emailVerified: false, name: "Someone" };
      const flow = (intent: "login" | "link") => ({ provider, state: "s", verifier: "v", nonce: "n", intent, ...(intent === "link" ? { userId: u.id } : {}) }) as OAuthFlow;
      await expect(resolveOAuthAccount(profile, flow("login"))).rejects.toMatchObject({ code: "unverified" });
      expect(await resolveOAuthAccount(profile, flow("link"))).toEqual({ kind: "linked" });
      expect(await resolveOAuthAccount(profile, flow("login"))).toMatchObject({ kind: "signin", user: { id: u.id } });
    }
    expect(await resolveOAuthAccount({ provider: "x", subject: "new", email: null, emailVerified: false, name: "New" }, { provider: "x", state: "s", verifier: "v", nonce: "n", intent: "register" })).toEqual({ kind: "signup" });
  });
});

describe("Signed cookies and the redirect flow", () => {
  it("rejects tampered and expired cookie values", () => {
    const v = seal({ a: 1 }, 60);
    expect(unseal<{ a: number }>(v)?.a).toBe(1);
    expect(unseal(v.replace(/^./, (c) => (c === "e" ? "f" : "e")))).toBeNull();
    expect(unseal(v, Date.now() + 120_000)).toBeNull();
    expect(unseal(undefined)).toBeNull();
  });

  it("sends a PKCE challenge, state and nonce, and swaps the code with the verifier", async () => {
    const { url, cookie } = startOAuth("google", { intent: "login", next: "/student/jobs" });
    const f = unseal<OAuthFlow>(cookie)!;
    const q = new URL(url).searchParams;
    expect(q.get("redirect_uri")).toBe("http://localhost:3000/auth/oauth/google/callback");
    expect(q.get("code_challenge")).toBe(createHash("sha256").update(f.verifier).digest("base64url"));
    expect([q.get("state"), q.get("nonce"), q.get("code_challenge_method")]).toEqual([f.state, f.nonce, "S256"]);

    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      expect(new URLSearchParams(init.body as string).get("code_verifier")).toBe(f.verifier);
      return new Response(JSON.stringify({ id_token: jwt(google({ nonce: f.nonce })) }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetch);
    const done = await finishOAuth("google", new URLSearchParams({ code: "abc", state: f.state }), cookie);
    expect(done.profile.email).toBe("priya@gmail.com");
    expect(done.flow.next).toBe("/student/jobs");
    expect(fetch).toHaveBeenCalledOnce();

    // A different state (forged callback) or a cancelled consent never reaches the token endpoint
    await expect(finishOAuth("google", new URLSearchParams({ code: "abc", state: "forged" }), cookie)).rejects.toMatchObject({ code: "expired" });
    await expect(finishOAuth("google", new URLSearchParams({ error: "access_denied", state: f.state }), cookie)).rejects.toMatchObject({ code: "cancelled" });
    await expect(finishOAuth("microsoft", new URLSearchParams({ code: "abc", state: f.state }), cookie)).rejects.toBeInstanceOf(OAuthError);
    expect(fetch).toHaveBeenCalledOnce();
  });
});

describe("Accounts", () => {
  let priyaId: string;
  beforeAll(async () => {
    await resetDb();
    const { user } = await registerAccount(studentRegistration("Priya Sharma", "priya@gmail.com"));
    priyaId = (await db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } })).id;
  });

  it("sends an unknown account to registration", async () => {
    expect(await resolveOAuthAccount(profile({ subject: "g-new", email: "new@gmail.com" }), flow())).toEqual({ kind: "signup" });
  });

  it("links a verified email to the existing account once, then signs in by the provider id", async () => {
    const first = await resolveOAuthAccount(profile(), flow());
    expect(first).toMatchObject({ kind: "signin", user: { id: priyaId } });
    const again = await resolveOAuthAccount(profile({ email: "changed@gmail.com" }), flow());
    expect(again).toMatchObject({ kind: "signin", user: { id: priyaId } });
    expect(await db.authIdentity.count({ where: { userId: priyaId } })).toBe(1);
    if (first.kind !== "signin") throw new Error("expected a sign-in");
    const { token } = await oauthSignIn(first.user, "google");
    expect(token).toBeTruthy();
    expect(await db.auditLog.findFirst({ where: { actorId: priyaId, action: "user.login" }, orderBy: { createdAt: "desc" } })).toMatchObject({ meta: { via: "google" } });
  });

  it("gives an account nobody verified to the address owner, without the creator's password or sign-ins", async () => {
    // Someone registered with this address (password + a Microsoft work account) but never confirmed it
    const { user } = await registerAccount(studentRegistration("Squatter", "meera@gmail.com"));
    await db.authIdentity.create({ data: { userId: user.id, provider: "microsoft", subject: `${WORK_TENANT}:oid-squat`, email: "meera@gmail.com" } });
    const r = await resolveOAuthAccount(profile({ subject: "g-meera", email: "meera@gmail.com" }), flow());
    expect(r).toMatchObject({ kind: "signin", user: { id: user.id, passwordHash: null } });
    if (r.kind === "signin") expect(r.user.emailVerifiedAt).toBeInstanceOf(Date);
    expect(await db.authIdentity.findMany({ where: { userId: user.id }, select: { provider: true, subject: true } })).toEqual([{ provider: "google", subject: "g-meera" }]);
    await expect(loginWithPassword("meera@gmail.com", PASSWORD)).rejects.toThrow(/Invalid email or password/);
    await expect(resolveOAuthAccount(profile({ provider: "microsoft", subject: `${WORK_TENANT}:oid-squat`, emailVerified: false, email: "meera@gmail.com" }), flow({ provider: "microsoft" })))
      .rejects.toMatchObject({ code: "unverified" });
  });

  it("never links by an email the provider hasn't verified", async () => {
    const ms = profile({ provider: "microsoft", subject: `${WORK_TENANT}:oid-9`, emailVerified: false });
    await expect(resolveOAuthAccount(ms, flow({ provider: "microsoft" }))).rejects.toMatchObject({ code: "unverified" });
    // …but the signed-in owner can connect it from Settings
    expect(await resolveOAuthAccount(ms, flow({ provider: "microsoft", intent: "link", userId: priyaId }))).toEqual({ kind: "linked" });
    const { user: other } = await registerAccount(studentRegistration("Karan", "karan@gmail.com"));
    await expect(resolveOAuthAccount(ms, flow({ provider: "microsoft", intent: "link", userId: other.id }))).rejects.toMatchObject({ code: "linked_elsewhere" });
  });

  it("registers without a password, verified and signed in by the provider", async () => {
    expect(registerSchema.safeParse(studentRegistration("No Pass", "nopass@gmail.com", { password: undefined })).success).toBe(false);
    const input = studentRegistration("Asha Rao", "asha@gmail.com", { password: undefined, withProvider: true });
    const { user, verification } = await registerAccount(input, { identity: { provider: "google", subject: "g-asha", email: "asha@gmail.com", emailVerified: true } });
    expect(user).toMatchObject({ passwordHash: null });
    expect(user.emailVerifiedAt).toBeInstanceOf(Date);
    expect(verification).toBeNull();
    expect(await resolveOAuthAccount(profile({ subject: "g-asha", email: "asha@gmail.com" }), flow())).toMatchObject({ kind: "signin", user: { id: user.id } });
    await expect(loginWithPassword("asha@gmail.com", PASSWORD)).rejects.toThrow(/Invalid email or password/);
    // An address the provider didn't confirm still needs the email link
    const unverified = await registerAccount(studentRegistration("Ravi", "ravi@contoso.com", { password: undefined, withProvider: true }), {
      identity: { provider: "microsoft", subject: `${WORK_TENANT}:oid-ravi`, email: "ravi@contoso.com", emailVerified: false },
    });
    expect(unverified.user.emailVerifiedAt).toBeNull();
    expect(unverified.verification).not.toBeNull();
    await expect(oauthSignIn(unverified.user, "microsoft")).rejects.toMatchObject({ code: "verify_email" });
  });

  it("still asks for the authenticator code after a provider sign-in", async () => {
    const asha = await db.user.findUniqueOrThrow({ where: { email: "asha@gmail.com" } });
    const { secret } = await beginMfaEnrollment(asha.id);
    await confirmMfaEnrollment(asha.id, totp(secret));
    const r = await oauthSignIn(await db.user.findUniqueOrThrow({ where: { id: asha.id } }), "google");
    expect(r.token).toBeNull();
    await expect(completeMfaLogin(r.mfaChallenge!, "000000")).rejects.toThrow(/Incorrect code/);
    expect((await completeMfaLogin(r.mfaChallenge!, totp(secret))).token).toBeTruthy();
    // No password on this account: a current code turns two-factor off
    await expect(disableMfa(asha.id, "000000")).rejects.toThrow(/didn't match/);
    await disableMfa(asha.id, totp(secret));
    expect((await db.user.findUniqueOrThrow({ where: { id: asha.id } })).mfaEnabledAt).toBeNull();
  });

  it("keeps a way to sign in: the only provider can't be disconnected until a password is set", async () => {
    const asha = await db.user.findUniqueOrThrow({ where: { email: "asha@gmail.com" } });
    await expect(unlinkIdentity(asha.id, "google")).rejects.toThrow(/Set a password first/);
    await changePassword(asha.id, undefined, "NewPassw0rd");
    await unlinkIdentity(asha.id, "google");
    expect(await db.authIdentity.count({ where: { userId: asha.id } })).toBe(0);
    expect((await loginWithPassword("asha@gmail.com", "NewPassw0rd")).token).toBeTruthy();
    // With a password set, changing it needs the current one again
    await expect(changePassword(asha.id, undefined, "Another1pass")).rejects.toThrow(/Current password/);
  });

  it("refuses suspended accounts", async () => {
    const u = await db.user.update({ where: { id: priyaId }, data: { status: "SUSPENDED" } });
    await expect(oauthSignIn(u, "google")).rejects.toMatchObject({ code: "suspended" });
  });
});

describe("Administrators", () => {
  it("never sign in with a social account, and aren't linked to one by email", async () => {
    const admin = await db.user.create({ data: { email: "root-social@test.local", name: "Root", role: "SUPER_ADMIN", emailVerifiedAt: new Date(), onboardedAt: new Date() } });
    const profile: OAuthProfile = { provider: "google", subject: "g-admin", email: admin.email, emailVerified: true, name: "Root" };
    await expect(resolveOAuthAccount(profile, flow())).rejects.toMatchObject({ code: "admin_portal" });
    expect(await db.authIdentity.count({ where: { userId: admin.id } })).toBe(0);
    // Even one linked earlier doesn't sign them in
    await db.authIdentity.create({ data: { userId: admin.id, provider: "google", subject: "g-admin", email: admin.email } });
    const outcome = await resolveOAuthAccount(profile, flow());
    expect(outcome).toMatchObject({ kind: "signin" });
    await expect(oauthSignIn(admin, "google")).rejects.toMatchObject({ code: "admin_portal" });
    expect(await db.session.count({ where: { userId: admin.id } })).toBe(0);
  });
});

describe("Each sign-in page takes its own kind of account", () => {
  it("refuses a social sign-in started on another kind's page", async () => {
    const company = await db.user.create({ data: { email: "co-social@test.local", name: "Co", role: "COMPANY", emailVerifiedAt: new Date(), onboardedAt: new Date() } });
    await expect(oauthSignIn(company, "google", {}, "STUDENT")).rejects.toMatchObject({ code: "wrong_portal_company" });
    await expect(oauthSignIn(company, "google", {}, "COLLEGE")).rejects.toMatchObject({ code: "wrong_portal_company" });
    expect(await db.session.count({ where: { userId: company.id } })).toBe(0);
    expect((await oauthSignIn(company, "google", {}, "COMPANY")).token).toBeTruthy();
    expect((await oauthSignIn(company, "google")).token).toBeTruthy(); // no page given: any kind (as before)
  });
});
