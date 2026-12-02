import { format } from "date-fns";
import { getActor } from "@/lib/auth/current";
import { platformAnalytics, parseRange } from "@/lib/services/analytics";
import { PageHeader, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TrendChart, BarsChart, DonutChart } from "@/components/app/charts";

export default async function PlatformAnalytics({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const range = parseRange(await searchParams, 30);
  const a = await platformAnalytics(await getActor(), range);
  return (
    <>
      <PageHeader title="Platform analytics" />
      <form className="mb-6 flex flex-wrap items-end gap-2 rounded-3xl border border-black/[0.05] bg-card p-3">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">From<input type="date" name="from" defaultValue={format(range.from, "yyyy-MM-dd")} className="h-9 rounded-xl border px-2 text-sm text-foreground" /></label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">To<input type="date" name="to" defaultValue={format(range.to, "yyyy-MM-dd")} className="h-9 rounded-xl border px-2 text-sm text-foreground" /></label>
        <Button type="submit">Apply</Button>
      </form>
      <div className="grid gap-4 sm:grid-cols-4"><KpiCard label="Users" value={a.users} /><KpiCard label="Applications" value={a.applications} /><KpiCard label="Hires" value={a.hires} tone="success" /><KpiCard label="Live jobs" value={a.liveJobs} /></div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Sign-ups</CardTitle></CardHeader><CardContent><TrendChart data={a.signups} series={[{ key: "student", label: "Students" }, { key: "company", label: "Company" }, { key: "college", label: "College" }]} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Applications submitted</CardTitle></CardHeader><CardContent><TrendChart data={a.applicationsTrend} series={[{ key: "count", label: "Applications" }]} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Users by role</CardTitle></CardHeader><CardContent><DonutChart data={a.usersByRole} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Organizations by status</CardTitle></CardHeader><CardContent><BarsChart data={a.orgStatus} series={[{ key: "company", label: "Companies" }, { key: "college", label: "Colleges" }]} /></CardContent></Card>
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>Applications by stage</CardTitle></CardHeader><CardContent><BarsChart data={a.appsByStage} series={[{ key: "value", label: "Applications" }]} /></CardContent></Card>
    </>
  );
}
