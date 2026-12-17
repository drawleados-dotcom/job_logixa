import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LoginForm } from "./form";
import { accountType, accountTypeOfPath } from "@/lib/auth/portal-paths";
import { env } from "@/lib/env";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { DemoQuickLogin } from "@/components/app/demo-login";
import { MFA_COOKIE, enabledProviders } from "@/lib/auth/oauth";
import { providerErrorMessage } from "@/components/auth/provider-buttons";
import { redirectIfSignedInAs } from "@/lib/auth/signed-in";
import { SignedInNotice } from "@/components/auth/signed-in-notice";
import { phoneLoginAvailable } from "@/lib/auth/phone-login";

export const metadata: Metadata = { title: "Sign in" };

const DEMO_GROUP = { STUDENT: "Student", COMPANY: "Company", COLLEGE: "College" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ verified?: string; reset?: string; as?: string; next?: string; mfa?: string; oauth_error?: string; provider?: string }> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  // One kind of account per page: the one asked for, or the portal they were on their way to; otherwise students.
  const type = accountType(sp.as) ?? accountTypeOfPath(next) ?? "STUDENT";
  // Signed in already: their own sign-in opens their portal; another kind's stays open to switch accounts.
  // A bare /login (no ?as= or portal in next) counts as their own.
  const signedIn = await redirectIfSignedInAs(accountType(sp.as) ?? accountTypeOfPath(next) ?? "ANY", next);
  // After a social sign-in, accounts with two-factor authentication still enter a code.
  const challenge = sp.mfa ? (await cookies()).get(MFA_COOKIE)?.value : undefined;
  // "Login with phone" (an SMS code): built-in sign-in only, and only where an SMS gateway is set up.
  const phoneLogin = env.authProvider === "local" && phoneLoginAvailable();
  return (
    <div className="space-y-6">
      {signedIn && <SignedInNotice actor={signedIn} action="sign in" />}
      {next?.startsWith("/student/jobs/") && <div className="rounded-2xl border border-primary/30 bg-primary/5 p-3 text-sm">Sign in as a <b>student</b> to apply — you&apos;ll go straight back to the job.</div>}
      {env.demoLoginEnabled && <DemoQuickLogin accounts={DEMO_ACCOUNTS.filter((a) => a.group !== "Admin")} focus={DEMO_GROUP[type]} next={next} />}
      <LoginForm
        key={type}
        type={type}
        next={next}
        providers={enabledProviders()}
        phoneLogin={phoneLogin}
        initialChallenge={challenge}
        error={providerErrorMessage(sp.oauth_error, sp.provider) ?? undefined}
        notice={sp.verified ? "Email verified — you can sign in now." : sp.reset ? "Password updated — sign in with your new password." : undefined}
      />
    </div>
  );
}
