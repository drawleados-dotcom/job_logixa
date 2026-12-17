import { createHash, createHmac } from "node:crypto";
import type { User } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { hmac, randomToken, safeEqual } from "../crypto";
import { AppError } from "../errors";
import { audit } from "../audit";
import { issueMfaChallenge } from "./mfa";
import { startSession } from "./service";
import { isAdminRole } from "../permissions";
import { accountType } from "./portal-paths";

/**
 * "Continue with Google / GitHub / LinkedIn / Facebook / X / Microsoft": authorization-code flow
 * with state. Google and Microsoft are OpenID Connect (PKCE and nonce; the account is in the ID
 * token). The others give an access token, used once to read the account from their API and never
 * stored. Logixa keeps its own users and sessions; a provider account is linked to a user as an
 * AuthIdentity. Only used with local auth (AUTH_PROVIDER=local).
 *
 * Redirect URI to register with each provider: {APP_URL}/auth/oauth/{provider}/callback.
 */

/** In the order the buttons are shown. */
export const OAUTH_PROVIDERS = ["google", "github", "linkedin", "facebook", "x", "microsoft"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];
export const PROVIDER_LABEL: Record<OAuthProvider, string> = { google: "Google", github: "GitHub", linkedin: "LinkedIn", facebook: "Facebook", x: "X (Twitter)", microsoft: "Microsoft" };
export const isOAuthProvider = (v: unknown): v is OAuthProvider => OAUTH_PROVIDERS.includes(v as OAuthProvider);

/** Microsoft's tenant for personal accounts (outlook.com, hotmail.com, live.com); Microsoft verifies their addresses. */
const MS_CONSUMER_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";
const FACEBOOK_VERSION = "v27.0";
const FACEBOOK_API = `https://graph.facebook.com/${FACEBOOK_VERSION}`;

type ProviderConfig = {
  id: string; secret: string; authorize: string; token: string;
  /** Name and email address only. */
  scope: string;
  /** OpenID Connect: the account comes in an ID token. Otherwise it's read from the provider's API. */
  oidc?: boolean;
  pkce?: boolean;
  /** Client id and secret go in an Authorization header instead of the body (X). */
  basicAuth?: boolean;
  /** Lets people pick which account to use, where the provider supports it. */
  prompt?: string;
};

function config(p: OAuthProvider): ProviderConfig {
  switch (p) {
    case "google":
      return { id: env.googleClientId, secret: env.googleClientSecret, authorize: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", scope: "openid email profile", oidc: true, pkce: true, prompt: "select_account" };
    case "microsoft": {
      const base = `https://login.microsoftonline.com/${env.microsoftTenant}/oauth2/v2.0`;
      return { id: env.microsoftClientId, secret: env.microsoftClientSecret, authorize: `${base}/authorize`, token: `${base}/token`, scope: "openid email profile", oidc: true, pkce: true, prompt: "select_account" };
    }
    case "github":
      return { id: env.githubClientId, secret: env.githubClientSecret, authorize: "https://github.com/login/oauth/authorize", token: "https://github.com/login/oauth/access_token", scope: "read:user user:email", prompt: "select_account" };
    case "linkedin":
      return { id: env.linkedinClientId, secret: env.linkedinClientSecret, authorize: "https://www.linkedin.com/oauth/v2/authorization", token: "https://www.linkedin.com/oauth/v2/accessToken", scope: "openid profile email" };
    case "facebook":
      return { id: env.facebookClientId, secret: env.facebookClientSecret, authorize: `https://www.facebook.com/${FACEBOOK_VERSION}/dialog/oauth`, token: `${FACEBOOK_API}/oauth/access_token`, scope: "public_profile,email" };
    case "x":
      return { id: env.xClientId, secret: env.xClientSecret, authorize: "https://x.com/i/oauth2/authorize", token: "https://api.x.com/2/oauth2/token", scope: "tweet.read users.read users.email", pkce: true, basicAuth: true };
  }
}

export const redirectUri = (p: OAuthProvider) => `${env.appUrl}/auth/oauth/${p}/callback`;

/** Providers set up on this server (both client id and secret in the environment). */
export function enabledProviders(): OAuthProvider[] {
  if (env.authProvider !== "local") return [];
  return OAUTH_PROVIDERS.filter((p) => config(p).id && config(p).secret);
}

// ───────── Signed, expiring cookie values ─────────

export const FLOW_COOKIE = "logixa_oauth"; // state, PKCE verifier and nonce while the user is at the provider
export const SIGNUP_COOKIE = "logixa_oauth_signup"; // a provider account waiting for the registration form
/** How long a connected provider account waits for the registration form: long enough to finish the student form. */
export const SIGNUP_TTL_S = 2 * 3600;
export const MFA_COOKIE = "logixa_mfa"; // two-factor challenge after a provider sign-in

export function seal(data: object, ttlSeconds: number, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Math.floor(now / 1000) + ttlSeconds })).toString("base64url");
  return `${body}.${hmac(`oauth:${body}`)}`;
}

