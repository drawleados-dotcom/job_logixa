"use client";
import { useRouter } from "next/navigation";
import { acceptInviteSchema } from "@/lib/validation/auth";
import { acceptInviteAction } from "@/server/actions/auth";
import { useActionForm, FInput } from "@/components/app/form";
import { PasswordRules } from "@/components/auth/password-rules";
import { Button } from "@/components/ui/button";

export function InviteForm({ token, kind, defaultName }: { token: string; kind: "org" | "account"; defaultName: string }) {
  const router = useRouter();
  const { form, onSubmit, pending } = useActionForm(acceptInviteSchema, (v) => acceptInviteAction({ ...v, kind }), {
    defaultValues: { token, name: defaultName, password: "", confirm: "" },
    onSuccess: (d) => router.push(d.redirectTo),
    refresh: false,
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <FInput form={form} name="name" label="Full name" />
      <FInput form={form} name="password" label="Password" type="password" autoComplete="new-password" checkOnBlur />
      <PasswordRules form={form} />
      <FInput form={form} name="confirm" label="Confirm password" type="password" autoComplete="new-password" />
      <Button type="submit" className="w-full" loading={pending}>Accept & continue</Button>
    </form>
  );
}
