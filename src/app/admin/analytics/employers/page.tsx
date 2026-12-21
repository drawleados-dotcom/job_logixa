import Link from "next/link";
import { BadgeCheck, Briefcase, CalendarClock, Users } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { analyticsReport } from "@/lib/services/admin-analytics";
import { employerAnalytics } from "@/lib/services/admin-analytics-detail";
import { KpiCard } from "@/components/app/page";
import { DonutChart, TrendChart } from "@/components/app/charts";
import { pct } from "@/lib/utils";
import { AnalyticsHeader, ChartCard, StepsCard, TableCard, readFilters, type AnalyticsParams } from "../parts";

export default async function EmployerAnalyticsPage({ searchParams }: { searchParams: Promise<AnalyticsParams> }) {
  const sp = await searchParams;
  const { range, segment: { industry } } = readFilters(sp);
  const actor = await requirePortal("SUPER_ADMIN");
  const [{ employers: r }, e] = await Promise.all([analyticsReport(actor, range, { industry }), employerAnalytics(actor, range, { industry })]);
  const [published, withApplicants, withInterviews] = r.steps.map((x) => x.value) as [number, number, number, number];
  const share = (n: number) => (published ? `${Math.round(pct(n, published))}% of jobs published` : "No jobs published in this period");
  return (
    <>
      <AnalyticsHeader title="Employer conversion" path="/admin/analytics/employers" sp={sp} segments={["industry"]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Jobs Published" value={published} icon={Briefcase} hint="In this period" />
        <KpiCard label="Jobs With Applicants" value={withApplicants} icon={Users} hint={share(withApplicants)} />
        <KpiCard label="Jobs With Interviews" value={withInterviews} icon={CalendarClock} hint={share(withInterviews)} />
        <KpiCard label="Offers Sent" value={r.offers} icon={BadgeCheck} tone="success" hint="In this period, for any job" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <StepsCard className="lg:col-span-2" title="From job to offer" description="Jobs published in this period, and what they led to." steps={r.steps} />
        <ChartCard className="lg:col-span-3" title="Jobs and offers" description="Jobs published and offers sent over time.">
          <TrendChart data={e.trend} series={[{ key: "jobs", label: "Jobs published" }, { key: "offers", label: "Offers sent" }]} />
        </ChartCard>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <ChartCard title="Job types" description="Jobs published in this period."><DonutChart data={e.jobTypes} /></ChartCard>
        <ChartCard title="Replies to offers" description="Offers sent in this period, as they stand today."><DonutChart data={e.offerStatus} /></ChartCard>
      </div>
      <TableCard className="mt-5" title="Employers compared" description="Candidates for the jobs each employer published in this period." empty="No jobs were published in this period."
        head={["Employer", "Industry", "Jobs", "Applications", "Interviewed", "Offered", "Accepted", "Offer rate"]}
        rows={e.employers.map((c) => ({ key: c.id, cells: [
          <Link key="name" href={`/admin/companies/${c.id}`} className="font-medium hover:text-primary">{c.name}</Link>,
          c.industry ?? "—", c.jobs, c.applications, c.interviewed, c.offered, c.accepted, c.applications ? `${pct(c.offered, c.applications)}%` : "—",
        ] }))} />
    </>
  );
}
