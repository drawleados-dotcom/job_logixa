import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

/** Supabase email-confirmation / password-recovery redirect target (AUTH_PROVIDER=supabase). */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/login?verified=1";
  if (env.authProvider !== "supabase" || !code) return NextResponse.redirect(new URL("/login", env.appUrl));
  const { supabaseServer } = await import("@/lib/auth/supabase");
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/login", env.appUrl));
  await db.user.updateMany({ where: { externalAuthId: data.user.id, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } });
  return NextResponse.redirect(new URL(next.startsWith("/") ? next : "/login", env.appUrl));
}
