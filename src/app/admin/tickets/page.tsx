import type { TicketStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterSelect, EmptyState } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TicketReply } from "@/components/app/support-forms";
import { TicketControls } from "./controls";
import { formatDateTime } from "@/lib/utils";
import { LifeBuoy } from "lucide-react";
import { isAdminRole } from "@/lib/permissions";

export default async function Tickets({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const tickets = await db.supportTicket.findMany({
    where: status ? { status: status as TicketStatus } : { status: { in: ["OPEN", "IN_PROGRESS"] } },
    include: { user: { select: { name: true, email: true, role: true } }, org: { select: { name: true } }, messages: { include: { author: { select: { name: true, role: true } } }, orderBy: { createdAt: "asc" } } },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
  });
  return (
    <>
      <PageHeader title="Support tickets" />
      <FilterBar action="/admin/tickets"><FilterSelect label="Status" name="status" defaultValue={status} options={["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((v) => ({ value: v, label: v.toLowerCase().replace("_", " ") }))} /></FilterBar>
      {tickets.length === 0 ? <EmptyState icon={LifeBuoy} title="No tickets" /> : <div className="space-y-4">{tickets.map((t) => (
        <Card key={t.id}>
          <CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle className="text-base">{t.subject}</CardTitle><p className="text-xs text-muted-foreground">{t.user.name} ({t.user.email}, {t.user.role.toLowerCase()}){t.org && ` · ${t.org.name}`} · {formatDateTime(t.createdAt)}</p></div><div className="flex gap-1"><StatusBadge status={t.priority} /><StatusBadge status={t.status} /></div></CardHeader>
          <CardContent className="space-y-3">
            <p className="whitespace-pre-line text-sm">{t.body}</p>
            {t.messages.map((m) => <div key={m.id} className={`rounded-2xl p-3 text-sm ${isAdminRole(m.author.role) ? "bg-primary/5" : "bg-muted/50"}`}><div className="text-xs font-medium">{m.author.name} · {formatDateTime(m.createdAt)}</div><p className="whitespace-pre-line">{m.body}</p></div>)}
            <TicketReply ticketId={t.id} />
            <TicketControls id={t.id} status={t.status} priority={t.priority} />
          </CardContent>
        </Card>
      ))}</div>}
    </>
  );
}
