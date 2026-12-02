import Link from "next/link";
import { Users, Building2, School, ShieldAlert, Briefcase, ClipboardList, UserCheck, LifeBuoy, ScrollText } from "lucide-react";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { platformAnalytics, parseRange } from "@/lib/services/analytics";
import { PageHeader, KpiCard, StatusBadge } from "@/components/app/page";
import { Spotlight } from "@/components/app/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/misc";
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
      <PageHeader title="Platform overview" crumb="Admin" description="Logixa across all tenants." />
      <div className="grid gap-4 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <Spotlight label="Pending verification" value={a.pendingOrgs} hint="Companies and colleges waiting for review" href="/admin/organizations?status=PENDING">
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-brand-teal px-3 py-1 font-medium">{a.companies} companies</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{a.colleges} colleges</span>
          </div>
        </Spotlight>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Users" value={a.users} icon={Users} href="/admin/users" />
          <KpiCard label="Companies" value={a.companies} icon={Building2} href="/admin/organizations?type=COMPANY" />
          <KpiCard label="Colleges" value={a.colleges} icon={School} href="/admin/organizations?type=COLLEGE" />
          <KpiCard label="Pending" value={a.pendingOrgs} icon={ShieldAlert} tone={a.pendingOrgs ? "warning" : "default"} href="/admin/organizations?status=PENDING" />
          <KpiCard label="Live jobs" value={a.liveJobs} hint={`${a.jobs} total`} icon={Briefcase} href="/admin/jobs" />
          <KpiCard label="Applications" value={a.applications} icon={ClipboardList} href="/admin/applications" />
          <KpiCard label="Hires" value={a.hires} icon={UserCheck} tone="success" />
          <KpiCard label="Open tickets" value={a.openTickets} icon={LifeBuoy} tone={a.openTickets ? "destructive" : "default"} href="/admin/tickets" />
        </div>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3"><CardHeader><CardTitle>Sign-ups · last 30 days</CardTitle></CardHeader><CardContent><TrendChart data={a.signups} series={[{ key: "student", label: "Students" }, { key: "company", label: "Company" }, { key: "college", label: "College" }]} /></CardContent></Card>
        <Card className="lg:col-span-2"><CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Verification queue</CardTitle><Link href="/admin/organizations?status=PENDING" className="text-xs font-semibold text-brand-teal hover:underline">See all</Link></CardHeader><CardContent className="space-y-2">
          {pending.length === 0 ? <p className="text-sm text-muted-foreground">Nothing pending.</p> : pending.map((o) => (
            <Link key={o.id} href={`/admin/organizations/${o.id}`} className="flex items-center gap-3 rounded-2xl bg-muted/70 p-2.5 pr-3 text-sm transition-colors hover:bg-muted">
              <Avatar name={o.name} className="h-10 w-10 rounded-xl" />
              <span className="min-w-0 flex-1"><b className="block truncate font-medium">{o.name}</b><span className="text-xs text-muted-foreground">{o.type.toLowerCase()} · {formatDate(o.createdAt)}</span></span>
              <StatusBadge status={o.status} />
            </Link>
          ))}
        </CardContent></Card>
      </div>
      <Card className="mt-5"><CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Recent audit events</CardTitle><Link href="/admin/audit" className="text-xs font-semibold text-brand-teal hover:underline">Audit log</Link></CardHeader><CardContent>
        <ul className="divide-y text-sm">
          {audit.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
              <span className="flex min-w-0 items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><ScrollText className="h-3.5 w-3.5" /></span><span className="truncate"><code className="rounded-md bg-muted px-1.5 py-0.5 text-xs">{l.action}</code> by {l.actor?.name ?? "system"}</span></span>
              <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(l.createdAt)}</span>
            </li>
          ))}
        </ul>
      </CardContent></Card>
    </>
  );
}
