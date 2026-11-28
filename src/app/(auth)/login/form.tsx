"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { loginSchema } from "@/lib/validation/auth";
import { loginAction, resendVerificationAction } from "@/server/actions/auth";
import { useActionForm, FInput } from "@/components/app/form";
import { Button } from "@/components/ui/button";

const TITLE = { student: "Student sign in", company: "Company sign in", college: "College sign in" } as const;
const REG = { student: "STUDENT", company: "COMPANY", college: "COLLEGE" } as const;

export function LoginForm({ notice, as, next }: { notice?: string; as?: keyof typeof TITLE; next?: string }) {
  const router = useRouter();
  const [unverified, setUnverified] = React.useState<string | null>(null);
  const { form, onSubmit, pending } = useActionForm(
    loginSchema,
    async (v) => {
      const r = await loginAction(v, next);
      if (!r.ok && r.code === "EMAIL_NOT_VERIFIED") setUnverified(v.email);
      return r;
    },
    { onSuccess: (d) => router.push(d.redirectTo), refresh: false },
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{as ? TITLE[as] : "Welcome back"}</h1>
        <p className="text-sm text-muted-foreground">{as ? "Or sign in with your email and password" : "Sign in to your JOB OS account"}</p>
      </div>
      {notice && <div className="rounded-md border border-success/30 bg-success/10 p-3 text-sm text-success">{notice}</div>}
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FInput form={form} name="email" label="Email" type="email" autoComplete="email" />
        <FInput form={form} name="password" label="Password" type="password" autoComplete="current-password" />
        <div className="flex justify-end"><Link href="/forgot-password" className="text-sm text-primary hover:underline">Forgot password?</Link></div>
        <Button type="submit" className="w-full" loading={pending}>Sign in</Button>
      </form>
      {unverified && (
        <div className="rounded-md border bg-muted/50 p-3 text-sm">
          Your email isn&apos;t verified yet.{" "}
          <button className="font-medium text-primary hover:underline" onClick={async () => {
            const r = await resendVerificationAction(unverified);
            if (r.ok) { toast.success(r.message); if (r.data.devVerifyUrl) window.location.href = r.data.devVerifyUrl; } else toast.error(r.error);
          }}>Resend verification email</button>
        </div>
      )}
      <p className="text-center text-sm text-muted-foreground">New to JOB OS? <Link href={`/register${as ? `?type=${REG[as]}` : ""}`} className="font-medium text-primary hover:underline">Create an account</Link></p>
    </div>
  );
}
