import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader } from "@/components/app/page";
import { RecruitmentAnalytics } from "@/components/app/recruitment-analytics";
import { MetricDefinitions } from "@/components/app/metric-definitions";
import { NativeSelect } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendCard } from "@/components/app/trend-card";
import { ActivityFeed } from "@/components/app/dashboard";
import { ScrollAfter } from "@/components/app/scroll-after";
import { companyActivity } from "@/lib/services/analytics";
import { TREND_RANGES, toTrendRange } from "@/lib/periods";
import { listParams } from "@/lib/list-params";

export const metadata = { title: "Analytics" };

export default async function CompanyAnalytics({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams);
  const actor = await requirePortal("COMPANY");
  const jobs = await db.job.findMany({ where: { orgId: actor!.org!.id }, select: { id: true, title: true }, orderBy: { createdAt: "desc" } });
  const jobId = jobs.some((j) => j.id === sp.jobId) ? sp.jobId : undefined;
  const company = jobId ? null : await companyActivity(actor);
  return (
    <>
      <PageHeader title="Recruitment analytics" description={jobId ? jobs.find((j) => j.id === jobId)!.title : "All jobs"} />
      <RecruitmentAnalytics jobId={jobId} sp={sp} basePath="/company/analytics" extraFilters={
        <label className="col-span-2 flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">Job
          <NativeSelect name="jobId" defaultValue={jobId ?? ""} className="h-9 rounded-xl border bg-background px-2 text-sm text-foreground"><option value="">All jobs</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</NativeSelect>
        </label>} />
      {company && (
        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <TrendCard className="lg:col-span-3" ranges={TREND_RANGES.map(({ key, label }) => ({ key, label }))} trends={company.trends} initial={toTrendRange(sp.range)} />
          <Card className="lg:col-span-2"><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent>{company.recent.length > 5 ? <ScrollAfter rows={5} initial={244} label="Recent activity"><ActivityFeed items={company.recent} /></ScrollAfter> : <ActivityFeed items={company.recent} />}</CardContent></Card>
        </div>
      )}
      <div className="mt-6"><MetricDefinitions /></div>
    </>
  );
}
