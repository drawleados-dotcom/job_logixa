import Link from "next/link";
import { Briefcase, CalendarClock, ClipboardList, Star, Trophy, Percent } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { companyDashboard } from "@/lib/services/analytics";
import { PageHeader, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TrendChart, BarsChart } from "@/components/app/charts";
import { timeAgo } from "@/lib/utils";

/** Employer dashboard (requirement 6.2). Every figure links to the records behind it. */
export default async function CompanyDashboard() {
  const actor = await getActor();
  const d = await companyDashboard(actor);
  return (
    <>
      <PageHeader title={actor!.org!.name} description="Recruitment overview — all figures are live." actions={<><Button asChild variant="outline"><Link href="/company/candidates">Open pipeline</Link></Button><Button asChild><Link href="/company/jobs/new">Post a job</Link></Button></>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Active jobs" value={d.activeJobs} icon={Briefcase} href="/company/jobs?status=PUBLISHED" hint={<>{d.draftJobs} draft · {d.expiredJobs} expired{d.pendingJobs ? ` · ${d.pendingJobs} awaiting approval` : ""}</>} />
        <KpiCard label="Applications" value={d.total} icon={ClipboardList} href="/company/candidates?view=table" hint={<>{d.newApps} new · {d.underReview} under review</>} />
        <KpiCard label="Shortlisted" value={d.shortlisted} icon={Star} href="/company/candidates?stage=SHORTLISTED&view=table" hint={`${d.shortlistRate}% of applicants reach shortlist`} />
        <KpiCard label="Interviews" value={d.interviews} icon={CalendarClock} href="/company/interviews" hint={`scheduled · ${d.interviewsCompleted} completed`} />
        <KpiCard label="Offers issued" value={d.offersReleased} icon={Trophy} href="/company/offers" tone="success" hint={`${d.offersAccepted} accepted · ${d.offersDeclined} declined · ${d.offersPending} pending`} />
        <KpiCard label="Conversion" value={`${d.conversion}%`} icon={Percent} href="/company/analytics" hint={`${d.hires} joined · ${d.offerAcceptance}% offer acceptance`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Applications and hires – last 30 days</CardTitle></CardHeader><CardContent><TrendChart data={d.trend} series={[{ key: "count", label: "Applications" }, { key: "hires", label: "Hires" }]} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent className="space-y-3">
          {d.recent.length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> : d.recent.map((a) => <div key={a.id} className="text-sm"><div>{a.summary}</div><div className="text-xs text-muted-foreground">{a.actor?.name ?? "System"} · {timeAgo(a.createdAt)}</div></div>)}
        </CardContent></Card>
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>Pipeline by stage</CardTitle></CardHeader><CardContent><BarsChart data={d.pipeline} series={[{ key: "value", label: "Candidates" }]} /></CardContent></Card>
    </>
  );
}
