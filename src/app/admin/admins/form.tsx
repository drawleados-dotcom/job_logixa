"use client";
import * as React from "react";
import { z } from "zod";
import { invitePlatformAdminAction } from "@/server/actions/admin";
import { useActionForm, FInput } from "@/components/app/form";
import { Button } from "@/components/ui/button";

const schema = z.object({ name: z.string().trim().min(2, "Enter a name"), email: z.string().trim().email("Enter a valid email") });

export function InviteAdminForm() {
  const [devUrl, setDevUrl] = React.useState<string | null>(null);
  const { form, onSubmit, pending } = useActionForm(schema, invitePlatformAdminAction, { defaultValues: { name: "", email: "" }, reset: true, onSuccess: (d) => setDevUrl(d.url) });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <FInput form={form} name="name" label="Full name" required />
      <FInput form={form} name="email" label="Work email" type="email" required />
      <Button type="submit" loading={pending} className="w-full">Send invitation</Button>
      {devUrl && <p className="break-all rounded-xl border border-warning/40 bg-warning/10 p-2 text-xs"><b>Email isn&apos;t set up on this server.</b> Activation link: <a className="text-primary underline" href={devUrl}>{devUrl}</a></p>}
    </form>
  );
}
