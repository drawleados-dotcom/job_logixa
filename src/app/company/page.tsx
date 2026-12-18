import Link from "next/link";
import { Briefcase, CalendarDays, FilePlus2, Handshake, Plus, Star, Users } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { companyDashboard } from "@/lib/services/analytics";
import { TREND_RANGES, toTrendRange } from "@/lib/periods";
import { PageHeader } from "@/components/app/page";
import { PeriodSelect } from "@/components/app/period-select";
import { ActionPanel, BottlenecksPanel, HealthPanel, PipelinePanel, RecommendedPanel, StatTile, UpcomingPanel } from "@/components/app/employer-dashboard";
import { Button } from "@/components/ui/button";

/** Employer dashboard (requirement 6.2). Every figure links to the records behind it. */
export default async function CompanyDashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const range = toTrendRange((await searchParams).range);
  const d = await companyDashboard(await getActor(), range);
  const applied = range === "all" ? "" : `applied=${range}`;
  const candidates = (stage?: string) => `/company/candidates?${[stage && `stage=${stage}`, applied].filter(Boolean).join("&")}`;
  return (
    <>
      <PageHeader title="Employer Dashboard"
        actions={<div className="flex items-center gap-2"><PeriodSelect value={range} basePath="/company" /><Button asChild variant="accent"><Link href="/company/jobs/new"><Plus /> Post a Job</Link></Button></div>} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
        <StatTile label="Active Jobs" value={d.activeJobs} icon={Briefcase} href="/company/jobs?status=PUBLISHED" />
        <StatTile label="Applications" value={d.total} icon={Users} href={candidates()} />
        <StatTile label="New Applications" value={d.newApps} icon={FilePlus2} href={candidates("NEW")} />
        <StatTile label="Shortlisted" value={d.shortlisted} icon={Star} href={candidates("SHORTLISTED")} />
        <StatTile label="Upcoming Interviews" value={d.interviews} icon={CalendarDays} href="/company/interviews" />
        <StatTile label="Offers Sent" value={d.offersSent} icon={Handshake} href="/company/offers" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <HealthPanel health={d.health} period={TREND_RANGES.find((r) => r.key === range)!.option.replace("Last ", "")} />
        <BottlenecksPanel rows={d.bottlenecks} />
        <PipelinePanel rows={d.pipeline} inProgress={d.inProgress} />
        <ActionPanel actions={d.actions} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <RecommendedPanel candidates={d.recommended} className="xl:col-span-3" />
        <UpcomingPanel interviews={d.upcoming} className="xl:col-span-2" />
      </div>
    </>
  );
}
