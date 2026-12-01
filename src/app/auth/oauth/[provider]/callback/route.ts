import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { requestMeta, setSessionCookie } from "@/lib/auth/current";
import { landingPath } from "@/lib/redirects";
import {
  FLOW_COOKIE, MFA_COOKIE, OAuthError, SIGNUP_COOKIE, finishOAuth, isOAuthProvider, oauthSignIn, resolveOAuthAccount, seal,
  type OAuthFlow, type PendingSignup,
} from "@/lib/auth/oauth";

const secure = process.env.NODE_ENV === "production";

/** Google / Microsoft send the user back here with a code: sign in, connect, or continue to registration. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!isOAuthProvider(provider)) return NextResponse.redirect(new URL("/login", env.appUrl));
  const store = await cookies();
  const flowCookie = store.get(FLOW_COOKIE)?.value;
  store.set(FLOW_COOKIE, "", { path: "/auth/oauth", maxAge: 0 }); // single use
  const to = (path: string) => NextResponse.redirect(new URL(path, env.appUrl));
  const withParams = (path: string, extra: Record<string, string>) => `${path}${path.includes("?") ? "&" : "?"}${new URLSearchParams(extra)}`;
  let flow: OAuthFlow | undefined;

  try {
    const result = await finishOAuth(provider, new URL(req.url).searchParams, flowCookie);
    flow = result.flow;
    const outcome = await resolveOAuthAccount(result.profile, flow);

    if (outcome.kind === "linked") return to(withParams(flow.next ?? "/", { connected: provider }));

    if (outcome.kind === "signup") {
      const { subject, email, emailVerified, name } = result.profile;
      const pending: PendingSignup = { provider, subject, email, emailVerified, name };
      store.set(SIGNUP_COOKIE, seal(pending, 30 * 60), { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 30 * 60 });
      return to(withParams("/register", { with: provider, ...(flow.type ? { type: flow.type } : {}) }));
    }

    const { token, mfaChallenge } = await oauthSignIn(outcome.user, provider, await requestMeta());
    if (mfaChallenge) {
      store.set(MFA_COOKIE, mfaChallenge, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 5 * 60 });
      return to(withParams("/login", { mfa: "1", ...(flow.next ? { next: flow.next } : {}) }));
    }
    await setSessionCookie(token!);
    return to(landingPath(outcome.user, flow.next));
  } catch (e) {
    const code = e instanceof OAuthError ? e.code : "failed";
    if (!(e instanceof OAuthError)) console.error(`[oauth] ${provider} callback failed`, e);
    flow ??= e instanceof OAuthError ? e.flow : undefined;
    const page = flow?.intent === "link" ? flow.next ?? "/" : flow?.intent === "register" ? "/register" : "/login";
    return to(withParams(page, { oauth_error: code, provider }));
  }
}
