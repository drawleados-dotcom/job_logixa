import Link from "next/link";
import type { OfferStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { Button } from "@/components/ui/button";
import { PageHeader, StatusBadge, EmptyState, KpiCard, FilterBar, FilterSelect } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { hireAction } from "@/server/actions/company";
import { formatDate, formatMoney, humanize } from "@/lib/utils";
import { Trophy } from "lucide-react";

export default async function CompanyOffers({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const orgWhere = { application: { job: { orgId: actor!.org!.id } } };
  const [offers, counts] = await Promise.all([
    db.offer.findMany({ where: { ...orgWhere, ...(sp.status ? { status: sp.status as OfferStatus } : {}) }, include: { application: { include: { job: { select: { title: true } }, student: { include: { user: { select: { name: true } } } } } } }, orderBy: { updatedAt: "desc" } }),
    db.offer.groupBy({ by: ["status"], where: orgWhere, _count: true }),
  ]);
  const c = (s: OfferStatus) => counts.find((x) => x.status === s)?._count ?? 0;
  return (
    <>
      <PageHeader title="Offers" description="Track every offer from draft to acceptance and joining." actions={<Button asChild variant="outline"><Link href="/company/templates?tab=offers">Offer templates</Link></Button>} />
      <div className="mb-6 grid gap-3 sm:grid-cols-5">{(["DRAFT", "SENT", "ACCEPTED", "DECLINED", "WITHDRAWN"] as const).map((s) => <KpiCard key={s} label={humanize(s)} value={c(s)} href={`/company/offers?status=${s}`} tone={s === "ACCEPTED" ? "success" : s === "DECLINED" ? "destructive" : "default"} />)}</div>
      <FilterBar action="/company/offers"><FilterSelect label="Status" name="status" defaultValue={sp.status} options={["DRAFT", "SENT", "ACCEPTED", "DECLINED", "WITHDRAWN"].map((v) => ({ value: v, label: humanize(v) }))} /></FilterBar>
      {offers.length === 0 ? <EmptyState icon={Trophy} title="No offers" /> : (
        <Card><Table>
          <THead><TR><TH>Candidate</TH><TH>Role</TH><TH>Compensation</TH><TH>Joining</TH><TH>Status</TH><TH>Sent</TH><TH></TH></TR></THead>
          <TBody>{offers.map((o) => (
            <TR key={o.id}>
              <TD><Link href={`/company/candidates/${o.applicationId}`} className="font-medium hover:text-primary">{o.application.student.user.name}</Link></TD>
              <TD>{o.title}<div className="text-xs text-muted-foreground">{o.application.job.title}</div></TD>
              <TD>{formatMoney(o.salary, o.currency)}</TD>
              <TD>{formatDate(o.joiningDate)}</TD>
              <TD><StatusBadge status={o.application.stage === "HIRED" ? "HIRED" : o.status} /></TD>
              <TD>{formatDate(o.sentAt)}</TD>
              <TD>{o.status === "ACCEPTED" && o.application.stage === "OFFER_RELEASED" && <ActionButton size="sm" variant="success" action={hireAction.bind(null, o.applicationId)}>Mark hired</ActionButton>}</TD>
            </TR>
          ))}</TBody>
        </Table></Card>
      )}
    </>
  );
}
