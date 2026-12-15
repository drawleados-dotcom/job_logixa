"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { resetSchema } from "@/lib/validation/auth";
import { resetPasswordAction } from "@/server/actions/auth";
import { useActionForm, FInput } from "@/components/app/form";
import { PasswordRules } from "@/components/auth/password-rules";
import { Button } from "@/components/ui/button";

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "supabase-session";
  const { form, onSubmit, pending } = useActionForm(resetSchema, resetPasswordAction, {
    defaultValues: { token, password: "", confirm: "" },
    onSuccess: () => router.push("/login?reset=1"),
    refresh: false,
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FInput form={form} name="password" label="New password" type="password" autoComplete="new-password" checkOnBlur />
      <PasswordRules form={form} />
      <FInput form={form} name="confirm" label="Confirm password" type="password" autoComplete="new-password" />
      <Button type="submit" className="w-full" loading={pending}>Update password</Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      <Suspense><ResetForm /></Suspense>
    </div>
  );
}
