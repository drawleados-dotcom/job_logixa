import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, EmptyState, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/lib/utils";
import { Trophy, Download } from "lucide-react";
import { OfferResponse, AskQuestion } from "./respond";
import { deadlinePassed } from "@/lib/job-status";

export default async function StudentOffers() {
  const actor = await requirePortal("STUDENT");
  const offers = await db.offer.findMany({
    where: { application: { studentId: actor!.studentId! }, status: { not: "DRAFT" } },
    include: { application: { select: { stage: true, job: { select: { title: true, employmentType: true, org: { select: { name: true } } } } } }, events: { where: { type: { in: ["CLARIFICATION_REQUESTED", "CLARIFICATION_RESPONDED", "UPDATED", "SENT", "JOINED"] } }, orderBy: { createdAt: "asc" } } },
    orderBy: { sentAt: "desc" },
  });
  const letters = await Promise.all(offers.map((o) => (o.letterKey ? privateUrl(o.letterKey, `offer-letter-${o.id}.pdf`) : null)));
  return (
    <>
      <PageHeader title="Offers" compact description="Review, download and respond to your offers. Ask the employer if anything is unclear before you decide." />
      {offers.length === 0 ? <EmptyState icon={Trophy} title="No offers yet" description="Offers from employers will appear here." /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {offers.map((o, i) => {
            const expired = o.status === "SENT" && deadlinePassed(o.expiresAt);
            return (
              <Card key={o.id}>
                <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                  <div className="min-w-0"><CardTitle>{o.title}</CardTitle><p className="text-sm text-muted-foreground">{o.application.job.org.name}</p></div>
                  <StatusBadge status={o.joinedAt || o.application.stage === "HIRED" ? "HIRED" : o.status} label={o.joinedAt ? "Joined" : undefined} />
                </CardHeader>
                <CardContent className="space-y-4">
                  <DL items={[["Salary", `${formatMoney(o.salary, o.currency)}${o.application.job.employmentType === "INTERNSHIP" ? " /month" : " /year"}`], ["Bonus", o.bonus ? formatMoney(o.bonus, o.currency) : "—"], ["Joining date", formatDate(o.joiningDate)], ["Location", o.location], ["Respond by", formatDate(o.expiresAt)], ["Responded", formatDate(o.respondedAt)], ["Version", `v${o.version}`], ...(o.joinedAt ? [["Joined on", formatDate(o.joinedAt)] as [string, string]] : [])]} />
                  {o.events.some((e) => e.type.startsWith("CLARIFICATION")) && (
                    <div className="space-y-2 rounded-xl border p-3 text-sm">
                      <div className="font-medium">Questions & answers</div>
                      {o.events.filter((e) => e.type.startsWith("CLARIFICATION")).map((e) => <div key={e.id} className={e.type === "CLARIFICATION_REQUESTED" ? "" : "rounded bg-primary/5 p-2"}><span className="text-xs text-muted-foreground">{e.type === "CLARIFICATION_REQUESTED" ? "You asked" : o.application.job.org.name} · {formatDate(e.createdAt)}</span><p>{e.message}</p></div>)}
                    </div>
                  )}
                  {o.status === "ACCEPTED" && !o.joinedAt && <p className="text-sm text-muted-foreground">Accepted. {o.application.job.org.name} will confirm your joining on or after {formatDate(o.joiningDate)}.</p>}
                  {o.notes && <p className="rounded-md bg-muted/50 p-3 text-sm">{o.notes}</p>}
                  <div className="flex flex-wrap gap-2">
                    {letters[i] && <Button asChild variant="outline" size="sm"><a href={letters[i]!}><Download /> Offer letter</a></Button>}
                    {o.status === "SENT" && !expired && <OfferResponse id={o.id} />}
                    {o.status === "SENT" && !expired && <AskQuestion id={o.id} />}
                    {expired && <span className="text-sm text-destructive">This offer has expired.</span>}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
