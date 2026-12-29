import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/app/action-button";
import { respondEventAction } from "@/server/actions/company";
import { formatDateTime, humanize } from "@/lib/utils";
import { CalendarDays } from "lucide-react";

export const metadata = { title: "Event Invites" };

export default async function CompanyEvents() {
  const actor = await requirePortal("COMPANY");
  const invites = await db.eventCompany.findMany({ where: { companyId: actor!.org!.id }, include: { event: { include: { org: { select: { name: true } }, _count: { select: { registrations: true } } } } }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <PageHeader title="Event invitations" description="Seminars, workshops and webinars colleges invited you to." />
      {invites.length === 0 ? <EmptyState icon={CalendarDays} title="No invitations" /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {invites.map((i) => (
            <Card key={i.id} className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-semibold">{i.event.title}</h3><p className="text-sm text-muted-foreground">{i.event.org.name} · {formatDateTime(i.event.startsAt)}</p></div><Badge variant="secondary">{humanize(i.event.type)}</Badge></div>
              {i.event.description && <p className="text-sm">{i.event.description}</p>}
              <div className="flex flex-wrap items-center gap-2"><StatusBadge status={i.status} /><StatusBadge status={i.event.status} /><span className="text-xs text-muted-foreground">{i.event._count.registrations} students registered</span></div>
              {i.status === "INVITED" && i.event.status === "PUBLISHED" && <div className="flex gap-2"><ActionButton size="sm" action={respondEventAction.bind(null, i.id, true)}>Accept</ActionButton><ActionButton size="sm" variant="outline" action={respondEventAction.bind(null, i.id, false)}>Decline</ActionButton></div>}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
