import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/student", "/company", "/college", "/admin", "/onboarding"];

/**
 * Cheap edge gate: bounce requests without any session cookie away from portal routes.
 * Real authentication + authorization happens server-side in layouts and every service call.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  const hasSession =
    req.cookies.has("jobos_session") || req.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  if (!hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|api/files).*)"] };
