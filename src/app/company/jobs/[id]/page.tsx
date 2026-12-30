import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { jobApprovalRequired } from "@/lib/services/org-approval";
import { PageHeader, StatusBadge, DL, KpiCard } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/app/action-button";
import { deleteJobAction, setJobStatusAction } from "@/server/actions/company";
import { pay } from "@/components/site/job-card";
import { DuplicateJobButton } from "./duplicate";
import { getStageSettings } from "@/lib/services/pipeline";
import { deadlinePassed, jobBadge } from "@/lib/job-status";
import { RECRUITER_ROLES } from "@/lib/permissions";
import { recommendedStudents } from "@/lib/services/talent";
import { assetUrl } from "@/lib/storage";
import { Avatar } from "@/components/ui/misc";
import { formatDate, humanize } from "@/lib/utils";
import { Archive, BarChart3, Eye, Pencil, Send, Users } from "lucide-react";

export const metadata = { title: "Job" };

export default async function CompanyJob({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("COMPANY");
  const job = await db.job.findFirst({ where: { id: (await params).id, orgId: actor!.org!.id }, include: { questions: { orderBy: { sortOrder: "asc" } }, allowedColleges: { include: { college: { select: { name: true } } } }, drive: { select: { title: true } }, createdBy: { select: { name: true } } } });
  if (!job) notFound();
  const [stages, approvalRequired, stageSettings] = await Promise.all([db.application.groupBy({ by: ["stage"], where: { jobId: job.id }, _count: true }), jobApprovalRequired(job.orgId), getStageSettings(job.orgId)]);
  // Only while students can still apply, and for those who may use Talent Discovery.
  const open = job.status === "PUBLISHED" && !deadlinePassed(job.deadline) && RECRUITER_ROLES.includes(actor.memberRole!);
  const students = open ? await Promise.all((await recommendedStudents(actor, job.id)).map(async (s) => ({ ...s, avatar: await assetUrl(s.avatarKey) }))) : [];
  const total = stages.reduce((s, x) => s + x._count, 0);
  const editable = !["CLOSED", "ARCHIVED"].includes(job.status);
  return (
    <>
      <PageHeader title={job.title} description={<span className="flex flex-wrap items-center gap-2"><StatusBadge {...jobBadge(job, new Date())} />{job.moderationStatus !== "APPROVED" && <StatusBadge status={job.moderationStatus} />} {job.requisitionId && <span className="font-mono text-xs">{job.requisitionId}</span>} {job.location} · {humanize(job.employmentType)}</span>} back={{ href: "/company/jobs", label: "Jobs" }}
        actions={<>
          <Button asChild variant="outline"><Link href={`/company/candidates?jobId=${job.id}`}><Users /> Candidates ({total})</Link></Button>
          <Button asChild variant="outline"><Link href={`/company/jobs/${job.id}/analytics`}><BarChart3 /> Analytics</Link></Button>
          <Button asChild variant="outline"><Link href={`/company/jobs/${job.id}/preview`}><Eye /> Preview</Link></Button>
          {editable && <Button asChild variant="outline"><Link href={`/company/jobs/${job.id}/edit`}><Pencil /> Edit</Link></Button>}
          <DuplicateJobButton id={job.id} />
          {job.status === "DRAFT" && <ActionButton action={setJobStatusAction.bind(null, job.id, "PUBLISHED")}>{approvalRequired ? <><Send /> Submit for approval</> : "Publish"}</ActionButton>}
          {job.status === "PAUSED" && <ActionButton action={setJobStatusAction.bind(null, job.id, "PUBLISHED")}>Republish</ActionButton>}
          {job.status === "PENDING_APPROVAL" && <ActionButton variant="outline" action={setJobStatusAction.bind(null, job.id, "DRAFT")}>Withdraw submission</ActionButton>}
          {job.status === "PUBLISHED" && <ActionButton variant="secondary" action={setJobStatusAction.bind(null, job.id, "PAUSED")}>Pause</ActionButton>}
          {(job.status === "PUBLISHED" || job.status === "PAUSED") && <ActionButton variant="destructive" confirm="Close this job? It can't be reopened." action={setJobStatusAction.bind(null, job.id, "CLOSED")}>Close</ActionButton>}
          {job.status === "CLOSED" && <ActionButton variant="outline" confirm="Archive this job? It will be hidden from your job list (applications are kept)." action={setJobStatusAction.bind(null, job.id, "ARCHIVED")}><Archive /> Archive</ActionButton>}
          {job.status === "DRAFT" && <ActionButton variant="destructive" confirm="Delete this draft?" action={deleteJobAction.bind(null, job.id)} redirectTo="/company/jobs">Delete draft</ActionButton>}
        </>} />
      {job.status === "PENDING_APPROVAL" && <div className="mb-4 rounded-2xl border border-warning/30 bg-warning/10 p-3 text-sm">Submitted {formatDate(job.submittedAt)} — waiting for Talentsphere to review it. You&apos;ll be notified when it goes live.</div>}
      {job.status === "DRAFT" && job.approvalNote && <div className="mb-4 rounded-2xl border border-warning/30 bg-warning/10 p-3 text-sm"><b>Changes requested by Talentsphere:</b> {job.approvalNote}</div>}
      {job.moderationNote && <div className="mb-4 rounded-2xl border border-warning/30 bg-warning/10 p-3 text-sm"><b>Moderation note:</b> {job.moderationNote}</div>}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(["NEW", "SCREENING", "SHORTLISTED", "INTERVIEW_1", "SELECTED", "HIRED"] as const).filter((s) => stageSettings.enabled.includes(s)).map((s) => <KpiCard key={s} label={stageSettings.labels[s]} value={stages.find((x) => x.stage === s)?._count ?? 0} href={`/company/candidates?jobId=${job.id}&stage=${s}`} />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card><CardHeader><CardTitle>Description</CardTitle></CardHeader><CardContent className="whitespace-pre-line text-sm">{job.description}</CardContent></Card>
          {job.responsibilities && <Card><CardHeader><CardTitle>Responsibilities</CardTitle></CardHeader><CardContent className="whitespace-pre-line text-sm">{job.responsibilities}</CardContent></Card>}
          {open && (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3"><CardTitle>Recommended students</CardTitle><Link href={`/company/talent?jobId=${job.id}`} className="text-sm font-medium text-primary hover:underline">Talent Discovery</Link></CardHeader>
              <CardContent>
                {students.length === 0 ? <p className="text-sm text-muted-foreground">Nobody to recommend yet: students show here when they are open to recruiters, can apply for this job and match at least half of it.</p> : (
                  <ul className="grid gap-3 sm:grid-cols-2">{students.map((s) => (
                    <li key={s.id} className="min-w-0">
                      <Link href={`/company/talent/${s.id}`} className="flex h-full items-center gap-3 rounded-2xl border p-3 hover:bg-muted/60">
                        <Avatar name={s.name} src={s.avatar} />
                        <span className="min-w-0 flex-1 text-xs text-muted-foreground"><span className="block truncate text-sm font-medium text-foreground">{s.name}</span><span className="block truncate">{s.study}</span>{s.matched.length > 0 && <span className="block truncate">{s.matched.join(", ")}</span>}</span>
                        <span className="shrink-0 text-right"><span className="block font-semibold tabular-nums text-success">{s.percent}%</span><span className="text-[11px] text-muted-foreground">match</span></span>
                      </Link>
                    </li>
                  ))}</ul>
                )}
              </CardContent>
            </Card>
          )}
          <Card><CardHeader><CardTitle>Screening</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
            <div><span className="text-muted-foreground">Required documents:</span> {job.requiredDocuments.length ? job.requiredDocuments.map((d) => humanize(d)).join(", ") : "Resume only"}</div>
            {job.questions.length === 0 ? <p className="text-muted-foreground">No custom questions</p> : <ol className="list-decimal space-y-1 pl-5">{job.questions.map((q) => <li key={q.id}>{q.question} {q.required && <Badge variant="secondary">required</Badge>}</li>)}</ol>}
          </CardContent></Card>
        </div>
        <Card className="h-fit"><CardHeader><CardTitle>Details</CardTitle></CardHeader><CardContent>
          <DL className="sm:grid-cols-1" items={[
            ["Compensation", job.employmentType === "INTERNSHIP" ? `${pay(job)} · ${job.durationMonths ?? "?"} months` : pay(job)],
            ["Work mode", humanize(job.workMode)], ["Experience", `${job.experienceMin}${job.experienceMax ? `–${job.experienceMax}` : "+"} yrs`], ["Openings", job.vacancies],
            ["Deadline", formatDate(job.deadline)], ["Expected joining", formatDate(job.expectedJoiningDate)],
            ["Hiring stages", job.hiringStages.join(" → ") || "—"],
            ["Degrees", job.eligibleDegrees.join(", ") || "Any"], ["Min CGPA", job.minCgpa?.toString() ?? "—"], ["Batches", job.graduationYears.join(", ") || "Any"], ["Departments", job.eligibleDepartments.join(", ") || "Any"],
            ["Audience", job.drive ? `Drive: ${job.drive.title}` : humanize(job.collegeRestriction)], ...(job.allowedColleges.length ? [["Colleges", job.allowedColleges.map((c) => c.college.name).join(", ")] as [string, string]] : []),
            ["Published", formatDate(job.publishedAt)], ["Created by", job.createdBy?.name ?? "—"],
          ]} />
          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap gap-1">{job.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
            {job.preferredSkills.length > 0 && <div className="flex flex-wrap gap-1">{job.preferredSkills.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}</div>}
          </div>
        </CardContent></Card>
      </div>
    </>
  );
}
