import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { getDriveForCollege } from "@/lib/services/drives";
import { NotFoundError } from "@/lib/errors";
import { PageHeader, StatusBadge, DL, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { driveStatusAction, deleteScheduleItemAction } from "@/server/actions/college";
import { STAGE_LABEL } from "@/lib/constants";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { DriveDialog } from "../drive-form";
import { InviteCompanyForm, ScheduleForm } from "./forms";
import { Trash2 } from "lucide-react";

export default async function CollegeDrive({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("COLLEGE");
  let data;
  try { data = await getDriveForCollege(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { drive, eligibleCount } = data;
  const [departments, companies] = await Promise.all([
    db.department.findMany({ where: { orgId: actor!.org!.id }, select: { id: true, name: true, code: true } }),
    db.organization.findMany({ where: { type: "COMPANY", status: "VERIFIED", id: { notIn: drive.companies.map((c) => c.companyId) } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const open = !["COMPLETED", "CANCELLED"].includes(drive.status);
  const shortlisted = drive.applications.filter((a) => !["NEW", "SCREENING", "REJECTED", "WITHDRAWN"].includes(a.stage));
  const placed = drive.applications.filter((a) => a.stage === "HIRED");
  return (
    <>
      <PageHeader title={drive.title} back={{ href: "/college/drives", label: "Drives" }} description={<span className="flex items-center gap-2"><StatusBadge status={drive.status} /> {formatDate(drive.driveDate)}{drive.venue && ` · ${drive.venue}`}</span>}
        actions={<>
          {open && <DriveDialog departments={departments} drive={JSON.parse(JSON.stringify(drive))} />}
          {drive.status === "DRAFT" && <ActionButton confirm={`Publish and notify ${eligibleCount} eligible student(s)?`} action={driveStatusAction.bind(null, drive.id, "PUBLISHED")}>Publish & notify</ActionButton>}
          {drive.status === "PUBLISHED" && <ActionButton variant="outline" action={driveStatusAction.bind(null, drive.id, "ONGOING")}>Mark ongoing</ActionButton>}
          {["PUBLISHED", "ONGOING"].includes(drive.status) && <ActionButton variant="outline" action={driveStatusAction.bind(null, drive.id, "COMPLETED")}>Complete</ActionButton>}
          {open && <ActionButton variant="ghost" className="text-destructive" confirm="Cancel this drive?" action={driveStatusAction.bind(null, drive.id, "CANCELLED")}>Cancel</ActionButton>}
        </>} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard label="Eligible" value={eligibleCount} />
        <KpiCard label="Registered" value={drive.registrations.length} />
        <KpiCard label="Companies" value={drive.companies.filter((c) => c.status === "ACCEPTED").length} />
        <KpiCard label="Applications" value={drive.applications.length} />
        <KpiCard label="Shortlisted+" value={shortlisted.length} />
        <KpiCard label="Placed" value={placed.length} tone="success" />
      </div>
      <Tabs defaultValue="companies">
        <TabsList><TabsTrigger value="companies">Companies</TabsTrigger><TabsTrigger value="schedule">Schedule</TabsTrigger><TabsTrigger value="registrations">Registrations</TabsTrigger><TabsTrigger value="shortlists">Shortlists & interviews</TabsTrigger><TabsTrigger value="offers">Offers & placements</TabsTrigger><TabsTrigger value="details">Details</TabsTrigger></TabsList>
        <TabsContent value="companies"><Card><CardContent className="space-y-4 pt-5">
          {open && <InviteCompanyForm driveId={drive.id} companies={companies} />}
          <Table><THead><TR><TH>Company</TH><TH>Status</TH><TH>Roles</TH><TH>Responded</TH></TR></THead><TBody>
            {drive.companies.map((c) => <TR key={c.id}><TD className="font-medium">{c.company.name}</TD><TD><StatusBadge status={c.status} /></TD><TD>{drive.jobs.filter((j) => j.org.name === c.company.name).map((j) => `${j.title} (${j._count.applications})`).join(", ") || "—"}</TD><TD>{formatDate(c.respondedAt)}</TD></TR>)}
          </TBody></Table>
        </CardContent></Card></TabsContent>
        <TabsContent value="schedule"><Card><CardContent className="space-y-4 pt-5">
          {open && <ScheduleForm driveId={drive.id} />}
          <ul className="divide-y">{drive.schedule.map((s) => <li key={s.id} className="flex items-center justify-between py-2 text-sm"><span><b>{s.title}</b> · {formatDateTime(s.startsAt)}{s.venue && ` · ${s.venue}`}</span>{open && <ActionButton size="icon" variant="ghost" action={deleteScheduleItemAction.bind(null, s.id, drive.id)}><Trash2 /></ActionButton>}</li>)}</ul>
          {drive.schedule.length === 0 && <p className="text-sm text-muted-foreground">No schedule items yet.</p>}
        </CardContent></Card></TabsContent>
        <TabsContent value="registrations"><Card>
          <Table><THead><TR><TH>Student</TH><TH>Dept</TH><TH>CGPA</TH><TH>Registered</TH></TR></THead><TBody>
            {drive.registrations.map((r) => <TR key={r.id}><TD><Link href={`/college/students/${r.studentId}`} className="font-medium hover:text-primary">{r.student.user.name}</Link></TD><TD>{r.student.department?.code}</TD><TD>{r.student.cgpa?.toString()}</TD><TD>{formatDateTime(r.createdAt)}</TD></TR>)}
          </TBody></Table>
          {drive.registrations.length === 0 && <p className="p-4 text-sm text-muted-foreground">No registrations yet.</p>}
        </Card></TabsContent>
        <TabsContent value="shortlists"><Card>
          <Table><THead><TR><TH>Student</TH><TH>Company</TH><TH>Role</TH><TH>Stage</TH></TR></THead><TBody>
            {drive.applications.map((a) => <TR key={a.id}><TD>{a.student.user.name}</TD><TD>{a.job.org.name}</TD><TD>{a.job.title}</TD><TD><StatusBadge status={a.stage} label={STAGE_LABEL[a.stage]} /></TD></TR>)}
          </TBody></Table>
          {drive.applications.length === 0 && <p className="p-4 text-sm text-muted-foreground">No applications yet.</p>}
        </Card></TabsContent>
        <TabsContent value="offers"><Card>
          <Table><THead><TR><TH>Student</TH><TH>Company</TH><TH>Offer</TH><TH>Status</TH></TR></THead><TBody>
            {drive.applications.filter((a) => a.offer && a.offer.status !== "DRAFT").map((a) => <TR key={a.id}><TD>{a.student.user.name}</TD><TD>{a.job.org.name}</TD><TD>{formatMoney(a.offer!.salary, a.offer!.currency)}</TD><TD><StatusBadge status={a.stage === "HIRED" ? "HIRED" : a.offer!.status} /></TD></TR>)}
          </TBody></Table>
        </Card></TabsContent>
        <TabsContent value="details"><Card><CardHeader><CardTitle>Eligibility</CardTitle></CardHeader><CardContent>
          <DL items={[["Departments", drive.departments.map((d) => d.department.code).join(", ") || "All"], ["Batches", drive.graduationYears.join(", ") || "All"], ["Min CGPA", drive.minCgpa?.toString() ?? "—"], ["Max backlogs", drive.maxBacklogs ?? "Any"], ["Registration closes", formatDate(drive.registrationDeadline)]]} />
          {drive.description && <p className="mt-4 text-sm">{drive.description}</p>}
        </CardContent></Card></TabsContent>
      </Tabs>
    </>
  );
}
