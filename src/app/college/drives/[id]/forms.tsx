"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { scheduleItemSchema } from "@/lib/validation/college";
import { addScheduleItemAction, inviteDriveCompanyAction } from "@/server/actions/college";
import { useActionForm, FInput } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";

export function InviteCompanyForm({ driveId, companies }: { driveId: string; companies: { id: string; name: string }[] }) {
  const [companyId, setCompanyId] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <NativeSelect value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="sm:w-64"><option value="">Select verified company…</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect>
      <Input placeholder="Message (optional)" value={message} onChange={(e) => setMessage(e.target.value)} />
      <Button disabled={!companyId} loading={pending} onClick={() => start(async () => { const r = await inviteDriveCompanyAction(driveId, companyId, message || undefined); if (r.ok) { toast.success(r.message); setCompanyId(""); setMessage(""); router.refresh(); } else toast.error(r.error); })}>Invite</Button>
    </div>
  );
}

export function ScheduleForm({ driveId }: { driveId: string }) {
  const { form, onSubmit, pending } = useActionForm(scheduleItemSchema, (v) => addScheduleItemAction(driveId, v), { reset: true });
  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-4 sm:items-end" noValidate>
      <FInput form={form} name="title" label="Activity" placeholder="Technical interviews" />
      <FInput form={form} name="startsAt" label="Starts" type="datetime-local" />
      <FInput form={form} name="venue" label="Venue" />
      <Button type="submit" loading={pending}>Add to schedule</Button>
    </form>
  );
}
