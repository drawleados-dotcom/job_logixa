import type { Metadata } from "next";
import { env } from "@/lib/env";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { DemoQuickLogin } from "@/components/app/demo-login";
import { LoginForm } from "../login/form";
import { redirectIfSignedInAs } from "@/lib/auth/signed-in";
import { SignedInNotice } from "@/components/auth/signed-in-notice";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

/**
 * The sign-in for Super Admins and Platform Admins, shown at /admin to visitors who aren't signed in
 * (middleware.ts). Email and password only; the /login page refuses administrator accounts.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const sp = await searchParams;
  const next = sp.next === "/admin" || sp.next?.startsWith("/admin/") || sp.next?.startsWith("/admin?") ? sp.next : undefined;
  const signedIn = await redirectIfSignedInAs("ADMIN", next);
  return (
    <div className="space-y-6">
      {signedIn && <SignedInNotice actor={signedIn} action="sign in" />}
      {env.demoLoginEnabled && <DemoQuickLogin accounts={DEMO_ACCOUNTS.filter((a) => a.group === "Admin")} focus="Admin" next={next} />}
      <LoginForm admin next={next} providers={[]} notice={sp.reset ? "Password updated — sign in with your new password." : undefined} />
    </div>
  );
}
