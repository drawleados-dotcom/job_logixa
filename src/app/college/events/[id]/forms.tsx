"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { speakerSchema } from "@/lib/validation/college";
import { addSpeakerAction, inviteEventCompanyAction, attendanceAction } from "@/server/actions/college";
import { useActionForm, FInput } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function SpeakerForm({ eventId }: { eventId: string }) {
  const { form, onSubmit, pending } = useActionForm(speakerSchema, (v) => addSpeakerAction(eventId, v), { reset: true });
  return (
    <form onSubmit={onSubmit} className="grid gap-2" noValidate>
      <FInput form={form} name="name" label="Name" />
      <div className="grid grid-cols-2 gap-2"><FInput form={form} name="designation" label="Designation" /><FInput form={form} name="company" label="Company" /></div>
      <FInput form={form} name="email" label="Email (optional)" type="email" />
      <Button type="submit" size="sm" loading={pending}>Add speaker</Button>
    </form>
  );
}

export function InviteEventCompany({ eventId, companies }: { eventId: string; companies: { id: string; name: string }[] }) {
  const [id, setId] = React.useState("");
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <div className="flex gap-2">
      <NativeSelect className="min-w-0 flex-1" value={id} onChange={(e) => setId(e.target.value)}><option value="">Select company…</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect>
      <Button size="sm" disabled={!id} loading={pending} onClick={() => start(async () => { const r = await inviteEventCompanyAction(eventId, id); if (r.ok) { toast.success(r.message); setId(""); router.refresh(); } else toast.error(r.error); })}>Invite</Button>
    </div>
  );
}

export function AttendanceForm({ eventId, regs, started }: { eventId: string; regs: { id: string; name: string; dept: string; attended: boolean; cert: boolean }[]; started: boolean }) {
  const [sel, setSel] = React.useState(new Set(regs.filter((r) => r.attended).map((r) => r.id)));
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <div className="space-y-3">
      <ul className="divide-y text-sm">{regs.map((r) => (
        <li key={r.id} className="flex items-center justify-between py-2">
          <label className="flex items-center gap-2"><input type="checkbox" disabled={!started || r.cert} checked={sel.has(r.id)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} />{r.name} <span className="text-xs text-muted-foreground">{r.dept}</span></label>
          {r.cert && <a href={`/api/certificates/event/${r.id}`} className="text-xs"><Badge variant="success">Certificate</Badge></a>}
        </li>
      ))}</ul>
      {started ? <Button size="sm" loading={pending} onClick={() => start(async () => { const r = await attendanceAction(eventId, [...sel]); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); })}>Save attendance</Button> : <p className="text-xs text-muted-foreground">Attendance can be recorded once the event starts.</p>}
    </div>
  );
}
