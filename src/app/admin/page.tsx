import Link from "next/link";
import { Users, Building2, School, ShieldAlert, Briefcase, ClipboardList, UserCheck, LifeBuoy } from "lucide-react";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { platformAnalytics, parseRange } from "@/lib/services/analytics";
import { PageHeader, KpiCard, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendChart } from "@/components/app/charts";
import { formatDate, timeAgo } from "@/lib/utils";

export default async function AdminHome() {
  const actor = await getActor();
  const [a, pending, audit] = await Promise.all([
    platformAnalytics(actor, parseRange({}, 30)),
    db.organization.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 8 }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { actor: { select: { name: true } } } }),
  ]);
  return (
    <>
      <PageHeader title="Platform overview" description="JOB OS across all tenants." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Users" value={a.users} icon={Users} href="/admin/users" />
        <KpiCard label="Companies" value={a.companies} icon={Building2} href="/admin/organizations?type=COMPANY" />
        <KpiCard label="Colleges" value={a.colleges} icon={School} href="/admin/organizations?type=COLLEGE" />
        <KpiCard label="Pending verification" value={a.pendingOrgs} icon={ShieldAlert} tone={a.pendingOrgs ? "warning" : "default"} href="/admin/organizations?status=PENDING" />
        <KpiCard label="Live jobs" value={a.liveJobs} hint={`${a.jobs} total`} icon={Briefcase} href="/admin/jobs" />
        <KpiCard label="Applications" value={a.applications} icon={ClipboardList} href="/admin/applications" />
        <KpiCard label="Hires" value={a.hires} icon={UserCheck} tone="success" />
        <KpiCard label="Open tickets" value={a.openTickets} icon={LifeBuoy} href="/admin/tickets" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Sign-ups (30 days)</CardTitle></CardHeader><CardContent><TrendChart data={a.signups} series={[{ key: "student", label: "Students" }, { key: "company", label: "Company" }, { key: "college", label: "College" }]} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Verification queue</CardTitle></CardHeader><CardContent className="space-y-2">
          {pending.length === 0 ? <p className="text-sm text-muted-foreground">Nothing pending.</p> : pending.map((o) => <Link key={o.id} href={`/admin/organizations/${o.id}`} className="flex items-center justify-between rounded-md border p-2 text-sm hover:bg-muted/40"><span><b>{o.name}</b><span className="block text-xs text-muted-foreground">{o.type.toLowerCase()} · {formatDate(o.createdAt)}</span></span><StatusBadge status={o.status} /></Link>)}
        </CardContent></Card>
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>Recent audit events</CardTitle></CardHeader><CardContent className="space-y-1 text-sm">
        {audit.map((l) => <div key={l.id} className="flex justify-between gap-2"><span><code className="text-xs">{l.action}</code> by {l.actor?.name ?? "system"}</span><span className="text-xs text-muted-foreground">{timeAgo(l.createdAt)}</span></div>)}
      </CardContent></Card>
    </>
  );
}
