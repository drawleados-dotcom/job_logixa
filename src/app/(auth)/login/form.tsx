"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { signUpPath, type AccountType } from "@/lib/auth/portal-paths";
import { loginSchema, mfaCodeSchema } from "@/lib/validation/auth";
import { loginAction, mfaLoginAction, resendVerificationAction } from "@/server/actions/auth";
import { useActionForm, FInput } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import type { ProviderId } from "@/components/auth/provider-buttons";
import { ProviderButtons } from "@/components/auth/provider-popup";

const TITLE = { STUDENT: "Student sign in", COMPANY: "Corporate sign in", COLLEGE: "College sign in" } as const;

/** `type`: whose sign-in this is. `admin`: the administrators' sign-in at /admin instead (email and password only, no sign-up). */
export function LoginForm({ notice, error, type = "STUDENT", next, providers, initialChallenge, admin }: {
  notice?: string; error?: string; type?: AccountType; next?: string; providers: ProviderId[]; initialChallenge?: string; admin?: boolean;
}) {
  const router = useRouter();
  const [unverified, setUnverified] = React.useState<string | null>(null);
  const [challenge, setChallenge] = React.useState<string | null>(initialChallenge ?? null);
  const { form, onSubmit, pending } = useActionForm(
    loginSchema,
    async (v) => {
      const r = await loginAction(v, next, admin ? "admin" : type); // each page signs in its own kind of account only
      if (!r.ok && r.code === "EMAIL_NOT_VERIFIED") setUnverified(v.email);
      return r;
    },
    { onSuccess: (d) => (d.mfaRequired ? setChallenge(d.challenge) : router.push(d.redirectTo!)), refresh: false },
  );
  if (challenge) return <MfaStep challenge={challenge} next={next} onCancel={() => setChallenge(null)} />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{admin ? "Admin sign in" : TITLE[type]}</h1>
        <p className="text-sm text-muted-foreground">{admin ? "For Grad2Prof Super Admins and Platform Admins" : "Or sign in with your email and password"}</p>
      </div>
      {notice && <div className="rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-success">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FInput form={form} name="email" label="Email" type="email" autoComplete="email" />
        <FInput form={form} name="password" label="Password" type="password" autoComplete="current-password" />
        <div className="flex justify-end"><Link href={`/forgot-password?as=${admin ? "admin" : type.toLowerCase()}`} className="text-sm text-primary hover:underline">Forgot password?</Link></div>
        <Button type="submit" className="w-full" loading={pending}>Sign in</Button>
      </form>
      {unverified && (
        <div className="rounded-xl border bg-muted/50 p-3 text-sm">
          Your email isn&apos;t verified yet.{" "}
          <button className="font-medium text-primary hover:underline" onClick={async () => {
            const r = await resendVerificationAction(unverified);
            if (r.ok) { toast.success(r.message); if (r.data.devVerifyUrl) window.location.href = r.data.devVerifyUrl; } else toast.error(r.error);
          }}>Resend verification email</button>
        </div>
      )}
      {!admin && <ProviderButtons providers={providers} placement="after" href={(p) => `/auth/oauth/${p}?type=${type}${next ? `&next=${encodeURIComponent(next)}` : ""}`} />}
      {!admin && <p className="text-center text-sm text-muted-foreground">New to Grad2Prof? <Link href={signUpPath(type)} className="font-medium text-primary hover:underline">Create an account</Link></p>}
    </div>
  );
}

/** Second step for accounts with two-factor authentication. */
function MfaStep({ challenge, next, onCancel }: { challenge: string; next?: string; onCancel: () => void }) {
  const router = useRouter();
  const { form, onSubmit, pending } = useActionForm(mfaCodeSchema, (v) => mfaLoginAction(challenge, v.code, next), { onSuccess: (d) => router.push(d.redirectTo), refresh: false });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Two-factor authentication</h1>
        <p className="text-sm text-muted-foreground">Enter the 6-digit code from your authenticator app, or one of your recovery codes.</p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FInput form={form} name="code" label="Authentication code" inputMode="numeric" autoComplete="one-time-code" autoFocus />
        <Button type="submit" className="w-full" loading={pending}>Verify and sign in</Button>
      </form>
      <button type="button" onClick={onCancel} className="w-full text-center text-sm text-muted-foreground hover:text-foreground">← Use a different account</button>
    </div>
  );
}
