import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { env } from "../env";

/**
 * Supabase Auth adapter (AUTH_PROVIDER=supabase).
 * Supabase owns credentials, email verification and password reset emails; Logixa keeps
 * its own User row (linked by externalAuthId) for roles, tenancy and authorization.
 * Requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
 */
export async function supabaseServer() {
  if (!env.supabaseUrl || !env.supabaseAnonKey) throw new Error("AUTH_PROVIDER=supabase but NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are not set");
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component – middleware refreshes the session instead.
        }
      },
    },
  });
}

export async function supabaseUserId() {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}
