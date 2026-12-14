import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LoginForm } from "./form";
import { env } from "@/lib/env";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { DemoQuickLogin } from "@/components/app/demo-login";
import { MFA_COOKIE, enabledProviders } from "@/lib/auth/oauth";
import { providerErrorMessage } from "@/components/auth/provider-buttons";

export const metadata: Metadata = { title: "Sign in" };

const AS = { student: "Student", company: "Company", college: "College" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ verified?: string; reset?: string; as?: string; next?: string; mfa?: string; oauth_error?: string; provider?: string }> }) {
  const sp = await searchParams;
  const as = sp.as && sp.as in AS ? (sp.as as keyof typeof AS) : undefined;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  // After a social sign-in, accounts with two-factor authentication still enter a code.
  const challenge = sp.mfa ? (await cookies()).get(MFA_COOKIE)?.value : undefined;
  return (
    <div className="space-y-6">
      {next?.startsWith("/student/jobs/") && <div className="rounded-2xl border border-primary/30 bg-primary/5 p-3 text-sm">Sign in as a <b>student</b> to apply — you&apos;ll go straight back to the job.</div>}
      {env.demoLoginEnabled && <DemoQuickLogin accounts={DEMO_ACCOUNTS.filter((a) => a.group !== "Admin")} focus={as ? AS[as] : undefined} next={next} />}
      <LoginForm
        as={as}
        next={next}
        providers={enabledProviders()}
        initialChallenge={challenge}
        error={providerErrorMessage(sp.oauth_error, sp.provider) ?? undefined}
        notice={sp.verified ? "Email verified — you can sign in now." : sp.reset ? "Password updated — sign in with your new password." : undefined}
      />
    </div>
  );
}
