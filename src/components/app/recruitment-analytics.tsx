import { QueryForm } from "./in-page";
import { getActor } from "@/lib/auth/current";
import { recruitmentAnalytics, parseRange } from "@/lib/services/analytics";
import { bottlenecks } from "@/lib/services/bottlenecks";
import { getSetting } from "@/lib/services/settings";
import { bottleneckInsights, performanceInsights, type Insight } from "@/lib/recruitment-insights";
import { KpiCard } from "./page";
import { StatTile } from "./employer-dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { FunnelViz, DonutChart, BarsChart } from "./charts";
import { formatZoned as format } from "@/lib/dates";
import Link from "next/link";
import { BadgeCheck, CalendarClock, Download, Timer, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const DOT = { success: "bg-success", warning: "bg-warning", destructive: "bg-destructive" } as const;

function InsightList({ items, empty }: { items: Insight[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-4">{items.map((i) => (
      <li key={i.title} className="flex gap-3 text-sm">
        <span aria-hidden="true" className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", DOT[i.tone])} />
        <div className="min-w-0">{i.href ? <Link href={i.href} className="font-medium hover:text-primary">{i.title}</Link> : <span className="font-medium">{i.title}</span>}<p className="text-muted-foreground">{i.text}</p></div>
      </li>
    ))}</ul>
  );
}

/** Shared by the company-wide and per-job analytics pages. */
export async function RecruitmentAnalytics({ jobId, sp, basePath, extraFilters }: { jobId?: string; sp: Record<string, string | undefined>; basePath: string; extraFilters?: React.ReactNode }) {
  const range = parseRange(sp, 90);
  const from = format(range.from, "yyyy-MM-dd"), to = format(range.to, "yyyy-MM-dd");
  const reversed = range.from > range.to; // no such period: say so rather than show zeros
  const filters = (
    <QueryForm action={basePath} className="mb-6 grid grid-cols-2 items-end gap-2 rounded-3xl border border-black/[0.05] bg-card p-3 sm:flex sm:flex-wrap">
      {extraFilters}
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">From<input type="date" name="from" defaultValue={from} className="h-9 w-full min-w-0 rounded-xl border px-2 text-sm text-foreground" /></label>
      <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">To<input type="date" name="to" defaultValue={to} className="h-9 w-full min-w-0 rounded-xl border px-2 text-sm text-foreground" /></label>
      <Button type="submit" className="col-span-2 sm:col-span-1">Apply</Button>
      {!reversed && <>
        <Button asChild variant="outline" className="sm:ml-auto"><a href={`/api/export/applications?from=${from}&to=${to}${jobId ? `&jobId=${jobId}` : ""}`}><Download /> CSV</a></Button>
        <Button asChild variant="outline"><a href={`/api/export/applications?from=${from}&to=${to}${jobId ? `&jobId=${jobId}` : ""}&format=xlsx`}><Download /> Excel</a></Button>
      </>}
    </QueryForm>
  );
  if (reversed) return <>{filters}<p role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm font-medium text-destructive">&quot;From&quot; ({format(range.from, "dd MMM yyyy")}) is later than &quot;To&quot; ({format(range.to, "dd MMM yyyy")}). Choose a From date on or before the To date.</p></>;
  const actor = await getActor();
  const a = await recruitmentAnalytics(actor, { jobId, range });
  // Hiring Bottleneck Detection switched off (AI Control Center): no bottleneck insights.
  const bottlenecksOn = await getSetting("aiBottlenecks");
  const list = bottlenecksOn ? (await bottlenecks(actor!.org!.id, new Date(), jobId)).list : null;
  return (
    <>
      {filters}
      <p className="mb-3 text-xs text-muted-foreground">Cohort: applications submitted between {from} and {to}.</p>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Total Applications" value={a.total} icon={Users} />
        <StatTile label="Time to Hire" value={a.avgTimeToHire != null ? `${a.avgTimeToHire} ${a.avgTimeToHire === 1 ? "day" : "days"}` : "—"} icon={Timer} />
        <StatTile label="Interview Rate" value={a.total ? `${a.rates.interviewed}%` : "—"} icon={CalendarClock} />
        <StatTile label="Offers Accepted" value={a.offersSent ? `${a.rates.offersAccepted}%` : "—"} icon={BadgeCheck} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        <KpiCard label="Screening rate" value={`${a.rates.screening}%`} hint="screened ÷ applied" />
        <KpiCard label="Shortlisting" value={`${a.rates.shortlisting}%`} hint="shortlisted ÷ applied" />
        <KpiCard label="Interview conv." value={`${a.rates.interview}%`} hint="interviewed ÷ shortlisted" />
        <KpiCard label="Offer conv." value={`${a.rates.offer}%`} hint="offers sent ÷ interviewed" />
        <KpiCard label="Hiring conv." value={`${a.rates.hiring}%`} hint="hired after an offer ÷ offers sent" tone="success" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Hiring funnel</CardTitle></CardHeader><CardContent><FunnelViz data={a.funnelChart} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Applications by week</CardTitle></CardHeader><CardContent><BarsChart data={a.byWeek.map((w) => ({ name: w.week, count: w.count }))} series={[{ key: "count", label: "Applications" }]} height={280} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Performance insights</CardTitle><CardDescription>For the dates selected above.</CardDescription></CardHeader><CardContent><InsightList items={performanceInsights(a)} empty="Insights appear once there are at least 5 applications in this period." /></CardContent></Card>
        {list && <Card><CardHeader><CardTitle>Hiring bottleneck insights</CardTitle><CardDescription>Candidates past your recruitment SLAs today.</CardDescription></CardHeader><CardContent><InsightList items={bottleneckInsights(list)} empty="No candidate is past your recruitment SLAs." /></CardContent></Card>}
        <Card><CardHeader><CardTitle>Candidate sources</CardTitle></CardHeader><CardContent><DonutChart data={a.sources} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Current stage distribution</CardTitle></CardHeader><CardContent><BarsChart data={a.currentStages} series={[{ key: "value", label: "Candidates" }]} horizontal height={300} /></CardContent></Card>
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>Recruiter performance</CardTitle></CardHeader><CardContent>
        {a.recruiterPerformance.length === 0 ? <p className="text-sm text-muted-foreground">No recruiter activity in this period.</p> : (
          <Table><THead><TR><TH>Recruiter</TH><TH>Stage changes</TH><TH>Interviews scheduled</TH><TH>Hires</TH></TR></THead>
            <TBody>{a.recruiterPerformance.map((r) => <TR key={r.name}><TD className="font-medium">{r.name}</TD><TD>{r.actions}</TD><TD>{r.interviews}</TD><TD>{r.hires}</TD></TR>)}</TBody></Table>
        )}
      </CardContent></Card>
    </>
  );
}
