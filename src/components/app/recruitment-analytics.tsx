import { getActor } from "@/lib/auth/current";
import { recruitmentAnalytics, parseRange } from "@/lib/services/analytics";
import { KpiCard } from "./page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { TrendChart, FunnelViz, DonutChart, BarsChart } from "./charts";
import { format } from "date-fns";
import { Download } from "lucide-react";

/** Shared by the company-wide and per-job analytics pages. */
export async function RecruitmentAnalytics({ jobId, sp, basePath, extraFilters }: { jobId?: string; sp: Record<string, string | undefined>; basePath: string; extraFilters?: React.ReactNode }) {
  const range = parseRange(sp, 90);
  const a = await recruitmentAnalytics(await getActor(), { jobId, range });
  const from = format(range.from, "yyyy-MM-dd"), to = format(range.to, "yyyy-MM-dd");
  return (
    <>
      <form action={basePath} className="mb-6 grid grid-cols-2 items-end gap-2 rounded-3xl border border-black/[0.05] bg-card p-3 sm:flex sm:flex-wrap">
        {extraFilters}
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">From<input type="date" name="from" defaultValue={from} className="h-9 w-full min-w-0 rounded-xl border px-2 text-sm text-foreground" /></label>
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">To<input type="date" name="to" defaultValue={to} className="h-9 w-full min-w-0 rounded-xl border px-2 text-sm text-foreground" /></label>
        <Button type="submit" className="col-span-2 sm:col-span-1">Apply</Button>
        <Button asChild variant="outline" className="sm:ml-auto"><a href={`/api/export/applications?from=${from}&to=${to}${jobId ? `&jobId=${jobId}` : ""}`}><Download /> CSV</a></Button>
        <Button asChild variant="outline"><a href={`/api/export/applications?from=${from}&to=${to}${jobId ? `&jobId=${jobId}` : ""}&format=xlsx`}><Download /> Excel</a></Button>
      </form>
      <p className="mb-3 text-xs text-muted-foreground">Cohort: applications submitted between {from} and {to}.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-7">
        <KpiCard label="Applications" value={a.total} />
        <KpiCard label="Screening rate" value={`${a.rates.screening}%`} hint="screened ÷ applied" />
        <KpiCard label="Shortlisting" value={`${a.rates.shortlisting}%`} hint="shortlisted ÷ applied" />
        <KpiCard label="Interview conv." value={`${a.rates.interview}%`} hint="interviewed ÷ shortlisted" />
        <KpiCard label="Offer conv." value={`${a.rates.offer}%`} hint="offered ÷ interviewed" />
        <KpiCard label="Hiring conv." value={`${a.rates.hiring}%`} hint="hired ÷ offered" tone="success" />
        <KpiCard label="Avg time to hire" value={a.avgTimeToHire != null ? `${a.avgTimeToHire} d` : "—"} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Recruitment funnel</CardTitle></CardHeader><CardContent><FunnelViz data={a.funnelChart} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Applications by date</CardTitle></CardHeader><CardContent><TrendChart data={a.byDate} series={[{ key: "count", label: "Applications" }]} height={280} /></CardContent></Card>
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
