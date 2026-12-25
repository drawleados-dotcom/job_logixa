import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { PageHeader, StatusBadge, EmptyState } from "./page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
import { NewTicketForm, TicketReply } from "./support-forms";
import { LifeBuoy } from "lucide-react";
import { isAdminRole } from "@/lib/permissions";
import { SupportContacts } from "./support-contacts";

export async function SupportPage({ actor, title = "Help & Support" }: { actor: Actor; title?: string }) {
  const tickets = await db.supportTicket.findMany({ where: { userId: actor.id }, include: { messages: { include: { author: { select: { name: true, role: true } } }, orderBy: { createdAt: "asc" } } }, orderBy: { updatedAt: "desc" } });
  return (
    <>
      <PageHeader title={title} compact={actor.role === "STUDENT"} description="Raise a ticket with the Talentsphere support team." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="h-fit space-y-6">
          <Card><CardHeader><CardTitle>New ticket</CardTitle></CardHeader><CardContent><NewTicketForm /></CardContent></Card>
          <Card><CardHeader><CardTitle>Call or email us</CardTitle><p className="text-sm text-muted-foreground">Prefer to talk? Reach the Talentsphere support team directly.</p></CardHeader><CardContent><SupportContacts /></CardContent></Card>
        </div>
        <div className="space-y-4 lg:col-span-2">
          {tickets.length === 0 ? <EmptyState icon={LifeBuoy} title="No tickets" description="Your support conversations will appear here." /> : tickets.map((t) => (
            <Card key={t.id}>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0"><div className="min-w-0"><CardTitle className="text-base">{t.subject}</CardTitle><p className="text-xs text-muted-foreground">Opened {formatDateTime(t.createdAt)}</p></div><div className="flex gap-1"><StatusBadge status={t.priority} /><StatusBadge status={t.status} /></div></CardHeader>
              <CardContent className="space-y-3">
                <p className="whitespace-pre-line text-sm">{t.body}</p>
                {t.messages.map((m) => <div key={m.id} className={`rounded-2xl p-3 text-sm ${isAdminRole(m.author.role) ? "bg-primary/5" : "bg-muted/50"}`}><div className="text-xs font-medium">{isAdminRole(m.author.role) ? "Talentsphere Support" : m.author.name} · {formatDateTime(m.createdAt)}</div><p className="whitespace-pre-line">{m.body}</p></div>)}
                {t.status !== "CLOSED" && <TicketReply ticketId={t.id} />}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
