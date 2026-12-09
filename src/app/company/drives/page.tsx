import Link from "next/link";
import { getActor } from "@/lib/auth/current";
import { listDriveInvitesForCompany } from "@/lib/services/drives";
import { PageHeader, StatusBadge, EmptyState, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/app/action-button";
import { respondDriveAction } from "@/server/actions/company";
import { formatDate, formatDateTime } from "@/lib/utils";
import { Megaphone, Plus } from "lucide-react";

export default async function CompanyDrives() {
  const invites = await listDriveInvitesForCompany(await getActor());
  return (
    <>
      <PageHeader title="Campus drives" description="Placement drive invitations from colleges. Accept to post drive-specific roles." />
      {invites.length === 0 ? <EmptyState icon={Megaphone} title="No drive invitations yet" description="Colleges on Logixa can invite you to their campus placement drives." /> : (
        <div className="space-y-4">
          {invites.map((i) => (
            <Card key={i.id}>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0">
                <div><CardTitle>{i.drive.title}</CardTitle><p className="text-sm text-muted-foreground">{i.drive.college.name}{i.drive.college.city && `, ${i.drive.college.city}`} · {formatDate(i.drive.driveDate)}</p></div>
                <div className="flex flex-wrap gap-1"><StatusBadge status={i.status} /><StatusBadge status={i.drive.status} /></div>
              </CardHeader>
              <CardContent className="space-y-4">
                {i.message && <p className="rounded-md bg-muted/50 p-2 text-sm">“{i.message}”</p>}
                <DL items={[["Departments", i.drive.departments.map((d) => d.department.code).join(", ") || "All"], ["Batches", i.drive.graduationYears.join(", ") || "All"], ["Min CGPA", i.drive.minCgpa?.toString() ?? "—"], ["Registered students", i.drive._count.registrations], ["Venue", i.drive.venue], ["Registration closes", formatDate(i.drive.registrationDeadline)]]} />
                {i.drive.schedule.length > 0 && <div className="text-sm"><div className="mb-1 font-medium">Schedule</div><ul className="space-y-1">{i.drive.schedule.map((s) => <li key={s.id}>{formatDateTime(s.startsAt)} — {s.title}{s.venue && ` (${s.venue})`}</li>)}</ul></div>}
                {i.status === "ACCEPTED" && (
                  <div className="space-y-2">
                    <div className="text-sm font-medium">Your roles in this drive</div>
                    {i.drive.jobs.length === 0 ? <p className="text-sm text-muted-foreground">No roles yet.</p> : i.drive.jobs.map((j) => <div key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2 text-sm"><Link href={`/company/jobs/${j.id}`} className="font-medium hover:text-primary">{j.title}</Link><span className="flex items-center gap-2"><StatusBadge status={j.status} /><Link href={`/company/candidates?driveId=${i.driveId}`} className="text-primary">{j._count.applications} applicants</Link></span></div>)}
                    {!["COMPLETED", "CANCELLED"].includes(i.drive.status) && <Button asChild size="sm"><Link href={`/company/jobs/new?driveId=${i.driveId}`}><Plus /> Add role to drive</Link></Button>}
                  </div>
                )}
                {i.status === "INVITED" && !["COMPLETED", "CANCELLED"].includes(i.drive.status) && (
                  <div className="flex flex-wrap gap-2"><ActionButton action={respondDriveAction.bind(null, i.id, true)}>Accept invitation</ActionButton><ActionButton variant="outline" confirm="Decline this drive?" action={respondDriveAction.bind(null, i.id, false)}>Decline</ActionButton></div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
