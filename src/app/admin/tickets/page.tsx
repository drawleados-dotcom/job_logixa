import { type Prisma, TicketPriority, TicketStatus, UserRole } from "@prisma/client";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterSelect, EmptyState } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TicketReply } from "@/components/app/support-forms";
import { TicketControls } from "./controls";
import { formatDateTime } from "@/lib/utils";
import { LifeBuoy } from "lucide-react";
import { isAdminRole } from "@/lib/permissions";
import { TICKET_CATEGORIES, TICKET_CATEGORY_LABEL, type TicketCategory } from "@/lib/constants";
import { overdueTicketsWhere } from "@/lib/services/admin-overview";
import { listParams } from "@/lib/list-params";

export default async function Tickets({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  const { status, category, priority, role, overdue } = await listParams(searchParams, { status: TicketStatus, priority: TicketPriority, role: UserRole, category: TICKET_CATEGORIES });
  const where: Prisma.SupportTicketWhereInput = {
    AND: [overdue ? await overdueTicketsWhere() : {}, status ? { status: status as TicketStatus } : { status: { in: ["OPEN", "IN_PROGRESS"] } }],
    // Tickets from before topics existed have none: they count as general.
    ...(category === "GENERAL" ? { OR: [{ category }, { category: null }, { category: { isSet: false } }] } : category ? { category } : {}),
    ...(priority ? { priority: priority as TicketPriority } : {}),
    ...(role ? { user: { role: role as UserRole } } : {}),
  };
  const tickets = await db.supportTicket.findMany({
    where, take: 100,
    include: { user: { select: { name: true, email: true, role: true } }, org: { select: { name: true } }, messages: { include: { author: { select: { name: true, role: true } } }, orderBy: { createdAt: "asc" } } },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
  });
  return (
    <>
      <PageHeader title={overdue ? "Tickets waiting too long" : "Support tickets"} back={{ href: "/admin/support", label: "Support & Disputes" }} description={overdue ? "Nobody from support has replied within the time limit in System Settings." : "Open tickets come first. Choose a status to see resolved and closed ones."} />
      <FilterBar action="/admin/tickets">
        <FilterSelect label="Topic" name="category" defaultValue={category} options={TICKET_CATEGORIES.map((v) => ({ value: v, label: TICKET_CATEGORY_LABEL[v] }))} />
        <FilterSelect label="From" name="role" defaultValue={role} options={[{ value: "STUDENT", label: "Students" }, { value: "COMPANY", label: "Employers" }, { value: "COLLEGE", label: "Colleges" }]} />
        <FilterSelect label="Priority" name="priority" defaultValue={priority} options={["LOW", "MEDIUM", "HIGH", "URGENT"].map((v) => ({ value: v, label: v.toLowerCase() }))} />
        <FilterSelect label="Status" name="status" allLabel="Open and in progress" defaultValue={status} options={["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((v) => ({ value: v, label: v.toLowerCase().replace("_", " ") }))} />
      </FilterBar>
      {tickets.length === 0 ? <EmptyState icon={LifeBuoy} title="No tickets" /> : <div className="space-y-4">{tickets.map((t) => (
        <Card key={t.id}>
          <CardHeader className="flex-row items-start justify-between space-y-0"><div><CardTitle className="text-base">{t.subject}</CardTitle><p className="text-xs text-muted-foreground">{t.user.name} ({t.user.email}, {t.user.role.toLowerCase()}){t.org && ` · ${t.org.name}`} · {TICKET_CATEGORY_LABEL[t.category as TicketCategory] ?? TICKET_CATEGORY_LABEL.GENERAL} · {formatDateTime(t.createdAt)}</p></div><div className="flex gap-1"><StatusBadge status={t.priority} /><StatusBadge status={t.status} /></div></CardHeader>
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
