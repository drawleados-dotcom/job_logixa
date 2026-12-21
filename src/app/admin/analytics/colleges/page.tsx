import Link from "next/link";
import { BadgeCheck, CalendarDays, GraduationCap, School } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { collegePerformance } from "@/lib/services/admin-analytics";
import { KpiCard } from "@/components/app/page";
import { BarsChart } from "@/components/app/charts";
import { pct, plural } from "@/lib/utils";
import { AnalyticsHeader, ChartCard, TableCard, readFilters, type AnalyticsParams } from "../parts";

const TOP = 8;

export default async function CollegeAnalyticsPage({ searchParams }: { searchParams: Promise<AnalyticsParams> }) {
  const sp = await searchParams;
  const { range, segment: { college, batch } } = readFilters(sp);
  const colleges = await collegePerformance(await requirePortal("SUPER_ADMIN"), range, { college, batch });
  const total = (key: "students" | "drives" | "registrations" | "placed") => colleges.reduce((s, c) => s + c[key], 0);
  const students = total("students"), placed = total("placed");
  const top = (key: "students" | "registrations" | "rate") => colleges.filter((c) => c[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, TOP);
  return (
    <>
      <AnalyticsHeader title="College performance" path="/admin/analytics/colleges" sp={sp} segments={["college", "batch"]} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Verified Colleges" value={colleges.length} icon={School} />
        <KpiCard label="Students" value={students} icon={GraduationCap} hint="Confirmed by their college" />
        <KpiCard label="Drive Registrations" value={total("registrations")} icon={CalendarDays} hint={`${plural(total("drives"), "drive")} held in this period`} />
        <KpiCard label="Students Placed" value={placed} icon={BadgeCheck} tone="success" hint={students ? `${pct(placed, students)}% placement rate` : "No students yet"} />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <ChartCard title="Placement rate" description="Highest first, in % of the college's students."><BarsChart horizontal data={top("rate")} series={[{ key: "rate", label: "Placement rate (%)" }]} /></ChartCard>
        <ChartCard title="Students and placements" description="Colleges with the most students."><BarsChart horizontal data={top("students")} series={[{ key: "students", label: "Students" }, { key: "placed", label: "Placed" }]} /></ChartCard>
        <ChartCard title="Drive registrations" description="For drives held in this period."><BarsChart horizontal data={top("registrations")} series={[{ key: "registrations", label: "Registrations" }]} /></ChartCard>
      </div>
      <TableCard className="mt-5" title="Colleges compared" description="Students and placements are as they stand today. Drives and registrations are for drives held in this period." empty="No verified colleges yet."
        head={["College", "Students", "Drives", "Drive registrations", "Placed", "Placement rate"]}
        rows={colleges.map((c) => ({ key: c.id, cells: [
          <Link key="name" href={`/admin/colleges/${c.id}`} className="font-medium hover:text-primary">{c.name}</Link>,
          c.students, c.drives, c.registrations, c.placed, c.students ? `${c.rate}%` : "—",
        ] }))} />
    </>
  );
}
