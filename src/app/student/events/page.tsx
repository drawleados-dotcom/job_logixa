import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, EmptyState } from "@/components/app/page";
import { CALENDAR_TABS, PageTabs } from "@/components/app/page-tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/app/action-button";
import { registerEventAction, unregisterEventAction } from "@/server/actions/student";
import { formatDateTime, humanize } from "@/lib/utils";
import { CalendarDays, Download } from "lucide-react";

export default async function StudentEvents() {
  const actor = await requirePortal("STUDENT");
  const s = await db.studentProfile.findUniqueOrThrow({ where: { id: actor!.studentId! } });
  if (!s.collegeId || s.collegeLinkStatus !== "VERIFIED") return (<><PageHeader title="Events" compact /><PageTabs {...CALENDAR_TABS} current="/student/events" /><EmptyState icon={CalendarDays} title="Events are hosted by your college" description="Get verified by your college to see seminars, workshops and webinars." /></>);
  const events = await db.event.findMany({
    where: { orgId: s.collegeId, status: { in: ["PUBLISHED", "COMPLETED"] } },
    include: { speakers: true, materials: true, registrations: { where: { studentId: s.id } }, _count: { select: { registrations: true } } },
    orderBy: { startsAt: "desc" },
  });
  const now = new Date();
  const materials = await Promise.all(events.map((e) => Promise.all(e.materials.map(async (m) => ({ ...m, url: await privateUrl(m.fileKey, m.name) })))));
  return (
    <>
      <PageHeader title="Events" compact description="Seminars, workshops and webinars from your college." />
      <PageTabs {...CALENDAR_TABS} current="/student/events" />
      {events.length === 0 ? <EmptyState icon={CalendarDays} title="No events yet" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((e, i) => {
            const reg = e.registrations[0];
            const full = e.capacity != null && e._count.registrations >= e.capacity;
            return (
              <Card key={e.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-semibold">{e.title}</h3><p className="text-sm text-muted-foreground">{formatDateTime(e.startsAt)}{e.venue && ` · ${e.venue}`}</p></div><Badge variant="secondary">{humanize(e.type)}</Badge></div>
                {e.description && <p className="text-sm">{e.description}</p>}
                {e.speakers.length > 0 && <p className="text-xs text-muted-foreground">Speakers: {e.speakers.map((sp) => `${sp.name}${sp.company ? ` (${sp.company})` : ""}`).join(", ")}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={e.status} />
                  {e.capacity && <Badge variant="outline">{e._count.registrations}/{e.capacity} seats</Badge>}
                  {reg?.attended && <Badge variant="success">Attended</Badge>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {e.meetingLink && reg && <Button asChild size="sm" variant="outline"><a href={e.meetingLink} target="_blank" rel="noreferrer">Join link</a></Button>}
                  {!reg && e.status === "PUBLISHED" && e.startsAt > now && <ActionButton size="sm" disabled={full} action={registerEventAction.bind(null, e.id)}>{full ? "Full" : "Register"}</ActionButton>}
                  {reg && !reg.attended && e.startsAt > now && <ActionButton size="sm" variant="outline" action={unregisterEventAction.bind(null, e.id)}>Cancel registration</ActionButton>}
                  {reg?.certificateIssuedAt && <Button asChild size="sm"><a href={`/api/certificates/event/${reg.id}`}><Download /> Certificate</a></Button>}
                  {reg && materials[i]!.map((m) => <Button key={m.id} asChild size="sm" variant="ghost"><a href={m.url}><Download /> {m.name}</a></Button>)}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
