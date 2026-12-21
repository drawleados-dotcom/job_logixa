import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { BarsChart } from "@/components/app/charts";
import { formatDate, humanize } from "@/lib/utils";
import { PARTNERSHIP_STAGES } from "@/lib/constants";

export default async function AdminPartnerships() {
  await requirePortal("SUPER_ADMIN");
  const [items, by] = await Promise.all([
    db.partnership.findMany({ orderBy: { updatedAt: "desc" }, take: 300, include: { college: { select: { name: true } } } }),
    db.partnership.groupBy({ by: ["stage"], _count: true }),
  ]);
  return (
    <>
      <PageHeader title="Partnership overview" back={{ href: "/admin/colleges", label: "College Management" }} description="College–company partnerships across the platform." />
      <Card className="mb-6"><CardHeader><CardTitle>Pipeline</CardTitle></CardHeader><CardContent><BarsChart data={PARTNERSHIP_STAGES.map((s) => ({ name: humanize(s), value: by.find((b) => b.stage === s)?._count ?? 0 }))} series={[{ key: "value", label: "Partnerships" }]} /></CardContent></Card>
      <Card><Table><THead><TR><TH>College</TH><TH>Company</TH><TH>Type</TH><TH>Stage</TH><TH>Next follow-up</TH><TH>Expires</TH></TR></THead>
        <TBody>{items.map((p) => <TR key={p.id}><TD>{p.college.name}</TD><TD>{p.companyName}</TD><TD>{humanize(p.type)}</TD><TD><StatusBadge status={p.stage} /></TD><TD>{formatDate(p.nextFollowUpAt)}</TD><TD>{formatDate(p.expiryDate)}</TD></TR>)}</TBody>
      </Table></Card>
    </>
  );
}
