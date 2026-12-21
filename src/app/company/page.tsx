import Link from "next/link";
import { Briefcase, CalendarDays, FilePlus2, Handshake, Plus, Star, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { RECRUITER_ROLES } from "@/lib/auth/guards";
import { companyDashboard } from "@/lib/services/analytics";
import { TREND_RANGES, toTrendRange } from "@/lib/periods";
import { PageHeader } from "@/components/app/page";
import { PeriodSelect } from "@/components/app/period-select";
import { ActionPanel, BottlenecksPanel, HealthPanel, PipelinePanel, RecommendedPanel, StatTile, UpcomingPanel } from "@/components/app/employer-dashboard";
import { Button } from "@/components/ui/button";
import { getSetting } from "@/lib/services/settings";

/** Employer dashboard (requirement 6.2). Every figure links to the records behind it. */
export default async function CompanyDashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const range = toTrendRange((await searchParams).range);
  const actor = await requirePortal("COMPANY");
  const [d, bottlenecksOn] = await Promise.all([companyDashboard(actor, range), getSetting("aiBottlenecks")]);
  // Recruiters can schedule right here; the form picks interviewers from the team.
  const canRecruit = RECRUITER_ROLES.includes(actor!.memberRole!);
  const members = canRecruit && d.toSchedule.total ? await db.orgMember.findMany({ where: { orgId: actor!.org!.id }, include: { user: { select: { id: true, name: true } } } }) : [];
  const applied = range === "all" ? "" : `applied=${range}`;
  const candidates = (stage?: string) => `/company/candidates?${[stage && `stage=${stage}`, applied].filter(Boolean).join("&")}`;
  return (
    <>
      <PageHeader title="Employer Dashboard"
        actions={<div className="flex items-center gap-2"><PeriodSelect value={range} basePath="/company" /><Button asChild><Link href="/company/jobs/new"><Plus /> Post a Job</Link></Button></div>} />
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
        {/* Gone while Hiring Bottleneck Detection is switched off (AI Control Center). */}
        {bottlenecksOn && <BottlenecksPanel rows={d.bottlenecks} />}
        <PipelinePanel rows={d.pipeline} inProgress={d.inProgress} />
        <ActionPanel actions={d.actions} tasks={d.tasks} toSchedule={canRecruit ? d.toSchedule.total : 0} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <RecommendedPanel candidates={d.recommended} className="xl:col-span-3" />
        <UpcomingPanel interviews={d.upcoming} toSchedule={d.toSchedule} team={canRecruit ? members.map((m) => ({ id: m.userId, name: m.user.name, role: m.role })) : undefined} className="xl:col-span-2" />
      </div>
    </>
  );
}
