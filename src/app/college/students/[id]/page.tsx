import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";
import { getCollegeStudent, collegeOptions } from "@/lib/services/college";
import { NotFoundError } from "@/lib/errors";
import { privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/app/action-button";
import { removeCollegeStudentAction, verifyAcademicsAction } from "@/server/actions/college";
import { BadgeCheck } from "lucide-react";
import { humanize } from "@/lib/utils";
import { STAGE_LABEL } from "@/lib/constants";
import { formatDate, formatMoney, schoolScore } from "@/lib/utils";
import { StudentRecordForm } from "./record-form";
import { Lock } from "lucide-react";

export default async function CollegeStudent({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("COLLEGE");
  let data;
  try { data = await getCollegeStudent(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { student: s, consent } = data;
  const [opts, resumes, documents] = await Promise.all([
    collegeOptions(actor!.org!.id),
    Promise.all(s.resumes.map(async (r) => ({ ...r, url: await privateUrl(r.fileKey) }))),
    Promise.all(s.documents.map(async (d) => ({ ...d, url: await privateUrl(d.fileKey, d.name) }))),
  ]);
  return (
    <>
      <PageHeader title={s.user.name} description={`${s.user.email}${s.rollNumber ? ` · ${s.rollNumber}` : ""}`} back={{ href: "/college/students", label: "Students" }}
        actions={<><StatusBadge status={s.placementStatus} /><StatusBadge status={s.collegeLinkStatus} /><ActionButton variant="ghost" className="text-destructive" confirm="Unlink this student from your college?" action={removeCollegeStudentAction.bind(null, s.id)} redirectTo="/college/students">Unlink</ActionButton></>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card><CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>Academic & placement record</CardTitle>
            {s.collegeLinkStatus === "VERIFIED" && (s.academicVerifiedAt
              ? <span className="flex items-center gap-2 text-sm text-success"><BadgeCheck className="h-4 w-4" /> Verified {formatDate(s.academicVerifiedAt)} <ActionButton size="sm" variant="ghost" action={verifyAcademicsAction.bind(null, s.id, false)}>Clear</ActionButton></span>
              : <ActionButton size="sm" confirm="Confirm the CGPA, backlogs, batch and branch below match your records?" action={verifyAcademicsAction.bind(null, s.id, true)}><BadgeCheck /> Verify academics</ActionButton>)}
          </CardHeader><CardContent>
            <p className="mb-3 text-sm text-muted-foreground">Student-entered: {[s.degree, s.branch].filter(Boolean).join(" · ") || "degree/branch not set"}{s.collegeName ? ` · ${s.collegeName}` : ""}</p>
            <StudentRecordForm id={s.id} departments={opts.departments} courses={opts.courses} values={JSON.parse(JSON.stringify({ departmentId: s.departmentId, courseId: s.courseId, rollNumber: s.rollNumber, enrollmentYear: s.enrollmentYear, graduationYear: s.graduationYear, cgpa: s.cgpa, activeBacklogs: s.activeBacklogs, placementEligible: s.placementEligible, placementStatus: s.placementStatus }))} />
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Applications</CardTitle></CardHeader><CardContent>
            {!consent ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock className="h-4 w-4" /> The student hasn&apos;t consented to share applications, resumes and portfolio with the college.</p>
              : s.applications.length === 0 ? <p className="text-sm text-muted-foreground">No applications.</p>
              : <ul className="divide-y text-sm">{s.applications.map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span><b>{a.job.title}</b> · {a.job.org.name}</span><span className="flex items-center gap-2">{a.offer && a.offer.status !== "DRAFT" && <span className="text-xs">{formatMoney(a.offer.salary, a.offer.currency)} ({a.offer.status.toLowerCase()})</span>}<StatusBadge status={a.stage} label={STAGE_LABEL[a.stage]} /></span></li>)}</ul>}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Internships, drives & events</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
            <div><div className="text-xs text-muted-foreground">Internships</div>{s.internships.length ? s.internships.map((i) => <div key={i.id}>{i.title} at {i.companyName} <StatusBadge status={i.status} /></div>) : "—"}</div>
            <div><div className="text-xs text-muted-foreground">Drive registrations</div>{s.driveRegs.map((r) => r.drive.title).join(", ") || "—"}</div>
            <div><div className="text-xs text-muted-foreground">Events</div>{s.eventRegs.map((r) => `${r.event.title}${r.attended ? " ✓" : ""}`).join(", ") || "—"}</div>
          </CardContent></Card>
        </div>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Profile</CardTitle></CardHeader><CardContent className="space-y-3">
            <DL className="sm:grid-cols-1" items={[["Headline", s.headline], ["Mobile", s.user.phone ? `${s.user.phone}${s.user.phoneVerifiedAt ? " (verified)" : " (unverified)"}` : s.phone], ["Address", [s.addressLine, s.city, s.state, s.pincode].filter(Boolean).join(", ") || "—"], ["Account", s.user.status.toLowerCase()], ["Joined", formatDate(s.user.createdAt)], ["10th / 12th", `${schoolScore(s.percentage10) ?? "—"} / ${schoolScore(s.percentage12) ?? "—"}`], ["Availability", s.availability ? humanize(s.availability) : "—"]]} />
            <div className="flex flex-wrap gap-1">{s.skills.map((k) => <Badge key={k} variant="secondary">{k}</Badge>)}</div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Resumes & portfolio</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
            {!consent ? <p className="flex items-center gap-2 text-muted-foreground"><Lock className="h-4 w-4" /> Not shared by student</p> : <>
              {resumes.length === 0 ? <p className="text-muted-foreground">No resumes.</p> : resumes.map((r) => <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="block text-primary hover:underline">{r.name}{r.isDefault && " (default)"}</a>)}
              {s.portfolioPublished && s.portfolioSlug && <a href={`/portfolio/${s.portfolioSlug}`} target="_blank" rel="noreferrer" className="block text-primary hover:underline">Public portfolio</a>}
              {s.projects.map((p) => <div key={p.id}>• {p.title}</div>)}
              {documents.length > 0 && <div className="pt-2"><div className="text-xs text-muted-foreground">Documents</div>{documents.map((d) => <a key={d.id} href={d.url} target="_blank" rel="noreferrer" className="block text-primary hover:underline">{d.name} <span className="text-xs text-muted-foreground">({humanize(d.kind).toLowerCase()})</span></a>)}</div>}
            </>}
          </CardContent></Card>
        </div>
      </div>
    </>
  );
}
