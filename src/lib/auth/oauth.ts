import { createHash } from "node:crypto";
import type { User } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { hmac, randomToken, safeEqual } from "../crypto";
import { AppError } from "../errors";
import { audit } from "../audit";
import { issueMfaChallenge } from "./mfa";
import { startSession } from "./service";

/**
 * "Continue with Google / Microsoft": OpenID Connect authorization-code flow with PKCE, state and
 * nonce. Logixa keeps its own users and sessions; a provider account is linked to a user as an
 * AuthIdentity. Only used with local auth (AUTH_PROVIDER=local).
 *
 * Redirect URIs to register with the providers: {APP_URL}/auth/oauth/google/callback and
 * {APP_URL}/auth/oauth/microsoft/callback.
 */

export const OAUTH_PROVIDERS = ["google", "microsoft"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];
export const PROVIDER_LABEL: Record<OAuthProvider, string> = { google: "Google", microsoft: "Microsoft" };
export const isOAuthProvider = (v: unknown): v is OAuthProvider => OAUTH_PROVIDERS.includes(v as OAuthProvider);

/** Microsoft's tenant for personal accounts (outlook.com, hotmail.com, live.com); Microsoft verifies their addresses. */
const MS_CONSUMER_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";

const client = (p: OAuthProvider) =>
  p === "google" ? { id: env.googleClientId, secret: env.googleClientSecret } : { id: env.microsoftClientId, secret: env.microsoftClientSecret };

const endpoints = (p: OAuthProvider) =>
  p === "google"
    ? { authorize: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token" }
    : {
      authorize: `https://login.microsoftonline.com/${env.microsoftTenant}/oauth2/v2.0/authorize`,
      token: `https://login.microsoftonline.com/${env.microsoftTenant}/oauth2/v2.0/token`,
    };

export const redirectUri = (p: OAuthProvider) => `${env.appUrl}/auth/oauth/${p}/callback`;

/** Providers set up on this server (both client id and secret in the environment). */
export function enabledProviders(): OAuthProvider[] {
  if (env.authProvider !== "local") return [];
  return OAUTH_PROVIDERS.filter((p) => client(p).id && client(p).secret);
}

// ───────── Signed, expiring cookie values ─────────

export const FLOW_COOKIE = "logixa_oauth"; // state, PKCE verifier and nonce while the user is at the provider
export const SIGNUP_COOKIE = "logixa_oauth_signup"; // a provider account waiting for the registration form
/** How long a connected provider account waits for the registration form: long enough for the three-step student form. */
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
export type OAuthErrorCode = "expired" | "cancelled" | "failed" | "unverified" | "linked_elsewhere" | "other_account" | "suspended" | "verify_email";
export class OAuthError extends Error {
  constructor(public code: OAuthErrorCode, public flow?: OAuthFlow) { super(code); }
}

export function startOAuth(provider: OAuthProvider, opts: Pick<OAuthFlow, "intent" | "next" | "type" | "userId" | "popup">) {
  const flow: OAuthFlow = { provider, state: randomToken(16), verifier: randomToken(32), nonce: randomToken(16), ...opts };
  const url = new URL(endpoints(provider).authorize);
  url.search = new URLSearchParams({
    client_id: client(provider).id,
    redirect_uri: redirectUri(provider),
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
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

/** Checks the provider's answer against the flow cookie and swaps the code for the user's ID token. */
export async function finishOAuth(provider: OAuthProvider, params: URLSearchParams, flowCookie: string | undefined) {
  const flow = unseal<OAuthFlow>(flowCookie);
  const state = params.get("state");
  if (!flow || flow.provider !== provider || !state || !safeEqual(state, flow.state)) throw new OAuthError("expired", flow ?? undefined);
  if (params.get("error")) throw new OAuthError(params.get("error") === "access_denied" ? "cancelled" : "failed", flow);
  const code = params.get("code");
  if (!code) throw new OAuthError("failed", flow);
  const { id, secret } = client(provider);
  const res = await fetch(endpoints(provider).token, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri(provider), client_id: id, client_secret: secret, code_verifier: flow.verifier }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => null)) as { id_token?: unknown; error?: unknown; error_description?: unknown } | null;
  if (!res.ok || typeof body?.id_token !== "string") {
    console.error(`[oauth] ${provider} token exchange failed`, res.status, body?.error, body?.error_description);
    throw new OAuthError("failed", flow);
  }
  try {
    return { flow, profile: profileFromIdToken(provider, body.id_token, { clientId: id, nonce: flow.nonce }) };
  } catch {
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

/** Signs a provider user in: a session, or a two-factor challenge when they use an authenticator app. */
export async function oauthSignIn(user: User, provider: OAuthProvider, meta: { ip?: string; userAgent?: string } = {}) {
  if (user.status === "SUSPENDED") throw new OAuthError("suspended");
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
