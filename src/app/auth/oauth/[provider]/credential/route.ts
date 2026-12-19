import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { randomToken } from "@/lib/crypto";
import { accountType } from "@/lib/auth/portal-paths";
import { FLOW_COOKIE, OAuthError, enabledProviders, seal, unseal, type OAuthFlow } from "@/lib/auth/oauth";
import { verifyGoogleIdToken } from "@/lib/auth/google-id";
import { completeOAuth, oauthFailure } from "@/lib/auth/oauth-complete";

/**
 * Google's in-page sign-in (the "Sign in with Google" button inside the sign-in panel), for signing in
 * and signing up. GET: the client id and a nonce for this try, which goes in the flow cookie. POST
 * { credential }: the ID token Google gave the page; answers with the same PopupMessage a popup would.
 * Connecting an account from Settings still goes through the redirect flow.
 */
const secure = process.env.NODE_ENV === "production";
const available = (provider: string) => provider === "google" && enabledProviders().includes("google");

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!available(provider)) return NextResponse.json({ error: "unavailable" }, { status: 404 });
  const q = new URL(req.url).searchParams;
  const next = q.get("next");
  const flow: OAuthFlow = {
    provider: "google",
    state: randomToken(16),
    verifier: randomToken(32),
    nonce: randomToken(16),
    intent: q.get("intent") === "register" ? "register" : "login",
    next: next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : undefined,
    type: accountType(q.get("type")),
  };
  const res = NextResponse.json({ clientId: env.googleClientId, nonce: flow.nonce }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(FLOW_COOKIE, seal(flow, 600), { httpOnly: true, secure, sameSite: "lax", path: "/auth/oauth", maxAge: 600 });
  return res;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!available(provider)) return NextResponse.json({ error: "unavailable" }, { status: 404 });
  // Only this site's own pages may hand in a token.
  if (req.headers.get("origin") !== new URL(env.appUrl).origin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const store = await cookies();
  const flow = unseal<OAuthFlow>(store.get(FLOW_COOKIE)?.value) ?? undefined;
  store.set(FLOW_COOKIE, "", { path: "/auth/oauth", maxAge: 0 }); // single use
  const body = (await req.json().catch(() => null)) as { credential?: unknown } | null;
  try {
    if (!flow || flow.provider !== "google" || typeof body?.credential !== "string") return NextResponse.json(oauthFailure(new OAuthError("expired", flow), provider, flow).message);
    const profile = await verifyGoogleIdToken(body.credential, { clientId: env.googleClientId, nonce: flow.nonce });
    return NextResponse.json((await completeOAuth(profile, flow)).message);
  } catch (e) {
    return NextResponse.json(oauthFailure(e, provider, flow).message);
  }
}
