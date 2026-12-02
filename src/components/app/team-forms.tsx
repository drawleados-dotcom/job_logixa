"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { inviteMemberSchema } from "@/lib/validation/org";
import { changeMemberRoleAction, inviteMemberAction } from "@/server/actions/org";
import { useActionForm, FInput, FSelect } from "./form";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";

export function InviteForm({ roles }: { roles: string[] }) {
  const [devUrl, setDevUrl] = React.useState<string | null>(null);
  const { form, onSubmit, pending } = useActionForm(inviteMemberSchema, inviteMemberAction, { defaultValues: { role: roles[1] ?? roles[0] } as never, reset: true, onSuccess: (d) => setDevUrl(d?.url ?? null) });
  return (
    <>
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
        <FInput form={form} name="email" label="Email" type="email" className="flex-1" />
        <FSelect form={form} name="role" label="Role" options={roles.map((r) => ({ value: r, label: r.replace("_", " ").toLowerCase() }))} className="sm:w-48" />
        <Button type="submit" loading={pending}>Send invite</Button>
      </form>
      {devUrl && <p className="mt-3 rounded-xl border border-warning/40 bg-warning/10 p-2 text-xs"><b>Dev mode (no SMTP):</b> invite link — <a className="break-all text-primary underline" href={devUrl}>{devUrl}</a></p>}
    </>
  );
}

export function RoleSelect({ memberId, value, roles }: { memberId: string; value: string; roles: string[] }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <NativeSelect className="h-8 w-40" disabled={pending} defaultValue={value} onChange={(e) => { const v = e.target.value; start(async () => { const r = await changeMemberRoleAction(memberId, v); if (r.ok) { toast.success(r.message); router.refresh(); } else { toast.error(r.error); e.target.value = value; } }); }}>
      {roles.map((r) => <option key={r} value={r}>{r.replace("_", " ").toLowerCase()}</option>)}
    </NativeSelect>
  );
}
