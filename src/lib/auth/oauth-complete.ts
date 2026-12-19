import { cookies } from "next/headers";
import { requestMeta, setSessionCookie } from "./current";
import { signInPath, signUpPath } from "./portal-paths";
import { landingPath } from "../redirects";
import {
  MFA_COOKIE, OAuthError, SIGNUP_COOKIE, SIGNUP_TTL_S, oauthSignIn, resolveOAuthAccount, seal,
  type OAuthFlow, type OAuthProfile, type PendingSignup, type PopupMessage,
} from "./oauth";

const secure = process.env.NODE_ENV === "production";
const withParams = (path: string, extra: Record<string, string>) => `${path}${path.includes("?") ? "&" : "?"}${new URLSearchParams(extra)}`;

/** Where a provider sign-in ends: the page to go to, and what a popup or the in-page sign-in tells the page instead. */
export type OAuthEnd = { path: string; message: PopupMessage };

/**
 * After the provider vouched for the account (redirect callback, or Google's in-page sign-in): connect it,
 * hold it for the registration form, or sign in (a session, or the two-factor step). Sets the cookies.
 */
export async function completeOAuth(profile: OAuthProfile, flow: OAuthFlow): Promise<OAuthEnd> {
  const { provider } = profile;
  const store = await cookies();
  const outcome = await resolveOAuthAccount(profile, flow);

  if (outcome.kind === "linked") {
    const path = withParams(flow.next ?? "/", { connected: provider });
    return { path, message: { to: path } };
  }

  if (outcome.kind === "signup") {
    const { subject, email, emailVerified, name } = profile;
    const pending: PendingSignup = { provider, subject, email, emailVerified, name };
    store.set(SIGNUP_COOKIE, seal(pending, SIGNUP_TTL_S), { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SIGNUP_TTL_S });
    const path = signUpPath(flow.type, { with: provider });
    // From the sign-up form: it stays open with the account connected.
    return { path, message: flow.intent === "register" ? { connected: { provider, email, emailVerified, name } } : { to: path } };
  }

  const { token, mfaChallenge } = await oauthSignIn(outcome.user, provider, await requestMeta(), flow.type);
  if (mfaChallenge) {
    store.set(MFA_COOKIE, mfaChallenge, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 5 * 60 });
    const path = signInPath(flow.type, { mfa: "1", next: flow.next });
    return { path, message: { to: path } };
  }
  await setSessionCookie(token!);
  const path = landingPath(outcome.user, flow.next);
  return { path, message: { to: path } };
}

/** A provider sign-in that failed: the page that says why (the sign-up form shows it without reloading). */
export function oauthFailure(e: unknown, provider: string, flow: OAuthFlow | undefined): OAuthEnd {
  const code = e instanceof OAuthError ? e.code : "failed";
  if (!(e instanceof OAuthError)) console.error(`[oauth] ${provider} sign-in failed`, e);
  flow ??= e instanceof OAuthError ? e.flow : undefined;
  const told = { oauth_error: code, provider };
  const path = flow?.intent === "link" ? withParams(flow.next ?? "/", told) : flow?.intent === "register" ? signUpPath(flow.type, told) : signInPath(flow?.type, told);
  return { path, message: flow?.intent === "register" ? { error: { code, provider } } : { to: path } };
}
