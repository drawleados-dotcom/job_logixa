import Link from "next/link";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDateTime, humanize } from "@/lib/utils";
import { EventDialog } from "./event-form";
import { CalendarDays } from "lucide-react";

export default async function CollegeEvents() {
  const actor = await requirePortal("COLLEGE");
  const events = await db.event.findMany({ where: { orgId: actor!.org!.id }, include: { _count: { select: { registrations: true, speakers: true } }, registrations: { where: { attended: true }, select: { id: true } } }, orderBy: { startsAt: "desc" } });
  return (
    <>
      <PageHeader title="Seminars & events" description="Seminars, workshops and webinars for your students." actions={<EventDialog />} />
      {events.length === 0 ? <EmptyState icon={CalendarDays} title="No events yet" /> : (
        <Card><Table>
          <THead><TR><TH>Event</TH><TH>Type</TH><TH>When</TH><TH>Status</TH><TH>Registered</TH><TH>Attended</TH></TR></THead>
          <TBody>{events.map((e) => (
            <TR key={e.id}>
              <TD><Link href={`/college/events/${e.id}`} className="font-medium hover:text-primary">{e.title}</Link><div className="text-xs text-muted-foreground">{e.venue}</div></TD>
              <TD>{humanize(e.type)}</TD><TD>{formatDateTime(e.startsAt)}</TD><TD><StatusBadge status={e.status} /></TD>
              <TD>{e._count.registrations}{e.capacity && ` / ${e.capacity}`}</TD><TD>{e.registrations.length}</TD>
            </TR>
          ))}</TBody>
        </Table></Card>
      )}
    </>
  );
}