export function unseal<T>(value: string | null | undefined, now = Date.now()): T | null {
  const [body, sig] = (value ?? "").split(".");
  if (!body || !sig || !safeEqual(sig, hmac(`oauth:${body}`))) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return typeof data.exp === "number" && data.exp * 1000 > now ? (data as T) : null;
  } catch {
    return null;
  }
}

// ───────── Flow ─────────

export type OAuthIntent = "login" | "register" | "link";
export type OAuthFlow = {
  provider: OAuthProvider; state: string; verifier: string; nonce: string; intent: OAuthIntent;
  next?: string; type?: string; userId?: string; // userId: the signed-in user connecting an account
  popup?: string; // started in a popup window: the id the page that opened it listens for
};

/**
 * What a popup sign-in tells the page that opened it: go to a page, or (sign-up form) the provider
 * account is now connected, or it failed. Sent with `source: "logixa-oauth"` and the popup's `id`.
 */
export type PopupMessage =
  | { to: string; connected?: never; error?: never }
  | { connected: Pick<OAuthProfile, "provider" | "email" | "emailVerified" | "name">; to?: never; error?: never }
  | { error: { code: string; provider: string }; to?: never; connected?: never };

/** Errors end the flow with a message on the login, register or settings page. */
export type OAuthErrorCode = "expired" | "cancelled" | "failed" | "unverified" | "linked_elsewhere" | "other_account" | "suspended" | "verify_email" | "admin_portal"
  | "wrong_portal_student" | "wrong_portal_company" | "wrong_portal_college"; // the account is of that kind, not the page's
export class OAuthError extends Error {
  constructor(public code: OAuthErrorCode, public flow?: OAuthFlow) { super(code); }
}

