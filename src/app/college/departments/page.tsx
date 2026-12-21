import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader, EmptyState, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { deleteDepartmentAction, deleteCourseAction, currentAcademicYearAction, deleteAcademicYearAction } from "@/server/actions/college";
import { DepartmentDialog, CourseDialog, AcademicYearForm } from "./forms";
import { formatDate, pct } from "@/lib/utils";
import { School, Trash2 } from "lucide-react";
import Link from "next/link";

export default async function Departments() {
  const actor = await requirePortal("COLLEGE");
  const orgId = actor!.org!.id;
  const [depts, years, stats] = await Promise.all([
    db.department.findMany({ where: { orgId }, include: { courses: true }, orderBy: { name: "asc" } }),
    db.academicYear.findMany({ where: { orgId }, orderBy: { startDate: "desc" } }),
    db.studentProfile.groupBy({ by: ["departmentId", "placementStatus"], where: { collegeId: orgId, collegeLinkStatus: "VERIFIED", departmentId: { not: null } }, _count: true }),
  ]);
  const st = (id: string) => {
    const rows = stats.filter((s) => s.departmentId === id);
    const total = rows.reduce((a, r) => a + r._count, 0);
    const placed = rows.find((r) => r.placementStatus === "PLACED")?._count ?? 0;
    return { total, placed, pct: pct(placed, total) };
  };
  return (
    <>
      <PageHeader title="Departments" description="Departments, courses, heads and academic years." actions={<DepartmentDialog />} />
      {depts.length === 0 ? <EmptyState icon={School} title="No departments" description="Add departments to organise students and drives." /> : (
        <Card className="mb-6"><Table>
          <THead><TR><TH>Department</TH><TH>Head</TH><TH>Courses</TH><TH>Students</TH><TH>Placed</TH><TH></TH></TR></THead>
          <TBody>{depts.map((d) => { const s = st(d.id); return (
            <TR key={d.id}>
              <TD><div className="font-medium">{d.name}</div><div className="text-xs text-muted-foreground">{d.code}</div></TD>
              <TD>{d.headName ?? "—"}<div className="text-xs text-muted-foreground">{d.headEmail}</div></TD>
              <TD><div className="flex flex-col gap-1">{d.courses.map((c) => <span key={c.id} className="flex items-center gap-1 text-sm">{c.name} <span className="text-xs text-muted-foreground">({c.durationYears}y)</span><ActionButton size="icon" variant="ghost" className="h-6 w-6" confirm="Delete course?" action={deleteCourseAction.bind(null, c.id)}><Trash2 className="h-3 w-3" /></ActionButton></span>)}<CourseDialog departmentId={d.id} /></div></TD>
              <TD><Link href={`/college/students?department=${d.id}`} className="text-primary hover:underline">{s.total}</Link></TD>
              <TD>{s.placed} <span className="text-xs text-muted-foreground">({s.pct}%)</span></TD>
              <TD><div className="flex gap-1"><DepartmentDialog dept={d} /><ActionButton size="sm" variant="ghost" className="text-destructive" confirm={`Delete ${d.name}?`} action={deleteDepartmentAction.bind(null, d.id)}>Delete</ActionButton></div></TD>
            </TR>); })}</TBody>
        </Table></Card>
      )}
      <Card><CardHeader><CardTitle>Academic years</CardTitle></CardHeader><CardContent className="space-y-4">
        <AcademicYearForm />
        <ul className="divide-y">{years.map((y) => <li key={y.id} className="flex items-center justify-between py-2 text-sm"><span><b>{y.label}</b> · {formatDate(y.startDate)} – {formatDate(y.endDate)} {y.isCurrent && <StatusBadge status="ACTIVE" label="Current" />}</span><span className="flex gap-1">{!y.isCurrent && <ActionButton size="sm" variant="outline" action={currentAcademicYearAction.bind(null, y.id)}>Set current</ActionButton>}<ActionButton size="sm" variant="ghost" confirm="Delete academic year?" action={deleteAcademicYearAction.bind(null, y.id)}>Delete</ActionButton></span></li>)}</ul>
      </CardContent></Card>
    </>
  );
}
