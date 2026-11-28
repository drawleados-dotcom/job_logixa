import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { PageHeader, StatusBadge, DL, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/app/action-button";
import { deleteJobAction, setJobStatusAction } from "@/server/actions/company";
import { DuplicateJobButton } from "./duplicate";
import { STAGE_LABEL } from "@/lib/constants";
import { formatDate, formatSalaryRange, humanize } from "@/lib/utils";
import { BarChart3, Pencil, Users } from "lucide-react";

export default async function CompanyJob({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  const job = await db.job.findFirst({ where: { id: (await params).id, orgId: actor!.org!.id }, include: { questions: { orderBy: { sortOrder: "asc" } }, allowedColleges: { include: { college: { select: { name: true } } } }, drive: { select: { title: true } }, createdBy: { select: { name: true } } } });
  if (!job) notFound();
  const stages = await db.application.groupBy({ by: ["stage"], where: { jobId: job.id }, _count: true });
  const total = stages.reduce((s, x) => s + x._count, 0);
  return (
    <>
      <PageHeader title={job.title} description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={job.status} />{job.moderationStatus !== "APPROVED" && <StatusBadge status={job.moderationStatus} />} {job.location} · {humanize(job.employmentType)}</span>} back={{ href: "/company/jobs", label: "Jobs" }}
        actions={<>
          <Button asChild variant="outline"><Link href={`/company/candidates?jobId=${job.id}`}><Users /> Candidates ({total})</Link></Button>
          <Button asChild variant="outline"><Link href={`/company/jobs/${job.id}/analytics`}><BarChart3 /> Analytics</Link></Button>
          {job.status !== "CLOSED" && <Button asChild variant="outline"><Link href={`/company/jobs/${job.id}/edit`}><Pencil /> Edit</Link></Button>}
          <DuplicateJobButton id={job.id} />
          {(job.status === "DRAFT" || job.status === "PAUSED") && <ActionButton action={setJobStatusAction.bind(null, job.id, "PUBLISHED")}>Publish</ActionButton>}
          {job.status === "PUBLISHED" && <ActionButton variant="secondary" action={setJobStatusAction.bind(null, job.id, "PAUSED")}>Pause</ActionButton>}
          {(job.status === "PUBLISHED" || job.status === "PAUSED") && <ActionButton variant="destructive" confirm="Close this job? It can't be reopened." action={setJobStatusAction.bind(null, job.id, "CLOSED")}>Close</ActionButton>}
          {job.status === "DRAFT" && <ActionButton variant="destructive" confirm="Delete this draft?" action={deleteJobAction.bind(null, job.id)} redirectTo="/company/jobs">Delete draft</ActionButton>}
        </>} />
      {job.moderationNote && <div className="mb-4 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm"><b>Moderation note:</b> {job.moderationNote}</div>}
      <div className="mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(["NEW", "SCREENING", "SHORTLISTED", "INTERVIEW_1", "SELECTED", "HIRED"] as const).map((s) => <KpiCard key={s} label={STAGE_LABEL[s]} value={stages.find((x) => x.stage === s)?._count ?? 0} href={`/company/candidates?jobId=${job.id}&stage=${s}&view=table`} />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card><CardHeader><CardTitle>Description</CardTitle></CardHeader><CardContent className="whitespace-pre-line text-sm">{job.description}</CardContent></Card>
          {job.responsibilities && <Card><CardHeader><CardTitle>Responsibilities</CardTitle></CardHeader><CardContent className="whitespace-pre-line text-sm">{job.responsibilities}</CardContent></Card>}
          <Card><CardHeader><CardTitle>Screening questions</CardTitle></CardHeader><CardContent>{job.questions.length === 0 ? <p className="text-sm text-muted-foreground">None</p> : <ol className="list-decimal space-y-1 pl-5 text-sm">{job.questions.map((q) => <li key={q.id}>{q.question} {q.required && <Badge variant="secondary">required</Badge>}</li>)}</ol>}</CardContent></Card>
        </div>
        <Card className="h-fit"><CardHeader><CardTitle>Details</CardTitle></CardHeader><CardContent>
          <DL className="sm:grid-cols-1" items={[
            ["Compensation", job.employmentType === "INTERNSHIP" ? `${formatSalaryRange(job.stipend, null, job.currency)}/mo · ${job.durationMonths ?? "?"} months` : formatSalaryRange(job.salaryMin, job.salaryMax, job.currency)],
            ["Work mode", humanize(job.workMode)], ["Experience", `${job.experienceMin}${job.experienceMax ? `–${job.experienceMax}` : "+"} yrs`], ["Vacancies", job.vacancies], ["Deadline", formatDate(job.deadline)],
            ["Min CGPA", job.minCgpa?.toString() ?? "—"], ["Batches", job.graduationYears.join(", ") || "Any"], ["Departments", job.eligibleDepartments.join(", ") || "Any"],
            ["Audience", job.drive ? `Drive: ${job.drive.title}` : humanize(job.collegeRestriction)], ...(job.allowedColleges.length ? [["Colleges", job.allowedColleges.map((c) => c.college.name).join(", ")] as [string, string]] : []),
            ["Published", formatDate(job.publishedAt)], ["Created by", job.createdBy?.name ?? "—"],
          ]} />
          <div className="mt-4 flex flex-wrap gap-1">{job.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
        </CardContent></Card>
      </div>
    </>
  );
}