export function startOAuth(provider: OAuthProvider, opts: Pick<OAuthFlow, "intent" | "next" | "type" | "userId" | "popup">) {
  const flow: OAuthFlow = { provider, state: randomToken(16), verifier: randomToken(32), nonce: randomToken(16), ...opts };
  const c = config(provider);
  const url = new URL(c.authorize);
  url.search = new URLSearchParams({
    client_id: c.id,
    redirect_uri: redirectUri(provider),
    response_type: "code",
    scope: c.scope,
    state: flow.state,
    ...(c.oidc ? { nonce: flow.nonce } : {}),
    ...(c.pkce ? { code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"), code_challenge_method: "S256" } : {}),
    ...(c.prompt ? { prompt: c.prompt } : {}),
  }).toString();
  return { url: url.toString(), cookie: seal(flow, 600) };
}

export type OAuthProfile = { provider: OAuthProvider; subject: string; email: string | null; emailVerified: boolean; name: string | null };

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/**
 * The account in an ID token, after checking issuer, audience, expiry and nonce. The signature is
 * not checked: the token comes straight from the provider's token endpoint over TLS in exchange for
 * our client secret (OpenID Connect Core 3.1.3.7).
 */
export function profileFromIdToken(provider: OAuthProvider, idToken: string, opts: { clientId: string; nonce: string; now?: number }): OAuthProfile {
  let c: Record<string, unknown>;
  try {
    c = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8"));
  } catch {
    throw new AppError("Invalid sign-in response");
  }
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  const issuerOk = provider === "google"
    ? c.iss === "https://accounts.google.com" || c.iss === "accounts.google.com"
    : typeof c.tid === "string" && c.iss === `https://login.microsoftonline.com/${c.tid}/v2.0`;
  const fresh = typeof c.exp === "number" && c.exp * 1000 > (opts.now ?? Date.now()) - 60_000;
  if (!issuerOk || !aud.includes(opts.clientId) || !fresh || c.nonce !== opts.nonce || !str(c.sub)) throw new AppError("Invalid sign-in response");

  const email = str(c.email)?.toLowerCase() ?? null;
  if (provider === "google") return { provider, subject: str(c.sub)!, email, emailVerified: !!email && (c.email_verified === true || c.email_verified === "true"), name: str(c.name) };
  // An organisation's admin can put any address on a work account, so a Microsoft email is only
  // trusted for personal accounts or when Microsoft confirms the domain owner (xms_edov claim).
  const verified = !!email && (c.tid === MS_CONSUMER_TENANT || c.xms_edov === true || c.xms_edov === "1" || c.xms_edov === "true");
  const username = str(c.preferred_username);
  return {
    provider,
    subject: str(c.oid) ? `${c.tid}:${c.oid}` : str(c.sub)!, // tenant + object id is Microsoft's stable user key
    email: email ?? (username?.includes("@") ? username.toLowerCase() : null),
    emailVerified: verified,
    name: str(c.name),
  };
}

/** LinkedIn's userinfo: `sub` is the member's stable id for this app. */
export function profileFromLinkedIn(info: Record<string, unknown>): OAuthProfile {
  const subject = str(info.sub);
  if (!subject) throw new AppError("Invalid sign-in response");
  const email = str(info.email)?.toLowerCase() ?? null;
  const name = str(info.name) ?? ([str(info.given_name), str(info.family_name)].filter(Boolean).join(" ") || null);
  return { provider: "linkedin", subject, email, emailVerified: !!email && (info.email_verified === true || info.email_verified === "true"), name };
}

/**
 * GitHub's user and email addresses: the numeric id is the stable key (logins can be renamed). An
 * address GitHub has verified is used if there is one, primary first; the private "noreply" relay
 * isn't a real mailbox, so it is skipped.
 */
export function profileFromGitHub(user: Record<string, unknown>, emails: { email?: unknown; primary?: unknown; verified?: unknown }[]): OAuthProfile {
  if (typeof user.id !== "number") throw new AppError("Invalid sign-in response");
  const usable = emails.filter((e) => str(e.email) && !str(e.email)!.toLowerCase().endsWith("@users.noreply.github.com"));
  const verified = usable.filter((e) => e.verified === true);
  const pick = verified.find((e) => e.primary === true) ?? verified[0] ?? usable.find((e) => e.primary === true);
  return { provider: "github", subject: String(user.id), email: str(pick?.email)?.toLowerCase() ?? null, emailVerified: pick?.verified === true, name: str(user.name) ?? str(user.login) };
}

/**
 * Facebook's user. Facebook leaves the email out when it has none, and doesn't document that the one
 * it gives is verified: it only pre-fills the sign-up form, where it's confirmed with a code.
 */
export function profileFromFacebook(user: Record<string, unknown>): OAuthProfile {
  const subject = str(user.id);
  if (!subject) throw new AppError("Invalid sign-in response");
  return { provider: "facebook", subject, email: str(user.email)?.toLowerCase() ?? null, emailVerified: false, name: str(user.name) };
}

/** X's user. Like Facebook's, the email may be missing and isn't documented as verified. */
export function profileFromX(user: Record<string, unknown>): OAuthProfile {
  const subject = str(user.id);
  if (!subject) throw new AppError("Invalid sign-in response");
  return { provider: "x", subject, email: str(user.confirmed_email)?.toLowerCase() ?? null, emailVerified: false, name: str(user.name) ?? str(user.username) };
}

async function getJson(url: string, accessToken: string, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, { headers: { authorization: `Bearer ${accessToken}`, accept: "application/json", ...headers }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res.json();
}

/** The account behind an access token, from the provider's API. */
async function profileFromApi(provider: OAuthProvider, accessToken: string): Promise<OAuthProfile> {
  type Json = Record<string, unknown>;
  switch (provider) {
    case "linkedin":
      return profileFromLinkedIn((await getJson("https://api.linkedin.com/v2/userinfo", accessToken)) as Json);
    case "github": {
      const headers = { accept: "application/vnd.github+json", "user-agent": "Logixa" };
      const [user, emails] = await Promise.all([getJson("https://api.github.com/user", accessToken, headers), getJson("https://api.github.com/user/emails", accessToken, headers)]);
      return profileFromGitHub(user as Json, Array.isArray(emails) ? emails : []);
    }
    case "facebook": {
      // Proves the call comes from this server (required when the app has "Require App Secret" on).
      const proof = createHmac("sha256", config("facebook").secret).update(accessToken).digest("hex");
      return profileFromFacebook((await getJson(`${FACEBOOK_API}/me?${new URLSearchParams({ fields: "id,name,email", appsecret_proof: proof })}`, accessToken)) as Json);
    }
    case "x": {
      const body = (await getJson("https://api.x.com/2/users/me?user.fields=confirmed_email", accessToken)) as { data?: Json };
      return profileFromX(body.data ?? {});
    }
    default:
      throw new Error(`${provider} signs in with an ID token`);
  }
}

/** `error` values that mean the user said no (the last two are LinkedIn's). */
const CANCELLED = ["access_denied", "user_cancelled_login", "user_cancelled_authorize"];

/** Checks the provider's answer against the flow cookie and swaps the code for the user's account. */
export async function finishOAuth(provider: OAuthProvider, params: URLSearchParams, flowCookie: string | undefined) {
  const flow = unseal<OAuthFlow>(flowCookie);
  const state = params.get("state");
  if (!flow || flow.provider !== provider || !state || !safeEqual(state, flow.state)) throw new OAuthError("expired", flow ?? undefined);
  const refused = params.get("error");
  if (refused) throw new OAuthError(CANCELLED.includes(refused) ? "cancelled" : "failed", flow);
  const code = params.get("code");
  if (!code) throw new OAuthError("failed", flow);
  const c = config(provider);
  const res = await fetch(c.token, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
      ...(c.basicAuth ? { authorization: `Basic ${Buffer.from(`${encodeURIComponent(c.id)}:${encodeURIComponent(c.secret)}`).toString("base64")}` } : {}),
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(provider),
      ...(c.basicAuth ? {} : { client_id: c.id, client_secret: c.secret }),
      ...(c.pkce ? { code_verifier: flow.verifier } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  // Checked by the token itself: GitHub answers a failed exchange with status 200 and an `error`.
  const body = (await res.json().catch(() => null)) as { id_token?: unknown; access_token?: unknown; error?: unknown; error_description?: unknown } | null;
  const token = c.oidc ? body?.id_token : body?.access_token;
  if (!res.ok || typeof token !== "string" || !token) {
    console.error(`[oauth] ${provider} token exchange failed`, res.status, body?.error, body?.error_description);
    throw new OAuthError("failed", flow);
  }
  try {
    return { flow, profile: c.oidc ? profileFromIdToken(provider, token, { clientId: c.id, nonce: flow.nonce }) : await profileFromApi(provider, token) };
  } catch (e) {
    console.error(`[oauth] ${provider} account could not be read`, e instanceof Error ? e.message : e);
    throw new OAuthError("failed", flow);
  }
}

// ───────── Accounts ─────────

export type OAuthOutcome = { kind: "signin"; user: User } | { kind: "linked" } | { kind: "signup" };

/**
 * Who the provider account belongs to:
 * - connecting from Settings: link it to the signed-in user;
 * - already linked: that user;
 * - a user with the same email: link and sign in, but only if the provider verified the email
 *   (otherwise anyone could claim an address on a provider and take over the account);
 * - nobody: the registration form, pre-filled.
 */
export async function resolveOAuthAccount(profile: OAuthProfile, flow: OAuthFlow): Promise<OAuthOutcome> {
  const { provider, subject } = profile;
  const identity = await db.authIdentity.findUnique({ where: { provider_subject: { provider, subject } }, include: { user: true } });

  if (flow.intent === "link") {
    if (!flow.userId) throw new OAuthError("expired", flow);
    if (identity) {
      if (identity.userId !== flow.userId) throw new OAuthError("linked_elsewhere", flow);
      return { kind: "linked" };
    }
    if (await db.authIdentity.findUnique({ where: { userId_provider: { userId: flow.userId, provider } } })) throw new OAuthError("other_account", flow);
    await db.authIdentity.create({ data: { userId: flow.userId, provider, subject, email: profile.email } });
    await audit({ actorId: flow.userId, action: "user.identity_linked", entityType: "User", entityId: flow.userId, meta: { provider } });
    return { kind: "linked" };
  }

  if (identity) {
    let user = identity.user;
    if (!user.emailVerifiedAt && profile.emailVerified && profile.email === user.email) user = await db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    await db.authIdentity.update({ where: { id: identity.id }, data: { lastUsedAt: new Date() } });
    return { kind: "signin", user };
  }

  const existing = profile.email ? await db.user.findUnique({ where: { email: profile.email } }) : null;
  if (existing) {
    if (isAdminRole(existing.role)) throw new OAuthError("admin_portal", flow); // never linked to an administrator by email
    if (!profile.emailVerified) throw new OAuthError("unverified", flow);
    // Nobody had proved they own this address until now. Whoever created the account may not be
    // its owner (account pre-hijacking), so the password and sign-in methods they set are removed
    // and the owner, signed in through the provider, can set their own.
    const claimed = !existing.emailVerifiedAt;
    if (!claimed && (await db.authIdentity.findUnique({ where: { userId_provider: { userId: existing.id, provider } } }))) throw new OAuthError("other_account", flow);
    const user = await db.$transaction(async (tx) => {
      if (claimed) {
        await tx.authIdentity.deleteMany({ where: { userId: existing.id } });
        await tx.session.deleteMany({ where: { userId: existing.id } });
      }
      await tx.authIdentity.create({ data: { userId: existing.id, provider, subject, email: profile.email, lastUsedAt: new Date() } });
      await audit({ actorId: existing.id, action: "user.identity_linked", entityType: "User", entityId: existing.id, meta: { provider, by: "verified_email", ...(claimed ? { credentialsReset: true } : {}) } }, tx);
      return claimed
        ? tx.user.update({ where: { id: existing.id }, data: { emailVerifiedAt: new Date(), passwordHash: null, mfaSecret: null, mfaEnabledAt: null, mfaRecoveryHashes: [] } })
        : existing;
    });
    return { kind: "signin", user };
  }
  return { kind: "signup" };
}

/**
 * Signs a provider user in: a session, or a two-factor challenge when they use an authenticator app.
 * `type`: the kind of account of the sign-in or sign-up page it started from; another kind is refused.
 */
export async function oauthSignIn(user: User, provider: OAuthProvider, meta: { ip?: string; userAgent?: string } = {}, type?: string) {
  if (user.status === "SUSPENDED") throw new OAuthError("suspended");
  // Administrators sign in only with their email and password, at /admin.
  if (isAdminRole(user.role)) throw new OAuthError("admin_portal");
  const page = accountType(type);
  if (page && user.role !== page) throw new OAuthError(`wrong_portal_${user.role.toLowerCase() as "student" | "company" | "college"}`);
  if (!user.emailVerifiedAt) throw new OAuthError("verify_email");
  if (user.mfaEnabledAt) return { token: null, mfaChallenge: issueMfaChallenge(user.id) };
  return { token: await startSession(user.id, meta, provider), mfaChallenge: null };
}

/** Disconnects a provider, unless it is the only way left to sign in. */
export async function unlinkIdentity(userId: string, provider: OAuthProvider) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { identities: true } });
  if (!u.identities.some((i) => i.provider === provider)) return;
  if (!u.passwordHash && u.identities.length <= 1) throw new AppError(`Set a password first, so you can still sign in without ${PROVIDER_LABEL[provider]}.`);
  await db.authIdentity.deleteMany({ where: { userId, provider } });
  await audit({ actorId: userId, action: "user.identity_unlinked", entityType: "User", entityId: userId, meta: { provider } });
}

/** A provider account waiting for the registration form (the signup cookie). */
export type PendingSignup = Pick<OAuthProfile, "provider" | "subject" | "email" | "emailVerified" | "name">;
