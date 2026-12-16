import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { getActor } from "@/lib/auth/current";
import { accountType, signInPath } from "@/lib/auth/portal-paths";
import { isAdminRole } from "@/lib/permissions";
import { FLOW_COOKIE, enabledProviders, isOAuthProvider, startOAuth, type OAuthIntent } from "@/lib/auth/oauth";

/**
 * Sends the user to the provider (Google, GitHub…). `intent`: login (default), register (from the
 * sign-up page) or link (a signed-in user connecting an account in Settings).
 * `type`: the kind of account the sign-in or sign-up page is for, so the user comes back to the same one.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const q = new URL(req.url).searchParams;
  if (!isOAuthProvider(provider) || !enabledProviders().includes(provider)) return NextResponse.redirect(new URL(signInPath(q.get("type")), env.appUrl));
  const intent: OAuthIntent = q.get("intent") === "register" ? "register" : q.get("intent") === "link" ? "link" : "login";
  let userId: string | undefined;
  if (intent === "link") {
    const actor = await getActor();
    if (!actor) return NextResponse.redirect(new URL(signInPath(q.get("type")), env.appUrl));
    if (isAdminRole(actor.role)) return NextResponse.redirect(new URL("/admin", env.appUrl)); // administrators sign in with a password only
    userId = actor.id;
  }
  const next = q.get("next");
  const popup = q.get("popup"); // opened in a popup window: the id the page that opened it listens for
  const { url, cookie } = startOAuth(provider, {
    intent,
    userId,
    popup: popup && /^[A-Za-z0-9_-]{8,64}$/.test(popup) ? popup : undefined,
    next: next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : undefined,
    type: accountType(q.get("type")),
  });
  const res = NextResponse.redirect(url);
  res.cookies.set(FLOW_COOKIE, cookie, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/auth/oauth", maxAge: 600 });
  return res;
}
