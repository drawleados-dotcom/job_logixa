"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { loginSchema } from "@/lib/validation/auth";
import { loginAction } from "@/server/actions/auth";
import { MfaStep, ResendVerification } from "@/app/(auth)/login/form";
import { useActionForm, Field } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CARD = "rounded-[1.75rem] border border-primary/20 bg-[#ebf0ff] p-5 shadow-[0_14px_30px_-14px_rgba(15,23,42,0.28)] sm:p-[30px]";
const ICON = "pointer-events-none absolute left-4 top-4 z-10 h-5 w-5 text-foreground/80";
const INPUT = "h-[52px] border-transparent bg-[#f4f7fc] pl-12 text-base";

/** Email and password, then the two-factor code where the account has it. No social sign-in or sign-up for administrators. */
export function AdminLoginForm({ notice, next }: { notice?: string; next?: string }) {
  const router = useRouter();
  const [unverified, setUnverified] = React.useState<string | null>(null);
  const [challenge, setChallenge] = React.useState<string | null>(null);
  const { form, onSubmit, pending } = useActionForm(
    loginSchema,
    async (v) => {
      const r = await loginAction(v, next, "admin");
      if (!r.ok && r.code === "EMAIL_NOT_VERIFIED") setUnverified(v.email);
      return r;
    },
    { onSuccess: (d) => (d.mfaRequired ? setChallenge(d.challenge) : router.push(d.redirectTo!)), refresh: false },
  );
  return (
    <>
      <div className="mb-8 text-center">
        <h1 className="text-[2rem] font-bold leading-tight tracking-tight sm:text-[2.5rem]">Welcome Back</h1>
        <p className="mx-auto mt-2 max-w-[400px] text-[17px] leading-relaxed text-foreground/80">Sign in to access your admin dashboard and continue where you left off.</p>
      </div>
      <div className={CARD}>
        {challenge ? <MfaStep challenge={challenge} next={next} onCancel={() => setChallenge(null)} /> : (
          <div className="space-y-5">
            {notice && <div className="rounded-xl border border-success/30 bg-success/10 p-3 text-sm text-success">{notice}</div>}
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              <div>
                <Label htmlFor="admin-email" className="mb-2 block px-2 text-primary">Email Address</Label>
                <div className="relative">
                  <Mail className={ICON} aria-hidden="true" />
                  <Field error={form.formState.errors.email?.message as string | undefined}><Input id="admin-email" type="email" autoComplete="email" placeholder="name@company.com" className={INPUT} {...form.register("email")} /></Field>
                </div>
              </div>
              <div>
                {/* The link comes after the field in the tab order, though it shows above it */}
                <div className="relative">
                  <Label htmlFor="admin-password" className="mb-2 block px-2 text-primary">Password</Label>
                  <div className="relative">
                    <Lock className={ICON} aria-hidden="true" />
                    <Field error={form.formState.errors.password?.message as string | undefined}><Input id="admin-password" type="password" autoComplete="current-password" placeholder="••••••••" className={INPUT} {...form.register("password")} /></Field>
                  </div>
                  <Link href="/forgot-password?as=admin" aria-label="Forgot password?" className="absolute right-2 top-0 text-sm font-medium leading-none text-primary hover:underline">Forgot?</Link>
                </div>
              </div>
              <Button type="submit" size="lg" className="!mt-6 w-full bg-gradient-to-r from-primary from-30% to-brand-teal shadow-md hover:opacity-95" loading={pending}>Sign In <ArrowRight aria-hidden="true" /></Button>
            </form>
            {unverified && <ResendVerification email={unverified} />}
          </div>
        )}
      </div>
    </>
  );
}
