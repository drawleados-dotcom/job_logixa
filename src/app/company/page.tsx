import Link from "next/link";
import { Briefcase, CalendarClock, ClipboardList, Plus, Star, Trophy } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { companyDashboard, TREND_RANGES, toTrendRange } from "@/lib/services/analytics";
import { cn } from "@/lib/utils";
import { PageHeader, KpiCard } from "@/components/app/page";
import { ActivityFeed, HatchRows, Spotlight } from "@/components/app/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TrendChart } from "@/components/app/charts";

/** Employer dashboard (requirement 6.2). Every figure links to the records behind it. */
export default async function CompanyDashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const range = toTrendRange(sp.range);
  const actor = await getActor();
  const d = await companyDashboard(actor, range);
  const rangeLabel = range === "all" ? "all time" : `last ${TREND_RANGES.find((r) => r.key === range)!.label}`;
  return (
    <>
      <PageHeader title={actor!.org!.name} crumb="Dashboard" description="Recruitment overview. All figures are live."
        actions={<><Button asChild variant="outline"><Link href="/company/candidates">Open pipeline</Link></Button><Button asChild variant="accent"><Link href="/company/jobs/new"><Plus /> Post a job</Link></Button></>} />
      <div className="grid gap-4 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <Spotlight label="Conversion" value={`${d.conversion}%`} hint={`${d.hires} joined · ${d.offerAcceptance}% offer acceptance`} href="/company/analytics">
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="rounded-full bg-brand-teal px-3 py-1 font-medium">{d.offersAccepted} accepted</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{d.offersPending} pending</span>
            <span className="rounded-full bg-white/10 px-3 py-1">{d.offersDeclined} declined</span>
          </div>
        </Spotlight>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard label="Active jobs" value={d.activeJobs} icon={Briefcase} href="/company/jobs?status=PUBLISHED" hint={<>{d.draftJobs} draft · {d.expiredJobs} expired{d.pendingJobs ? ` · ${d.pendingJobs} awaiting approval` : ""}</>} />
          <KpiCard label="Applications" value={d.total} icon={ClipboardList} href="/company/candidates?view=table" hint={<>{d.newApps} new · {d.underReview} under review</>} />
          <KpiCard label="Shortlisted" value={d.shortlisted} icon={Star} href="/company/candidates?stage=SHORTLISTED&view=table" hint={`${d.shortlistRate}% of applicants reach shortlist`} />
          <KpiCard label="Interviews" value={d.interviews} icon={CalendarClock} tone="warning" href="/company/interviews" hint={`scheduled · ${d.interviewsCompleted} completed`} />
          <KpiCard label="Offers issued" value={d.offersReleased} icon={Trophy} href="/company/offers" tone="success" hint={`${d.offersAccepted} accepted · ${d.offersDeclined} declined`} />
          <KpiCard label="Hires" value={d.hires} icon={Trophy} tone="success" href="/company/analytics" hint="Joined after accepting an offer" />
        </div>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <CardTitle>Applications and hires · {rangeLabel}</CardTitle>
            <nav aria-label="Chart period" className="flex flex-wrap gap-1 rounded-full bg-muted p-1">
              {TREND_RANGES.map((r) => (
                <Link key={r.key} href={r.key === "1m" ? "/company" : `/company?range=${r.key}`} scroll={false} aria-current={r.key === range ? "page" : undefined}
                  className={cn("rounded-full px-3 py-1 text-xs font-medium transition-colors", r.key === range ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                  {r.label}
                </Link>
              ))}
            </nav>
          </CardHeader><CardContent><TrendChart data={d.trend} series={[{ key: "count", label: "Applications" }, { key: "hires", label: "Hires" }]} /></CardContent></Card>
        <Card className="lg:col-span-2"><CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Pipeline by stage</CardTitle><Link href="/company/candidates" className="text-xs font-semibold text-brand-teal hover:underline">Open board</Link></CardHeader><CardContent><HatchRows rows={d.pipeline} empty="No candidates yet." /></CardContent></Card>
      </div>
      <Card className="mt-5"><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent><ActivityFeed items={d.recent} /></CardContent></Card>
    </>
  );
}
