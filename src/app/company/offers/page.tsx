import Link from "next/link";
import { OfferStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { Button } from "@/components/ui/button";
import { PageHeader, StatusBadge, EmptyState, KpiCard, FilterBar, FilterSelect } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { hireAction } from "@/server/actions/company";
import { formatDate, formatMoney, humanize } from "@/lib/utils";
import { Trophy } from "lucide-react";
import { listParams } from "@/lib/list-params";

export const metadata = { title: "Offers" };

export default async function CompanyOffers({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await listParams(searchParams, { status: OfferStatus });
  const actor = await requirePortal("COMPANY");
  const orgWhere = { application: { job: { orgId: actor!.org!.id } } };
  const [offers, counts] = await Promise.all([
    db.offer.findMany({ where: { ...orgWhere, ...(sp.status ? { status: sp.status as OfferStatus } : {}) }, include: { application: { include: { job: { select: { title: true } }, student: { include: { user: { select: { name: true } } } } } } }, orderBy: { updatedAt: "desc" } }),
    db.offer.groupBy({ by: ["status"], where: orgWhere, _count: true }),
  ]);
  const c = (s: OfferStatus) => counts.find((x) => x.status === s)?._count ?? 0;
  return (
    <>
      <PageHeader title="Offers" description="Track every offer from draft to acceptance and joining." actions={<Button asChild variant="outline"><Link href="/company/templates?tab=offers">Offer templates</Link></Button>} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{(["DRAFT", "SENT", "ACCEPTED", "DECLINED", "WITHDRAWN"] as const).map((s) => <KpiCard key={s} label={humanize(s)} value={c(s)} href={`/company/offers?status=${s}`} tone={s === "ACCEPTED" ? "success" : s === "DECLINED" ? "destructive" : "default"} />)}</div>
      <FilterBar action="/company/offers"><FilterSelect label="Status" name="status" defaultValue={sp.status} options={["DRAFT", "SENT", "ACCEPTED", "DECLINED", "WITHDRAWN"].map((v) => ({ value: v, label: humanize(v) }))} /></FilterBar>
      {offers.length === 0 ? <EmptyState icon={Trophy} title="No offers" /> : (
        <Card>
        {/* Phones and tablets: one row per offer instead of a seven-column table. */}
        <ul className="divide-y divide-border/70 lg:hidden">
          {offers.map((o) => (
            <li key={o.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/company/candidates/${o.applicationId}`} className="block font-semibold hover:text-primary">{o.application.student.user.name}</Link>
                  <p className="text-sm">{o.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{o.application.job.title}</p>
                </div>
                <StatusBadge status={o.application.stage === "HIRED" ? "HIRED" : o.status} />
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div className="min-w-0"><dt className="text-xs text-muted-foreground">Pay</dt><dd className="truncate">{formatMoney(o.salary, o.currency)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Joining</dt><dd>{formatDate(o.joiningDate)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Sent</dt><dd>{formatDate(o.sentAt)}</dd></div>
              </dl>
              {o.status === "ACCEPTED" && o.application.stage === "OFFER_RELEASED" && <div className="mt-3"><ActionButton size="sm" variant="success" action={hireAction.bind(null, o.applicationId)}>Mark hired</ActionButton></div>}
            </li>
          ))}
        </ul>
        <Table className="max-lg:hidden">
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
