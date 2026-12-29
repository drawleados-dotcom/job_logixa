import Link from "next/link";
import { subDays } from "date-fns";
import { formatZoned as format, startOfDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { platformAnalytics, parseRange } from "@/lib/services/analytics";
import { analyticsReport, collegePerformance } from "@/lib/services/admin-analytics";
import { PageHeader, KpiCard, FilterBar, FilterInput, FilterSelect } from "@/components/app/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HatchBar, Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { TrendChart, BarsChart, DonutChart } from "@/components/app/charts";
import { graduationYearOptions } from "@/lib/services/settings";
import { cn, pct } from "@/lib/utils";

const PATH = "/admin/analytics/report";
const PRESETS = [7, 30, 90];
type Params = { from?: string; to?: string; days?: string; college?: string; batch?: string; industry?: string };

export default async function AnalyticsReport({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const actor = await requirePortal("SUPER_ADMIN");
  const days = PRESETS.find((d) => String(d) === sp.days) ?? (sp.from || sp.to ? undefined : 30);
  const range = days ? { from: startOfDay(subDays(new Date(), days - 1)), to: new Date() } : parseRange(sp, 30);
  const segment = { college: sp.college || undefined, batch: Number(sp.batch) || undefined, industry: sp.industry || undefined };
  const filtered = Object.values(segment).some(Boolean);
  const [a, r, colleges, collegeOptions, industries] = await Promise.all([
    platformAnalytics(actor, range),
    analyticsReport(actor, range, segment),
    collegePerformance(actor, range, segment),
    db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.organization.groupBy({ by: ["industry"], where: { type: "COMPANY", industry: { not: null } } }),
  ]);
  const keep = Object.fromEntries(Object.entries({ college: sp.college, batch: sp.batch, industry: sp.industry }).filter(([, v]) => v)) as Record<string, string>;
  return (
    <>
      <PageHeader title="Analytics report" back={{ href: "/admin/analytics", label: "Platform Analytics" }} description={`${format(range.from, "dd MMM yyyy")} to ${format(range.to, "dd MMM yyyy")}`}
        actions={<nav aria-label="Date range" className="flex gap-1.5">{PRESETS.map((d) => (
          <Link key={d} href={`${PATH}?${new URLSearchParams({ ...keep, days: String(d) })}`} scroll={false} aria-current={days === d ? "true" : undefined}
            className={cn("rounded-full px-4 py-2 text-sm transition-colors", days === d ? "bg-primary font-medium text-primary-foreground" : "bg-card text-foreground/75 shadow-sm ring-1 ring-black/[0.04] hover:text-foreground")}>{d} days</Link>
        ))}</nav>} />
      <FilterBar action={PATH}>
        <FilterInput label="From" name="from" type="date" defaultValue={format(range.from, "yyyy-MM-dd")} className="max-w-[180px]" />
        <FilterInput label="To" name="to" type="date" defaultValue={format(range.to, "yyyy-MM-dd")} className="max-w-[180px]" />
        <FilterSelect label="College" name="college" defaultValue={sp.college} options={collegeOptions.map((c) => ({ value: c.id, label: c.name }))} className="sm:max-w-[220px]" />
        <FilterSelect label="Batch" name="batch" defaultValue={sp.batch} options={graduationYearOptions().map((y) => ({ value: String(y), label: String(y) }))} />
        <FilterSelect label="Industry" name="industry" defaultValue={sp.industry} options={industries.map((i) => i.industry!).sort().map((i) => ({ value: i, label: i }))} className="sm:max-w-[220px]" />
      </FilterBar>

      <div className="grid gap-5 lg:grid-cols-3">
        <StepsCard id="students" title="Student engagement" description="Students who registered in this period, and how far they have come." steps={r.students} />
        <StepsCard id="employers" title="Employer conversion" description="Jobs published in this period, and what they led to." steps={r.employers.steps} />
        <StepsCard id="funnel" title="Cross-portal funnel" description="Applications sent in this period, up to placements their college confirmed." steps={r.funnel} />
      </div>

      <Card id="colleges" className="mt-5 scroll-mt-24">
        <CardHeader><CardTitle>College performance</CardTitle><CardDescription>Verified students of each college. Drives and registrations are for drives held in this period.</CardDescription></CardHeader>
        {colleges.length === 0 ? <CardContent><p className="text-sm text-muted-foreground">No verified colleges yet.</p></CardContent> : (
          <Table><THead><TR><TH>College</TH><TH>Students</TH><TH>Drives</TH><TH>Drive registrations</TH><TH>Placed</TH><TH>Placement rate</TH></TR></THead>
            <TBody>{colleges.map((c) => <TR key={c.id}><TD><Link href={`/admin/colleges/${c.id}`} className="font-medium hover:text-primary">{c.name}</Link></TD><TD>{c.students}</TD><TD>{c.drives}</TD><TD>{c.registrations}</TD><TD>{c.placed}</TD><TD>{c.students ? `${c.rate}%` : "—"}</TD></TR>)}</TBody>
          </Table>
        )}
      </Card>

      <h2 className="mb-4 mt-9 font-display text-xl font-medium">Whole platform{filtered && <span className="ml-2 text-sm font-normal text-muted-foreground">College, batch and industry don&apos;t apply here</span>}</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><KpiCard label="Users" value={a.users} /><KpiCard label="Applications" value={a.applications} /><KpiCard label="Hires" value={a.hires} tone="success" /><KpiCard label="Live jobs" value={a.liveJobs} /></div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Sign-ups</CardTitle></CardHeader><CardContent><TrendChart data={a.signups} series={[{ key: "student", label: "Students" }, { key: "company", label: "Company" }, { key: "college", label: "College" }]} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Applications submitted</CardTitle></CardHeader><CardContent><TrendChart data={a.applicationsTrend} series={[{ key: "count", label: "Applications" }]} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Users by role</CardTitle></CardHeader><CardContent><DonutChart data={a.usersByRole} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Organizations by status</CardTitle></CardHeader><CardContent><BarsChart data={a.orgStatus} series={[{ key: "company", label: "Companies" }, { key: "college", label: "Colleges" }]} /></CardContent></Card>
      </div>
      <Card className="mt-5"><CardHeader><CardTitle>Applications by stage</CardTitle></CardHeader><CardContent><BarsChart data={a.appsByStage} series={[{ key: "value", label: "Applications" }]} /></CardContent></Card>
    </>
  );
}

/** Each step with its share of the first one. */
function StepsCard({ id, title, description, steps }: { id: string; title: string; description: string; steps: { name: string; value: number }[] }) {
  const first = steps[0]!.value;
  return (
    <Card id={id} className="scroll-mt-24">
      <CardHeader><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader>
      <CardContent>
        {first === 0 ? <p className="text-sm text-muted-foreground">Nothing in this period.</p> : (
          <ol className="space-y-3">{steps.map((s, i) => (
            <li key={s.name}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm"><span>{s.name}</span><span className="font-semibold tabular-nums">{s.value}{i > 0 && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{Math.round(pct(s.value, first))}%</span>}</span></div>
              {s.value > 0 ? <HatchBar value={pct(s.value, first)} label={s.name} /> : <div className="h-7 rounded-full bg-foreground/[0.04]" />}
            </li>
          ))}</ol>
        )}
      </CardContent>
    </Card>
  );
}
