import { requireSuperAdminPage } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { SubscriptionEditor } from "./editor";

export default async function Subscriptions() {
  await requireSuperAdminPage();
  const orgs = await db.organization.findMany({ include: { subscription: true, _count: { select: { members: true } } }, orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader title="Subscriptions" description="Plans and seat limits per organization. Billing is managed manually here — no payment provider is connected (see README)." />
      <Card><Table><THead><TR><TH>Organization</TH><TH>Seats used</TH><TH>Plan</TH><TH>Status</TH><TH>Edit</TH></TR></THead>
        <TBody>{orgs.map((o) => <TR key={o.id}><TD className="font-medium">{o.name}<div className="text-xs text-muted-foreground">{o.type.toLowerCase()}</div></TD><TD>{o._count.members} / {o.subscription?.seats ?? "—"}</TD><TD>{o.subscription?.plan.toLowerCase() ?? "none"}</TD><TD>{o.subscription && <StatusBadge status={o.subscription.status} />}</TD>
          <TD><SubscriptionEditor orgId={o.id} value={JSON.parse(JSON.stringify(o.subscription ?? { plan: "FREE", status: "ACTIVE", seats: 3 }))} /></TD></TR>)}</TBody>
      </Table></Card>
    </>
  );
}
