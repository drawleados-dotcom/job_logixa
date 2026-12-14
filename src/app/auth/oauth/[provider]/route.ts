import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { getActor } from "@/lib/auth/current";
import { isAdminRole } from "@/lib/permissions";
import { FLOW_COOKIE, enabledProviders, isOAuthProvider, startOAuth, type OAuthIntent } from "@/lib/auth/oauth";

/**
 * Sends the user to the provider (Google, GitHub…). `intent`: login (default), register (from the sign-up page,
 * with the chosen account `type`) or link (a signed-in user connecting an account in Settings).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const q = new URL(req.url).searchParams;
  if (!isOAuthProvider(provider) || !enabledProviders().includes(provider)) return NextResponse.redirect(new URL("/login", env.appUrl));
  const intent: OAuthIntent = q.get("intent") === "register" ? "register" : q.get("intent") === "link" ? "link" : "login";
  let userId: string | undefined;
  if (intent === "link") {
    const actor = await getActor();
    if (!actor) return NextResponse.redirect(new URL("/login", env.appUrl));
    if (isAdminRole(actor.role)) return NextResponse.redirect(new URL("/admin", env.appUrl)); // administrators sign in with a password only
    userId = actor.id;
  }
  const next = q.get("next");
  const type = q.get("type");
  const popup = q.get("popup"); // opened in a popup window: the id the page that opened it listens for
  const { url, cookie } = startOAuth(provider, {
    intent,
    userId,
    popup: popup && /^[A-Za-z0-9_-]{8,64}$/.test(popup) ? popup : undefined,
    next: next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : undefined,
    type: type === "STUDENT" || type === "COMPANY" || type === "COLLEGE" ? type : undefined,
  });
  const res = NextResponse.redirect(url);
  res.cookies.set(FLOW_COOKIE, cookie, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/auth/oauth", maxAge: 600 });
  return res;
}
