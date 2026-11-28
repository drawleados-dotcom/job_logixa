"use client";
import Link from "next/link";
import * as React from "react";
import { forgotSchema } from "@/lib/validation/auth";
import { forgotPasswordAction } from "@/server/actions/auth";
import { useActionForm, FInput } from "@/components/app/form";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [sent, setSent] = React.useState<{ devResetUrl: string | null } | null>(null);
  const { form, onSubmit, pending } = useActionForm(forgotSchema, forgotPasswordAction, { onSuccess: setSent, refresh: false });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reset your password</h1>
        <p className="text-sm text-muted-foreground">We&apos;ll email you a secure reset link (valid for 1 hour).</p>
      </div>
      {sent ? (
        <div className="space-y-3 text-sm">
          <p>If an account exists for that email, a reset link is on its way.</p>
          {sent.devResetUrl && <p className="rounded-md border border-warning/40 bg-warning/10 p-3"><b>Development mode:</b> <a className="text-primary underline" href={sent.devResetUrl}>open the reset link</a></p>}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <FInput form={form} name="email" label="Email" type="email" />
          <Button type="submit" className="w-full" loading={pending}>Send reset link</Button>
        </form>
      )}
      <p className="text-center text-sm"><Link href="/login" className="text-primary hover:underline">Back to sign in</Link></p>
    </div>
  );
}
