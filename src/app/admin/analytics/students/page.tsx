import Link from "next/link";
import { ClipboardList, GraduationCap, UserCheck, UserPlus } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { analyticsReport } from "@/lib/services/admin-analytics";
import { studentAnalytics } from "@/lib/services/admin-analytics-detail";
import { KpiCard } from "@/components/app/page";
import { BarsChart, DonutChart, TrendChart } from "@/components/app/charts";
import { pct, plural } from "@/lib/utils";
import { AnalyticsHeader, ChartCard, StepsCard, TableCard, readFilters, type AnalyticsParams } from "../parts";

export default async function StudentAnalyticsPage({ searchParams }: { searchParams: Promise<AnalyticsParams> }) {
  const sp = await searchParams;
  const { range, segment: { college, batch } } = readFilters(sp);
  const actor = await requirePortal("SUPER_ADMIN");
  const [{ students: steps }, s] = await Promise.all([analyticsReport(actor, range, { college, batch }), studentAnalytics(actor, range, { college, batch })]);
  const [registered, completed, applicants] = steps.map((x) => x.value) as [number, number, number];
  const share = (n: number) => (registered ? `${Math.round(pct(n, registered))}% of new students` : "No new students in this period");
  return (
    <>
      <AnalyticsHeader title="Student analytics" path="/admin/analytics/students" sp={sp} segments={["college", "batch"]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="New Students" value={registered} icon={UserPlus} hint="Registered in this period" />
        <KpiCard label="Profile Completed" value={completed} icon={GraduationCap} tone="success" hint={share(completed)} />
        <KpiCard label="Applied to a Job" value={applicants} icon={ClipboardList} tone="success" hint={share(applicants)} />
        <KpiCard label="Active Students" value={s.active} icon={UserCheck} hint="Signed in during the last 30 days" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <StepsCard className="lg:col-span-2" title="Student engagement" description="Students who registered in this period, and how far they have come." steps={steps} />
        <ChartCard className="lg:col-span-3" title="Registrations and applications" description={`${plural(s.applications, "application")} in this period, from new and existing students.`}>
          <TrendChart data={s.trend} series={[{ key: "registrations", label: "Registrations" }, { key: "applications", label: "Applications" }]} />
        </ChartCard>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <ChartCard title="Placement status" description="New students, as they stand today."><DonutChart data={s.placement} /></ChartCard>
        <ChartCard title="Batch" description="New students by graduation year."><BarsChart data={s.batches} series={[{ key: "value", label: "Students" }]} /></ChartCard>
        <ChartCard title="Top skills" description="On the profiles of new students."><BarsChart horizontal data={s.skills} series={[{ key: "value", label: "Students" }]} /></ChartCard>
      </div>
      <TableCard className="mt-5" title="Most active applicants" description="Students who sent the most applications in this period." empty="No applications in this period."
        head={["Student", "College", "Batch", "Applications", "Placed"]}
        rows={s.topApplicants.map((t) => ({ key: t.id, cells: [
          <Link key="name" href={`/admin/students/all?q=${encodeURIComponent(t.email)}`} className="font-medium hover:text-primary">{t.name}</Link>,
          t.college ?? "—", t.batch ?? "—", t.applications, t.placed ? "Yes" : "No",
        ] }))} />
    </>
  );
}
