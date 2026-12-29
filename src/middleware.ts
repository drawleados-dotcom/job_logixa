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
    const url = req.nextUrl.clone();
    // The administrators' sign-in is /admin itself (the page lives at /admin-login).
    if (pathname === "/admin") {
      url.pathname = "/admin-login";
      return NextResponse.rewrite(url);
    }
    url.pathname = pathname.startsWith("/admin/") ? "/admin" : "/login";
    url.search = `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

// /demo-old was the previous version, now removed; next.config.ts sends it to the home page.
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|api/files|demo-old).*)"] };
