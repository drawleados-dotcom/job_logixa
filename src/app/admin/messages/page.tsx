import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, EmptyState, FilterBar, FilterSelect } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { ActionButton } from "@/components/app/action-button";
import { contactHandledAction } from "@/server/actions/admin";
import { formatDateTime, humanize } from "@/lib/utils";
import { Inbox } from "lucide-react";
import { listParams } from "@/lib/list-params";

export default async function ContactMessages({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePortal("SUPER_ADMIN");
  const { status } = await listParams(searchParams, { status: ["NEW", "HANDLED"] });
  const messages = await db.contactMessage.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <>
      <PageHeader title="Contact messages" back={{ href: "/admin/support", label: "Support & Disputes" }} description="Messages sent from the public Contact Us page." />
      <FilterBar action="/admin/messages"><FilterSelect label="Status" name="status" defaultValue={status} options={[{ value: "NEW", label: "New" }, { value: "HANDLED", label: "Handled" }]} /></FilterBar>
      {messages.length === 0 ? <EmptyState icon={Inbox} title="No messages" /> : (
        <div className="space-y-3">
          {messages.map((m) => (
            <Card key={m.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-medium">{m.name} <span className="text-sm font-normal text-muted-foreground">· <a className="text-primary hover:underline" href={`mailto:${m.email}`}>{m.email}</a>{m.phone && ` · ${m.phone}`}{m.organization && ` · ${m.organization}`}</span></div>
                  <div className="text-xs text-muted-foreground">{humanize(m.topic)} · {formatDateTime(m.createdAt)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={m.status === "NEW" ? "OPEN" : "RESOLVED"} label={m.status === "NEW" ? "New" : "Handled"} />
                  <ActionButton size="sm" variant="outline" action={contactHandledAction.bind(null, m.id, m.status === "NEW")}>{m.status === "NEW" ? "Mark handled" : "Reopen"}</ActionButton>
                </div>
              </div>
              {m.subject && <p className="mt-2 text-sm font-medium">{m.subject}</p>}
              <p className="mt-2 whitespace-pre-line text-sm">{m.message}</p>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
