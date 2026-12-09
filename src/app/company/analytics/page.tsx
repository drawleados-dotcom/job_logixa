import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { PageHeader } from "@/components/app/page";
import { RecruitmentAnalytics } from "@/components/app/recruitment-analytics";
import { MetricDefinitions } from "@/components/app/metric-definitions";
import { NativeSelect } from "@/components/ui/input";

export default async function CompanyAnalytics({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const jobs = await db.job.findMany({ where: { orgId: actor!.org!.id }, select: { id: true, title: true }, orderBy: { createdAt: "desc" } });
  const jobId = jobs.some((j) => j.id === sp.jobId) ? sp.jobId : undefined;
  return (
    <>
      <PageHeader title="Recruitment analytics" description={jobId ? jobs.find((j) => j.id === jobId)!.title : "All jobs"} />
      <RecruitmentAnalytics jobId={jobId} sp={sp} basePath="/company/analytics" extraFilters={
        <label className="col-span-2 flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground sm:min-w-[12rem]">Job
          <NativeSelect name="jobId" defaultValue={jobId ?? ""} className="h-9 rounded-xl border bg-background px-2 text-sm text-foreground"><option value="">All jobs</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</NativeSelect>
        </label>} />
      <div className="mt-6"><MetricDefinitions /></div>
    </>
  );
}
