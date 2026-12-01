import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { getJobForStudent } from "@/lib/services/jobs";
import { NotFoundError } from "@/lib/errors";
import { PageHeader, DL, StatusBadge } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, humanize } from "@/lib/utils";
import { SaveJobButton } from "../save-button";
import { ApplyDialog } from "./apply-dialog";
import { JobSections } from "@/components/app/job-sections";
import { pay } from "@/components/site/job-card";

export default async function JobDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ apply?: string }> }) {
  const { apply } = await searchParams;
  const actor = await getActor();
  let data;
  try { data = await getJobForStudent(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { job, eligibility } = data;
  const [resumes, documents] = await Promise.all([
    db.resume.findMany({ where: { studentId: actor!.studentId! }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, isDefault: true } }),
    db.studentDocument.findMany({ where: { studentId: actor!.studentId! }, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, name: true } }),
  ]);
  const last = job.applications[0];
  const active = last && !["WITHDRAWN", "REJECTED"].includes(last.stage);
  const closed = job.deadline && job.deadline < new Date();
  return (
    <>
      <PageHeader title={job.title} description={`${job.org.name} · ${job.location}`} back={job.drive ? { href: `/student/drives/${job.drive.id}`, label: job.drive.title } : { href: "/student/jobs", label: "All jobs" }}
        actions={<>
          {!job.driveId && <SaveJobButton jobId={job.id} saved={job.savedBy.length > 0} />}
          {active ? <Button asChild variant="secondary"><Link href={`/student/applications/${last!.id}`}>View application <StatusBadge status={last!.stage} className="ml-1" /></Link></Button>
            : <ApplyDialog job={{ id: job.id, title: job.title, questions: job.questions.map((q) => ({ id: q.id, question: q.question, required: q.required })), requiredDocuments: job.requiredDocuments }} resumes={resumes} documents={documents} disabled={!eligibility.eligible || !!closed} defaultOpen={apply === "1"} />}
        </>} />
      {!eligibility.eligible && <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><b>You&apos;re not eligible:</b> {eligibility.reasons.join("; ")}.</div>}
      {closed && <div className="mb-4 rounded-lg border p-3 text-sm">Applications closed on {formatDate(job.deadline)}.</div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card><CardHeader><CardTitle>About the role</CardTitle></CardHeader><CardContent className="whitespace-pre-line text-sm leading-relaxed">{job.description}</CardContent></Card>
          {job.responsibilities && <Card><CardHeader><CardTitle>Responsibilities</CardTitle></CardHeader><CardContent className="whitespace-pre-line text-sm leading-relaxed">{job.responsibilities}</CardContent></Card>}
          <JobSections job={job} />
        </div>
        <div className="space-y-6">
          <Card><CardContent className="p-4"><Button asChild variant="outline" className="w-full"><Link href={`/student/resumes/ats?jobId=${job.id}`}>Check resume match</Link></Button><p className="mt-2 text-xs text-muted-foreground">Compare a saved resume with this role&apos;s skills and description.</p></CardContent></Card>
          <Card><CardHeader><CardTitle>Details</CardTitle></CardHeader><CardContent>
            <DL className="sm:grid-cols-1" items={[
              ["Type", humanize(job.employmentType)], ["Work mode", humanize(job.workMode)], ["Department", job.department],
              [job.employmentType === "INTERNSHIP" ? "Stipend" : "Salary", pay(job)],
              ...(job.durationMonths ? [["Duration", `${job.durationMonths} months`] as [string, string]] : []),
              ["Experience", `${job.experienceMin}${job.experienceMax ? `–${job.experienceMax}` : "+"} years`], ["Vacancies", job.vacancies], ["Deadline", formatDate(job.deadline)],
              ...(job.minCgpa ? [["Minimum CGPA", String(job.minCgpa)] as [string, string]] : []),
              ...(job.graduationYears.length ? [["Batches", job.graduationYears.join(", ")] as [string, string]] : []),
              ...(job.eligibleDepartments.length ? [["Departments", job.eligibleDepartments.join(", ")] as [string, string]] : []),
            ]} />
            <div className="mt-4 flex flex-wrap gap-1">{job.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>{job.org.name}</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">{[job.org.industry, job.org.companySize && `${job.org.companySize} employees`, job.org.city].filter(Boolean).join(" · ")}</p>
            {job.org.description && <p>{job.org.description}</p>}
            {job.org.website && <a href={job.org.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">{job.org.website}</a>}
          </CardContent></Card>
        </div>
      </div>
    </>
  );
}
