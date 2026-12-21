import { notFound, redirect } from "next/navigation";
import type { OrgType } from "@prisma/client";
import { db } from "@/lib/db";
import { privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { OrgStatusButtons } from "./status-buttons";
import { ORG_TYPES, orgHref } from "./org-types";
import { onboardingIds } from "@/lib/services/org-approval";
import { subscriptionName } from "@/lib/plans";
import { formatDate, formatDateTime } from "@/lib/utils";

/** One company or college. An id of the other type redirects to its own page. */
export async function OrgDetail({ type, params }: { type: OrgType; params: Promise<{ id: string }> }) {
  const o = await db.organization.findUnique({
    where: { id: (await params).id },
    include: { members: { include: { user: { select: { name: true, email: true, status: true } } } }, documents: true, subscription: true, _count: { select: { jobs: true, students: true, drives: true } } },
  });
  if (!o) notFound();
  if (o.type !== type) redirect(orgHref(o));
  const [docs, logs] = await Promise.all([Promise.all(o.documents.map(async (d) => ({ ...d, url: await privateUrl(d.fileKey, d.name) }))), db.auditLog.findMany({ where: { orgId: o.id }, orderBy: { createdAt: "desc" }, take: 20, include: { actor: { select: { name: true } } } })]);
  const onboarding = o.status === "PENDING" && (await onboardingIds([o.id])).has(o.id);
  return (
    <>
      <PageHeader title={o.name} back={{ href: ORG_TYPES[type].list, label: ORG_TYPES[type].plural }} description={<span className="flex items-center gap-2"><StatusBadge status={onboarding ? "ONBOARDING" : o.status} /> {o.type.toLowerCase()} · joined {formatDate(o.createdAt)}{o.statusReason && ` · ${o.statusReason}`}</span>} actions={<OrgStatusButtons id={o.id} status={o.status} approvals={o.firstApprovedById ? 1 : 0} onboarding={onboarding} />} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Profile</CardTitle></CardHeader><CardContent>
          <DL items={[["Website", o.website], ["Industry", o.industry], ["Size", o.companySize], ["City", [o.city, o.state, o.country].filter(Boolean).join(", ")], ["Official email", o.officialEmail], ["Phone", o.phone], ["HR contact", o.hrContactName && `${o.hrContactName} (${o.hrContactEmail})`], ["Accreditation", o.accreditation], ["Placement officer", o.placementOfficer && `${o.placementOfficer} (${o.placementEmail})`], ["Jobs / students / drives", `${o._count.jobs} / ${o._count.students} / ${o._count.drives}`], ["Plan", o.subscription ? `${subscriptionName(o.subscription)} · ${o.subscription.seats} seats` : "—"]]} />
          {o.description && <p className="mt-4 text-sm">{o.description}</p>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Verification documents</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">
          {docs.length === 0 ? <p className="text-muted-foreground">None uploaded.</p> : docs.map((d) => <a key={d.id} href={d.url} target="_blank" rel="noreferrer" className="block text-primary hover:underline">{d.name}</a>)}
        </CardContent></Card>
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>Members</CardTitle></CardHeader><Table><THead><TR><TH>Name</TH><TH>Email</TH><TH>Role</TH><TH>Status</TH></TR></THead><TBody>{o.members.map((m) => <TR key={m.id}><TD>{m.user.name}</TD><TD>{m.user.email}</TD><TD>{m.role.toLowerCase()}</TD><TD><StatusBadge status={m.user.status} /></TD></TR>)}</TBody></Table></Card>
      <Card className="mt-6"><CardHeader><CardTitle>Audit trail</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">{logs.map((l) => <div key={l.id}><code className="text-xs">{l.action}</code> · {l.actor?.name ?? "system"} · <span className="text-muted-foreground">{formatDateTime(l.createdAt)}</span></div>)}</CardContent></Card>
    </>
  );
}
