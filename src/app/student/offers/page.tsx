import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, EmptyState, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/lib/utils";
import { Trophy, Download } from "lucide-react";
import { OfferResponse } from "./respond";

export default async function StudentOffers() {
  const actor = await getActor();
  const offers = await db.offer.findMany({
    where: { application: { studentId: actor!.studentId! }, status: { not: "DRAFT" } },
    include: { application: { select: { stage: true, job: { select: { title: true, employmentType: true, org: { select: { name: true } } } } } } },
    orderBy: { sentAt: "desc" },
  });
  const letters = await Promise.all(offers.map((o) => (o.letterKey ? privateUrl(o.letterKey, `offer-letter-${o.id}.pdf`) : null)));
  return (
    <>
      <PageHeader title="Offers" description="Review, download and respond to your offers." />
      {offers.length === 0 ? <EmptyState icon={Trophy} title="No offers yet" description="Offers from employers will appear here." /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {offers.map((o, i) => {
            const expired = o.status === "SENT" && o.expiresAt && o.expiresAt < new Date();
            return (
              <Card key={o.id}>
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <div><CardTitle>{o.title}</CardTitle><p className="text-sm text-muted-foreground">{o.application.job.org.name}</p></div>
                  <StatusBadge status={o.application.stage === "HIRED" ? "HIRED" : o.status} />
                </CardHeader>
                <CardContent className="space-y-4">
                  <DL items={[["Salary", `${formatMoney(o.salary, o.currency)}${o.application.job.employmentType === "INTERNSHIP" ? " /month" : " /year"}`], ["Bonus", o.bonus ? formatMoney(o.bonus, o.currency) : "—"], ["Joining date", formatDate(o.joiningDate)], ["Location", o.location], ["Respond by", formatDate(o.expiresAt)], ["Responded", formatDate(o.respondedAt)]]} />
                  {o.notes && <p className="rounded-md bg-muted/50 p-3 text-sm">{o.notes}</p>}
                  <div className="flex flex-wrap gap-2">
                    {letters[i] && <Button asChild variant="outline" size="sm"><a href={letters[i]!}><Download /> Offer letter</a></Button>}
                    {o.status === "SENT" && !expired && <OfferResponse id={o.id} />}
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
