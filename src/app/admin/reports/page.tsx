import { Download } from "lucide-react";
import { subDays } from "date-fns";
import { formatZoned as format } from "@/lib/dates";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader, FilterBar, FilterInput } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MetricDefinitions } from "@/components/app/metric-definitions";

const REPORTS = [
  { key: "users", title: "Users", body: "Registrations by role with verification, 2FA and last sign-in (filtered by registration date)." },
  { key: "organizations", title: "Employers & colleges", body: "Organizations with verification status, members, jobs, students and drives (by registration date)." },
  { key: "applications", title: "Applications", body: "Every application with company, candidate, college, stage and joining date (by application date)." },
  { key: "placements", title: "Offers & placements", body: "Offers with salary, decision, joining and college verification (by offer date)." },
];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requirePortal("SUPER_ADMIN");
  const sp = await searchParams;
  const from = sp.from ?? format(subDays(new Date(), 89), "yyyy-MM-dd");
  const to = sp.to ?? format(new Date(), "yyyy-MM-dd");
  const q = `from=${from}&to=${to}`;
  return (
    <>
      <PageHeader title="Reports & exports" back={{ href: "/admin/analytics", label: "Platform Analytics" }} description="Download platform reports as CSV or Excel. Every export is recorded in the audit log." />
      <FilterBar action="/admin/reports">
        <FilterInput label="From" name="from" type="date" defaultValue={from} className="max-w-[180px]" />
        <FilterInput label="To" name="to" type="date" defaultValue={to} className="max-w-[180px]" />
      </FilterBar>
      <div className="mb-6 grid gap-4 md:grid-cols-2">
        {REPORTS.map((r) => (
          <Card key={r.key}>
            <CardHeader><CardTitle>{r.title}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{r.body}</p>
              <div className="flex gap-2">
                <Button asChild variant="outline" size="sm"><a href={`/api/export/admin?report=${r.key}&${q}`}><Download /> CSV</a></Button>
                <Button asChild variant="outline" size="sm"><a href={`/api/export/admin?report=${r.key}&${q}&format=xlsx`}><Download /> Excel</a></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <MetricDefinitions />
    </>
  );
}
