import Link from "next/link";
import { requirePortal } from "@/lib/auth/current";
import { listDriveInvitesForCompany } from "@/lib/services/drives";
import { campusOverview } from "@/lib/services/campus";
import { RECRUITER_ROLES } from "@/lib/permissions";
import { PageHeader, StatusBadge, EmptyState, DL } from "@/components/app/page";
import { StatTile } from "@/components/app/employer-dashboard";
import { Colleges } from "./colleges";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/app/action-button";
import { respondDriveAction } from "@/server/actions/company";
import { startOfDay } from "@/lib/dates";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import { CalendarClock, GraduationCap, Handshake, Megaphone, Plus } from "lucide-react";
import { listParams } from "@/lib/list-params";

export const metadata = { title: "Campus Drives" };

export default async function CompanyDrives({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams, { tab: ["colleges"], partner: ["1"] });
  const actor = await requirePortal("COMPANY");
  const colleges = sp.tab === "colleges";
  const canRecruit = RECRUITER_ROLES.includes(actor!.memberRole!);
  const [overview, invites] = await Promise.all([campusOverview(actor), colleges ? [] : listDriveInvitesForCompany(actor)]);
  const today = startOfDay(new Date());
  const live = (status: string) => !["COMPLETED", "CANCELLED", "DRAFT"].includes(status);
  const upcoming = invites.filter((i) => i.status === "ACCEPTED" && live(i.drive.status) && i.drive.driveDate >= today).sort((a, b) => +a.drive.driveDate - +b.drive.driveDate).slice(0, 4);
  const tab = (on: boolean) => cn("inline-flex h-10 items-center rounded-full px-4 text-sm font-medium", on ? "bg-primary text-primary-foreground" : "border bg-card hover:bg-muted");
  return (
    <>
      <PageHeader title="Campus recruitment" description="Placement drives and colleges on Talentsphere. Accept a drive invitation to post drive-specific roles."
        actions={<nav aria-label="Campus recruitment" className="flex gap-2"><Link href="/company/drives" scroll={false} aria-current={!colleges ? "page" : undefined} className={tab(!colleges)}>Drives</Link><Link href="/company/drives?tab=colleges" scroll={false} aria-current={colleges ? "page" : undefined} className={tab(colleges)}>Colleges</Link></nav>} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Partner Colleges" value={overview.partners} icon={Handshake} href="/company/drives?tab=colleges&partner=1" active={colleges && !!sp.partner} />
        <StatTile label="Active Campus Drives" value={overview.activeDrives} icon={Megaphone} href="/company/drives" />
        <StatTile label="Registered Students" value={overview.registered} icon={GraduationCap} />
        <StatTile label="Campus Interviews" value={overview.interviews} icon={CalendarClock} href="/company/interviews?when=all" />
      </div>
      {upcoming.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 text-base font-semibold">Upcoming drives</h2>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-4">{upcoming.map((i) => (
            <li key={i.id}><a href={`#drive-${i.id}`} className="block h-full rounded-3xl"><Card className="h-full p-4 transition-shadow hover:shadow-lg">
              <div className="text-sm font-semibold text-primary">{formatDate(i.drive.driveDate)}</div>
              <div className="mt-1 truncate font-medium">{i.drive.title}</div>
              <div className="truncate text-xs text-muted-foreground">{i.drive.college.name} · {i.drive._count.registrations} registered</div>
            </Card></a></li>
          ))}</ul>
        </section>
      )}
      {colleges ? <Colleges sp={sp} canRecruit={canRecruit} /> : invites.length === 0 ? <EmptyState icon={Megaphone} title="No drive invitations yet" description="Colleges on Talentsphere can invite you to their campus placement drives." /> : (
        <div className="space-y-4">
          {invites.map((i) => (
            <Card key={i.id} id={`drive-${i.id}`} className="scroll-mt-24">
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
                    {canRecruit && !["COMPLETED", "CANCELLED"].includes(i.drive.status) && <Button asChild size="sm"><Link href={`/company/jobs/new?driveId=${i.driveId}`}><Plus /> Add role to drive</Link></Button>}
                  </div>
                )}
                {canRecruit && i.status === "INVITED" && !["COMPLETED", "CANCELLED"].includes(i.drive.status) && (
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
