import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";
import { getDriveForStudent } from "@/lib/services/drives";
import { NotFoundError } from "@/lib/errors";
import { PageHeader, StatusBadge, StudentStageBadge, DL } from "@/components/app/page";
import { toStudentStage } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/app/action-button";
import { registerDriveAction, unregisterDriveAction } from "@/server/actions/student";
import { formatDate, formatDateTime, formatSalaryRange } from "@/lib/utils";
import { deadlinePassed } from "@/lib/job-status";

export default async function StudentDrive({ params }: { params: Promise<{ id: string }> }) {
  let data;
  try { data = await getDriveForStudent(await requirePortal("STUDENT"), (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { drive, registered, eligibility } = data;
  const open = ["PUBLISHED", "ONGOING"].includes(drive.status) && !deadlinePassed(drive.registrationDeadline);
  return (
    <>
      <PageHeader title={drive.title} description={`${drive.college.name} · ${formatDate(drive.driveDate)}`} back={{ href: "/student/drives", label: "Placement drives" }}
        actions={registered ? <ActionButton variant="outline" confirm="Cancel your registration?" action={unregisterDriveAction.bind(null, drive.id)}>Unregister</ActionButton>
          : <ActionButton disabled={!eligibility.eligible || !open} action={registerDriveAction.bind(null, drive.id)}>Register for drive</ActionButton>} />
      {!eligibility.eligible && <div className="mb-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">Not eligible: {eligibility.reasons.join("; ")}</div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card><CardHeader><CardTitle>Roles in this drive</CardTitle></CardHeader><CardContent className="space-y-3">
            {drive.jobs.length === 0 ? <p className="text-sm text-muted-foreground">Participating companies haven&apos;t posted roles yet. You&apos;ll be notified.</p> : drive.jobs.map((j) => (
              <div key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3">
                <div><div className="font-medium">{j.title}</div><div className="text-sm text-muted-foreground">{j.org.name} · {formatSalaryRange(j.salaryMin, j.salaryMax, j.currency)}</div></div>
                {j.applications[0] ? <Link href={`/student/applications/${j.applications[0].id}`}><StudentStageBadge stage={toStudentStage(j.applications[0].stage, false)} /></Link>
                  : registered ? <Button asChild size="sm"><Link href={`/student/jobs/${j.id}`}>View & apply</Link></Button> : <span className="text-xs text-muted-foreground">Register to apply</span>}
              </div>
            ))}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Schedule</CardTitle></CardHeader><CardContent>
            {drive.schedule.length === 0 ? <p className="text-sm text-muted-foreground">Schedule not published yet.</p> : <ol className="space-y-3">{drive.schedule.map((s) => <li key={s.id} className="rounded-2xl border p-3"><div className="font-medium">{s.title}</div><div className="text-sm text-muted-foreground">{formatDateTime(s.startsAt)}{s.venue && ` · ${s.venue}`}</div>{s.description && <p className="text-sm">{s.description}</p>}</li>)}</ol>}
          </CardContent></Card>
        </div>
        <Card className="h-fit"><CardHeader><CardTitle>Details</CardTitle></CardHeader><CardContent>
          <DL className="sm:grid-cols-1" items={[["Status", <StatusBadge key="s" status={drive.status} />], ["Venue", drive.venue], ["Register by", formatDate(drive.registrationDeadline)], ["Min CGPA", drive.minCgpa?.toString() ?? "None"], ["Max backlogs", drive.maxBacklogs ?? "Any"], ["Batches", drive.graduationYears.join(", ") || "All"], ["Departments", drive.departments.map((d) => d.department.code).join(", ") || "All"], ["Companies", drive.companies.map((c) => c.company.name).join(", ") || "TBA"]]} />
          {drive.description && <p className="mt-4 text-sm">{drive.description}</p>}
        </CardContent></Card>
      </div>
    </>
  );
}
