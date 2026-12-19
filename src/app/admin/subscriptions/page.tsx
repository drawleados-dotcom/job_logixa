import type { OrgType, Prisma, SubscriptionStatus } from "@prisma/client";
import { requireSuperAdminPage } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { renewalsDueWhere } from "@/lib/services/admin-overview";
import { SubscriptionEditor } from "./editor";

export default async function Subscriptions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireSuperAdminPage();
  const sp = await searchParams;
  const rules: Prisma.SubscriptionWhereInput[] = [...(sp.status ? [{ status: sp.status as SubscriptionStatus }] : []), ...(sp.paid ? [{ plan: { not: "FREE" as const }, ...(sp.status ? {} : { status: { in: ["ACTIVE", "TRIALING"] as SubscriptionStatus[] } }) }] : []), ...(sp.due ? [renewalsDueWhere()] : [])];
  const where: Prisma.OrganizationWhereInput = { ...(sp.type ? { type: sp.type as OrgType } : {}), ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}), ...(rules.length ? { subscription: { is: { AND: rules } } } : {}) };
  const orgs = await db.organization.findMany({ where, include: { subscription: true, _count: { select: { members: true } } }, orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader title={sp.due ? "Renewals and past-due plans" : "Subscriptions"} back={{ href: "/admin/billing", label: "Revenue & Billing" }} description="Plans and seat limits per organization. Billing is managed manually here — no payment provider is connected." />
      <FilterBar action="/admin/subscriptions">
        {sp.due && <input type="hidden" name="due" value="1" />}
        <FilterInput label="Organization" name="q" defaultValue={sp.q} />
        <FilterSelect label="Type" name="type" defaultValue={sp.type} options={[{ value: "COMPANY", label: "Employers" }, { value: "COLLEGE", label: "Colleges" }]} />
        <FilterSelect label="Plan" name="paid" defaultValue={sp.paid} options={[{ value: "1", label: "Active paid plans" }]} />
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"].map((v) => ({ value: v, label: v.toLowerCase().replace("_", " ") }))} />
      </FilterBar>
      <Card><Table><THead><TR><TH>Organization</TH><TH>Seats used</TH><TH>Plan</TH><TH>Status</TH><TH>Edit</TH></TR></THead>
        <TBody>{orgs.map((o) => <TR key={o.id}><TD className="font-medium">{o.name}<div className="text-xs text-muted-foreground">{o.type.toLowerCase()}</div></TD><TD>{o._count.members} / {o.subscription?.seats ?? "—"}</TD><TD>{o.subscription?.plan.toLowerCase() ?? "none"}</TD><TD>{o.subscription && <StatusBadge status={o.subscription.status} />}</TD>
          <TD><SubscriptionEditor orgId={o.id} value={JSON.parse(JSON.stringify(o.subscription ?? { plan: "FREE", status: "ACTIVE", seats: 3 }))} /></TD></TR>)}</TBody>
      </Table></Card>
    </>
  );
}
