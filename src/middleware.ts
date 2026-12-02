import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "./lib/auth/cookie";

const PROTECTED = ["/student", "/company", "/college", "/admin", "/onboarding"];

/**
 * Cheap edge gate: bounce requests without any session cookie away from portal routes.
 * Real authentication + authorization happens server-side in layouts and every service call.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  const hasSession =
    req.cookies.has(SESSION_COOKIE) || req.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  if (!hasSession) {
    // This app runs behind the main app's proxy, so the host it sees (app-old:3000) is not the one
    // the browser uses: the proxy passes that one in X-Forwarded-Host (and nginx the scheme).
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
    const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || req.nextUrl.protocol.replace(":", "");
    const url = new URL(`${proto}://${host}${req.nextUrl.basePath}/login`);
    url.searchParams.set("next", pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|api/files).*)"] };
