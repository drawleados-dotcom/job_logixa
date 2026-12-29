import { OfferStatus, type Prisma } from "@prisma/client";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { recordedOffersWhere } from "@/lib/services/admin-overview";
import { formatDate, formatMoney, plural } from "@/lib/utils";
import { listParams } from "@/lib/list-params";

const PAGE = 40, PATH = "/admin/offers";
const CHECKS: Record<string, { label: string; where: Prisma.OfferWhereInput }> = {
  unverified: { label: "Joined, not confirmed by the college", where: { application: { stage: "HIRED", placementVerifiedAt: null } } },
  verified: { label: "Confirmed by the college", where: { application: { placementVerifiedAt: { not: null } } } },
};

/** Every offer employers have sent. Read-only: the employer, the student and the college each record their part. */
export default async function AdminOffers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  const sp = await listParams(searchParams, { status: OfferStatus, check: CHECKS });
  const page = pageParam(sp.page);
  const has = { contains: sp.q, mode: "insensitive" as const };
  const where: Prisma.OfferWhereInput = {
    AND: [recordedOffersWhere, ...(sp.status ? [{ status: sp.status as OfferStatus }] : []), ...(CHECKS[sp.check ?? ""] ? [CHECKS[sp.check!]!.where] : []),
      ...(sp.q ? [{ application: { OR: [{ job: { org: { name: has } } }, { student: { user: { name: has } } }] } }] : [])],
  };
  const [offers, total] = await Promise.all([
    db.offer.findMany({
      where, orderBy: { sentAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE,
      include: { application: { select: { placementVerifiedAt: true, job: { select: { title: true, org: { select: { name: true } } } }, student: { select: { user: { select: { name: true } }, college: { select: { name: true } } } } } } },
    }),
    db.offer.count({ where }),
  ]);
  return (
    <>
      <PageHeader title="Offer records" back={{ href: "/admin/applications", label: "Applications & Offers" }} description={`${plural(total, "offer")} sent by employers (read-only).`} />
      <FilterBar action={PATH}>
        <FilterInput label="Company or candidate" name="q" defaultValue={sp.q} />
        <FilterSelect label="Offer" name="status" defaultValue={sp.status} options={["SENT", "ACCEPTED", "DECLINED", "WITHDRAWN"].map((v) => ({ value: v, label: v.toLowerCase() }))} />
        <FilterSelect label="Placement" name="check" defaultValue={sp.check} options={Object.entries(CHECKS).map(([value, c]) => ({ value, label: c.label }))} />
      </FilterBar>
      <Card><Table><THead><TR><TH>Candidate</TH><TH>Role</TH><TH>Salary</TH><TH>Offer</TH><TH>Sent</TH><TH>Answered</TH><TH>Joined</TH><TH>College confirmed</TH></TR></THead>
        <TBody>{offers.map(({ application: a, ...o }) => (
          <TR key={o.id}><TD className="font-medium">{a.student.user.name}<div className="text-xs font-normal text-muted-foreground">{a.student.college?.name}</div></TD><TD>{a.job.title}<div className="text-xs text-muted-foreground">{a.job.org.name}</div></TD>
            <TD className="whitespace-nowrap">{formatMoney(o.salary, o.currency)}</TD><TD><StatusBadge status={o.status} /></TD><TD>{formatDate(o.sentAt)}</TD><TD>{formatDate(o.respondedAt)}</TD><TD>{formatDate(o.joinedAt)}</TD><TD>{formatDate(a.placementVerifiedAt)}</TD></TR>
        ))}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath={PATH} /></Card>
    </>
  );
}
