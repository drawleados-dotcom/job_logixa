import { BadgeCheck, CalendarClock, ClipboardList, Handshake } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { analyticsReport } from "@/lib/services/admin-analytics";
import { funnelAnalytics } from "@/lib/services/admin-analytics-detail";
import { KpiCard } from "@/components/app/page";
import { BarsChart, DonutChart, FunnelViz, TrendChart } from "@/components/app/charts";
import { pct } from "@/lib/utils";
import { AnalyticsHeader, ChartCard, TableCard, readFilters, type AnalyticsParams } from "../parts";

export default async function FunnelAnalyticsPage({ searchParams }: { searchParams: Promise<AnalyticsParams> }) {
  const sp = await searchParams;
  const { range, segment } = readFilters(sp);
  const actor = await requirePortal("SUPER_ADMIN");
  const [{ funnel }, f] = await Promise.all([analyticsReport(actor, range, segment), funnelAnalytics(actor, range, segment)]);
  const [applied, interviewed, offered, , confirmed] = funnel.map((s) => s.value) as [number, number, number, number, number];
  const share = (n: number) => (applied ? `${pct(n, applied)}% of applications` : "No applications in this period");
  return (
    <>
      <AnalyticsHeader title="Cross-portal funnel" path="/admin/analytics/funnel" sp={sp} segments={["college", "batch", "industry"]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Applications" value={applied} icon={ClipboardList} hint="Sent in this period" />
        <KpiCard label="Interviewed" value={interviewed} icon={CalendarClock} hint={share(interviewed)} />
        <KpiCard label="Offered" value={offered} icon={Handshake} hint={share(offered)} />
        <KpiCard label="Verified Placements" value={confirmed} icon={BadgeCheck} tone="success" hint={share(confirmed)} />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <ChartCard title="Student → employer → college" description="Applications sent in this period, up to placements their college confirmed."><FunnelViz data={funnel} /></ChartCard>
        <ChartCard title="Applications over time" description="When they were sent."><TrendChart data={f.trend} series={[{ key: "applications", label: "Applications" }]} /></ChartCard>
      </div>
      <TableCard className="mt-5" title="Step by step" description="How many applications reach each step. An offer can be made without an interview." empty="No applications in this period."
        head={["Step", "Applications", "Of all applications", "Difference from the step before"]}
        rows={applied === 0 ? [] : funnel.map((s, i) => {
          const before = funnel[i - 1]?.value;
          return { key: s.name, cells: [<span key="name" className="font-medium">{s.name}</span>, s.value, `${pct(s.value, applied)}%`, before === undefined ? "—" : `${s.value > before ? "+" : ""}${s.value - before}`] };
        })} />
      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <ChartCard className="lg:col-span-3" title="Where they are now" description="The current stage of these applications."><BarsChart horizontal height={320} data={f.stages} series={[{ key: "value", label: "Applications" }]} /></ChartCard>
        <ChartCard className="lg:col-span-2" title="Where they came from" description="How students found the job."><DonutChart data={f.sources} /></ChartCard>
      </div>
    </>
  );
}
