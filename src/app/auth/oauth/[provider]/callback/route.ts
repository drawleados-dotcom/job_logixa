import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { requestMeta, setSessionCookie } from "@/lib/auth/current";
import { signInPath, signUpPath } from "@/lib/auth/portal-paths";
import { landingPath } from "@/lib/redirects";
import {
  FLOW_COOKIE, MFA_COOKIE, OAuthError, SIGNUP_COOKIE, SIGNUP_TTL_S, finishOAuth, isOAuthProvider, oauthSignIn, resolveOAuthAccount, seal,
  type OAuthFlow, type PendingSignup, type PopupMessage,
} from "@/lib/auth/oauth";

const secure = process.env.NODE_ENV === "production";

/**
 * The provider sends the user back here with a code: sign in, connect, or continue to registration.
 * Started from a popup (flow.popup): answers the page that opened it instead of redirecting (see `popupReply`).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!isOAuthProvider(provider)) return NextResponse.redirect(new URL(signInPath(), env.appUrl));
  const store = await cookies();
  const flowCookie = store.get(FLOW_COOKIE)?.value;
  store.set(FLOW_COOKIE, "", { path: "/auth/oauth", maxAge: 0 }); // single use
  const withParams = (path: string, extra: Record<string, string>) => `${path}${path.includes("?") ? "&" : "?"}${new URLSearchParams(extra)}`;
  let flow: OAuthFlow | undefined;
  /** Go to `path`; in a popup, the page that opened it goes there (or gets `message` instead). */
  const done = (path: string, message: PopupMessage = { to: path }) =>
    flow?.popup ? popupReply(flow.popup, message, path) : NextResponse.redirect(new URL(path, env.appUrl));

  try {
    const result = await finishOAuth(provider, new URL(req.url).searchParams, flowCookie);
    flow = result.flow;
    const outcome = await resolveOAuthAccount(result.profile, flow);

    if (outcome.kind === "linked") return done(withParams(flow.next ?? "/", { connected: provider }));

    if (outcome.kind === "signup") {
      const { subject, email, emailVerified, name } = result.profile;
      const pending: PendingSignup = { provider, subject, email, emailVerified, name };
      store.set(SIGNUP_COOKIE, seal(pending, SIGNUP_TTL_S), { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SIGNUP_TTL_S });
      const page = signUpPath(flow.type, { with: provider });
      // From the sign-up form: it stays open with the account connected.
      return done(page, flow.intent === "register" ? { connected: { provider, email, emailVerified, name } } : { to: page });
    }

    const { token, mfaChallenge } = await oauthSignIn(outcome.user, provider, await requestMeta(), flow.type);
    if (mfaChallenge) {
      store.set(MFA_COOKIE, mfaChallenge, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 5 * 60 });
      return done(signInPath(flow.type, { mfa: "1", next: flow.next }));
    }
    await setSessionCookie(token!);
    return done(landingPath(outcome.user, flow.next));
  } catch (e) {
    const code = e instanceof OAuthError ? e.code : "failed";
    if (!(e instanceof OAuthError)) console.error(`[oauth] ${provider} callback failed`, e);
    flow ??= e instanceof OAuthError ? e.flow : undefined;
    const told = { oauth_error: code, provider };
    const page = flow?.intent === "link" ? withParams(flow.next ?? "/", told) : flow?.intent === "register" ? signUpPath(flow.type, told) : signInPath(flow?.type, told);
    // The sign-up form shows the message without reloading, so nothing typed is lost.
    return done(page, flow?.intent === "register" ? { error: { code, provider } } : { to: page });
  }
}

/**
 * The popup's last page: tells the page that opened it how sign-in ended, then closes. Both a
 * BroadcastChannel and window.opener carry the message: Google's pages can cut the popup off from
 * its opener (Cross-Origin-Opener-Policy). If the window can't close, it goes to `fallback` itself.
 */
function popupReply(id: string, message: PopupMessage, fallback: string) {
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Logixa</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;font:15px/1.5 system-ui,sans-serif;color:#fff;text-align:center;background:linear-gradient(90deg,hsl(223 90% 24%) 45%,hsl(220 97% 30%) 80%,hsl(173 97% 30%))">
<div><p style="margin:0;font-size:20px;font-weight:600">All done</p><p style="margin:6px 0 0;opacity:.8">Taking you back. You can close this window.</p></div>
<script>
(function () {
  var data = Object.assign({ source: "logixa-oauth", id: ${json(id)} }, ${json(message)});
  try { var bc = new BroadcastChannel("logixa-oauth"); bc.postMessage(data); bc.close(); } catch (e) {}
  try { if (window.opener) window.opener.postMessage(data, location.origin); } catch (e) {}
  window.close();
  setTimeout(function () { location.replace(${json(fallback)}); }, 800);
})();
</script>
</body></html>`;
  return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
