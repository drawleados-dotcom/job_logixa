import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActionButton, UploadForm } from "@/components/app/action-button";
import { eventStatusAction, deleteEventAction, removeSpeakerAction, issueCertificatesAction, uploadEventMaterialAction, deleteEventMaterialAction } from "@/server/actions/college";
import { EventDialog } from "../event-form";
import { SpeakerForm, InviteEventCompany, AttendanceForm } from "./forms";
import { formatDateTime, humanize, pct } from "@/lib/utils";
import { Trash2 } from "lucide-react";

export default async function CollegeEvent({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("COLLEGE");
  const e = await db.event.findFirst({
    where: { id: (await params).id, orgId: actor!.org!.id },
    include: { speakers: true, companies: { include: { company: { select: { name: true } } } }, materials: true, registrations: { include: { student: { include: { user: { select: { name: true, email: true } }, department: { select: { code: true } } } } }, orderBy: { createdAt: "asc" } } },
  });
  if (!e) notFound();
  const companies = await db.organization.findMany({ where: { type: "COMPANY", status: "VERIFIED", id: { notIn: e.companies.map((c) => c.companyId) } }, select: { id: true, name: true } });
  const materials = await Promise.all(e.materials.map(async (m) => ({ ...m, url: await privateUrl(m.fileKey, m.name) })));
  const attended = e.registrations.filter((r) => r.attended).length;
  const started = e.startsAt <= new Date();
  const editable = !["COMPLETED", "CANCELLED"].includes(e.status);
  return (
    <>
      <PageHeader title={e.title} back={{ href: "/college/events", label: "Events" }} description={<span className="flex items-center gap-2"><StatusBadge status={e.status} /> {humanize(e.type)} · {formatDateTime(e.startsAt)}{e.venue && ` · ${e.venue}`}</span>}
        actions={<>
          {editable && <EventDialog event={JSON.parse(JSON.stringify(e))} />}
          {e.status === "DRAFT" && <ActionButton action={eventStatusAction.bind(null, e.id, "PUBLISHED")}>Publish & notify students</ActionButton>}
          {e.status === "PUBLISHED" && started && <ActionButton variant="outline" action={eventStatusAction.bind(null, e.id, "COMPLETED")}>Mark completed</ActionButton>}
          {editable && e.status !== "DRAFT" && <ActionButton variant="ghost" className="text-destructive" confirm="Cancel this event?" action={eventStatusAction.bind(null, e.id, "CANCELLED")}>Cancel</ActionButton>}
          {e.status === "DRAFT" && <ActionButton variant="ghost" className="text-destructive" confirm="Delete draft?" action={deleteEventAction.bind(null, e.id)} redirectTo="/college/events">Delete</ActionButton>}
        </>} />
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <KpiCard label="Registered" value={`${e.registrations.length}${e.capacity ? ` / ${e.capacity}` : ""}`} />
        <KpiCard label="Attended" value={attended} />
        <KpiCard label="Attendance rate" value={`${pct(attended, e.registrations.length)}%`} />
        <KpiCard label="Certificates issued" value={e.registrations.filter((r) => r.certificateIssuedAt).length} tone="success" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Registrations & attendance</CardTitle>
          {started && <ActionButton size="sm" confirm="Issue certificates to all attendees who don't have one?" action={issueCertificatesAction.bind(null, e.id)}>Issue certificates</ActionButton>}
        </CardHeader><CardContent>
          {e.registrations.length === 0 ? <p className="text-sm text-muted-foreground">No registrations yet.</p> : <AttendanceForm eventId={e.id} started={started} regs={e.registrations.map((r) => ({ id: r.id, name: r.student.user.name, dept: r.student.department?.code ?? "", attended: r.attended, cert: !!r.certificateIssuedAt }))} />}
        </CardContent></Card>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Speakers</CardTitle></CardHeader><CardContent className="space-y-3">
            <ul className="space-y-1 text-sm">{e.speakers.map((s) => <li key={s.id} className="flex items-center justify-between"><span><b>{s.name}</b>{s.designation && `, ${s.designation}`}{s.company && ` @ ${s.company}`}</span><ActionButton size="icon" variant="ghost" action={removeSpeakerAction.bind(null, s.id, e.id)}><Trash2 /></ActionButton></li>)}</ul>
            {editable && <SpeakerForm eventId={e.id} />}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Partner companies</CardTitle></CardHeader><CardContent className="space-y-3">
            <ul className="space-y-1 text-sm">{e.companies.map((c) => <li key={c.id} className="flex justify-between">{c.company.name}<StatusBadge status={c.status} /></li>)}</ul>
            {editable && <InviteEventCompany eventId={e.id} companies={companies} />}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Materials</CardTitle></CardHeader><CardContent className="space-y-3">
            <UploadForm action={uploadEventMaterialAction.bind(null, e.id)} success="Uploaded" className="flex gap-2"><Input className="min-w-0 flex-1" type="file" name="file" accept=".pdf,.docx,.pptx,.png,.jpg" required /><Button type="submit" variant="outline" size="sm">Upload</Button></UploadForm>
            <ul className="space-y-1 text-sm">{materials.map((m) => <li key={m.id} className="flex items-center justify-between"><a href={m.url} className="truncate text-primary hover:underline">{m.name}</a><ActionButton size="icon" variant="ghost" action={deleteEventMaterialAction.bind(null, m.id, e.id)}><Trash2 /></ActionButton></li>)}</ul>
          </CardContent></Card>
        </div>
      </div>
    </>
  );
}
