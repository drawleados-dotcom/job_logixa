import Link from "next/link";
import { CreditCard } from "lucide-react";
import { type OrgType, type Prisma, type Subscription, SubscriptionStatus } from "@prisma/client";
import { requireSuperAdminPage } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { EmptyState, PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { renewalsDueWhere } from "@/lib/services/admin-overview";
import { listPlans, studentSubscriptions } from "@/lib/services/plans";
import { subscriptionName, subscriptionRuns } from "@/lib/plans";
import { SubscriptionEditor, type SubscriptionValue } from "./editor";
import { listParams } from "@/lib/list-params";

/** A company or college without a subscription yet is on the free plan. */
const valueOf = (s: Subscription | null): SubscriptionValue => ({ plan: s?.plan ?? "FREE", planId: s?.planId ?? null, planName: s?.planName ?? null, cycle: s?.cycle ?? null, price: s?.price ?? null, status: s?.status ?? "ACTIVE", seats: s?.seats ?? 3, renewsAt: s?.renewsAt?.toISOString() ?? null });

export default async function Subscriptions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requireSuperAdminPage();
  const sp = await listParams(searchParams, { type: ["COMPANY", "COLLEGE", "STUDENT"], status: SubscriptionStatus });
  const students = sp.type === "STUDENT";
  const plans = await listPlans();
  const rules: Prisma.SubscriptionWhereInput[] = [...(sp.status ? [{ status: sp.status as SubscriptionStatus }] : []), ...(sp.paid ? [{ plan: { not: "FREE" as const }, ...(sp.status ? {} : { status: { in: ["ACTIVE", "TRIALING"] as SubscriptionStatus[] } }) }] : []), ...(sp.due ? [renewalsDueWhere()] : [])];
  const where: Prisma.OrganizationWhereInput = { ...(sp.type && !students ? { type: sp.type as OrgType } : {}), ...(sp.q ? { name: { contains: sp.q, mode: "insensitive" } } : {}), ...(rules.length ? { subscription: { is: { AND: rules } } } : {}) };
  const orgs = students ? [] : await db.organization.findMany({ where, include: { subscription: true, _count: { select: { members: true } } }, orderBy: { name: "asc" } });
  const rows = students ? await studentSubscriptions(actor, { q: sp.q, status: sp.status as SubscriptionStatus | undefined }) : [];
  return (
    <>
      <PageHeader title={sp.due ? "Renewals and past-due plans" : "Subscriptions"} back={{ href: "/admin/billing", label: "Revenue & Billing" }} description="Who is on which plan. Payments are collected outside Talentsphere, so plans are set here by hand or by activating a request."
        actions={<Button asChild variant="outline"><Link href="/admin/plans">Plans &amp; prices</Link></Button>} />
      <FilterBar action="/admin/subscriptions">
        {sp.due && <input type="hidden" name="due" value="1" />}
        <FilterInput label={students ? "Student name or email" : "Organization"} name="q" defaultValue={sp.q} />
        <FilterSelect label="Type" name="type" defaultValue={sp.type} options={[{ value: "COMPANY", label: "Employers" }, { value: "COLLEGE", label: "Colleges" }, { value: "STUDENT", label: "Students" }]} />
        {!students && <FilterSelect label="Plan" name="paid" defaultValue={sp.paid} options={[{ value: "1", label: "Active paid plans" }]} />}
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"].map((v) => ({ value: v, label: v.toLowerCase().replace("_", " ") }))} />
      </FilterBar>
      {students ? (rows.length === 0 ? <EmptyState icon={CreditCard} title={sp.q ? "No student found" : "No student has a paid plan yet"} description={sp.q ? undefined : "Search for a student to give them a plan."} /> : (
        <Card><Table><THead><TR><TH>Student</TH><TH>Plan</TH><TH>Status</TH><TH>Edit (plan, status, last day)</TH></TR></THead>
          <TBody>{rows.map(({ id, user, subscription: s }) => <TR key={id}><TD className="font-medium">{user.name}<div className="text-xs text-muted-foreground">{user.email}</div></TD><TD>{!s ? "Free" : subscriptionRuns(s) ? s.planName : <>Free<div className="text-xs text-muted-foreground">{s.planName} has ended</div></>}</TD><TD>{s && <StatusBadge status={s.status} />}</TD>
            <TD><SubscriptionEditor audience="STUDENT" id={id} plans={plans.filter((p) => p.audience === "STUDENT")} value={{ plan: null, planId: s?.planId ?? null, planName: s?.planName ?? null, cycle: s?.cycle ?? null, price: s?.price ?? null, status: s?.status ?? "ACTIVE", seats: null, renewsAt: s?.renewsAt?.toISOString() ?? null }} /></TD></TR>)}</TBody>
        </Table></Card>
      )) : (
        <Card><Table><THead><TR><TH>Organization</TH><TH>Seats used</TH><TH>Plan</TH><TH>Status</TH><TH>Edit (plan, status, seats, renewal)</TH></TR></THead>
          <TBody>{orgs.map((o) => <TR key={o.id}><TD className="font-medium">{o.name}<div className="text-xs text-muted-foreground">{o.type.toLowerCase()}</div></TD><TD>{o._count.members} / {o.subscription?.seats ?? "—"}</TD><TD>{o.subscription ? subscriptionName(o.subscription) : "None"}</TD><TD>{o.subscription && <StatusBadge status={o.subscription.status} />}</TD>
            <TD><SubscriptionEditor audience={o.type} id={o.id} plans={plans.filter((p) => p.audience === o.type)} value={valueOf(o.subscription)} /></TD></TR>)}</TBody>
        </Table></Card>
      )}
    </>
  );
}
