import { requirePortal } from "@/lib/auth/current";
import { collegeAnalytics } from "@/lib/services/analytics";
import { PageHeader, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { BarsChart } from "@/components/app/charts";
import { formatMoney } from "@/lib/utils";
import { Download } from "lucide-react";
import { QueryForm } from "@/components/app/in-page";
import { MetricDefinitions } from "@/components/app/metric-definitions";

export default async function CollegeAnalytics({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const { year } = await searchParams;
  const y = Number(year) || undefined;
  const a = await collegeAnalytics(await requirePortal("COLLEGE"), { year: y });
  const eligibleRows = Object.values(a.eligibilityReport.reduce<Record<string, { dept: string; total: number; eligible: number; cgpaSum: number; cgpaN: number; backlog: number }>>((m, r) => {
    const g = (m[r.dept || "—"] ??= { dept: r.dept || "—", total: 0, eligible: 0, cgpaSum: 0, cgpaN: 0, backlog: 0 });
    g.total++; if (r.eligible) g.eligible++; if (r.cgpa != null) { g.cgpaSum += r.cgpa; g.cgpaN++; } if (r.backlogs > 0) g.backlog++;
    return m;
  }, {}));
  return (
    <>
      <PageHeader title="Placement analytics" description={y ? `Batch ${y}` : "All batches"} actions={<>
        <QueryForm className="flex gap-2"><input name="year" type="number" placeholder="Batch year" defaultValue={year} className="h-9 w-32 rounded-xl border px-2 text-sm" /><Button type="submit" variant="outline">Filter</Button></QueryForm>
        <Button asChild variant="outline"><a href="/api/export/college-students"><Download /> CSV</a></Button>
        <Button asChild variant="outline"><a href="/api/export/college-students?format=xlsx"><Download /> Excel</a></Button>
      </>} />
      <div className="grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 min-[1700px]:grid-cols-6">
        <KpiCard label="Students" value={a.total} />
        <KpiCard label="Placed" value={a.placed} tone="success" />
        <KpiCard label="Placement %" value={`${a.placementPct}%`} hint="of eligible" />
        <KpiCard label="Average package" value={formatMoney(a.avgPackage)} />
        <KpiCard label="Highest package" value={formatMoney(a.highestPackage)} tone="success" />
        <KpiCard label="Internship participation" value={`${a.internshipParticipation}%`} hint={`${a.internsCount} students`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Department-wise placements</CardTitle></CardHeader><CardContent><BarsChart data={a.byDepartment} series={[{ key: "placed", label: "Placed" }, { key: "unplaced", label: "Unplaced" }]} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Company-wise hiring</CardTitle></CardHeader><CardContent><BarsChart data={a.companies} xKey="name" series={[{ key: "hires", label: "Hires" }]} horizontal /></CardContent></Card>
        <Card><CardHeader><CardTitle>Course-wise placements</CardTitle></CardHeader><CardContent><BarsChart data={a.byCourse} series={[{ key: "placed", label: "Placed" }, { key: "total", label: "Students" }]} horizontal /></CardContent></Card>
        <Card><CardHeader><CardTitle>Year-wise comparison</CardTitle></CardHeader><CardContent><BarsChart data={a.byYear} series={[{ key: "placed", label: "Placed" }, { key: "total", label: "Students" }]} /></CardContent></Card>
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>Eligibility report</CardTitle></CardHeader><CardContent>
        <Table><THead><TR><TH>Department</TH><TH>Students</TH><TH>Eligible</TH><TH>Avg CGPA</TH><TH>With backlogs</TH><TH>Placement %</TH></TR></THead>
          <TBody>{eligibleRows.map((r) => <TR key={r.dept}><TD className="font-medium">{r.dept}</TD><TD>{r.total}</TD><TD>{r.eligible}</TD><TD>{r.cgpaN ? (r.cgpaSum / r.cgpaN).toFixed(2) : "—"}</TD><TD>{r.backlog}</TD><TD>{a.byDepartment.find((d) => d.name === r.dept)?.pct ?? 0}%</TD></TR>)}</TBody></Table>
      </CardContent></Card>
      <div className="mt-6"><MetricDefinitions /></div>
    </>
  );
}
