import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, BadgeCheck, Check, ChevronRight, CircleAlert, ExternalLink, TriangleAlert } from "lucide-react";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { getJobForStudent } from "@/lib/services/jobs";
import { hasPreferences, preferenceMatch } from "@/lib/services/job-match";
import { getSetting } from "@/lib/services/settings";
import { NotFoundError } from "@/lib/errors";
import { toStudentStage } from "@/lib/constants";
import { formatDate, humanize } from "@/lib/utils";
import { PageHeader, StudentStageBadge } from "@/components/app/page";
import { CompanyStory } from "@/components/app/company-story";
import { pay } from "@/components/site/job-card";
import { Button } from "@/components/ui/button";
import { ApplyDialog } from "../../jobs/[id]/apply-dialog";
import { SaveJobButton } from "../../jobs/save-button";
import { WORK_MODE, duration, names } from "../format";

const TITLE = "text-xl font-semibold text-primary";
const SUBTITLE = "mb-1.5 mt-5 text-base font-semibold text-primary";
const PROSE = "whitespace-pre-line text-[15px] leading-relaxed";
const CARD = "panel p-5 sm:p-6";

/** An internship: what it is, how the student's skills fit it, how hiring goes, and Apply. */
export default async function InternshipDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ apply?: string }> }) {
  const { apply } = await searchParams;
  const actor = await requirePortal("STUDENT");
  let data;
  try { data = await getJobForStudent(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { job, eligibility, student, matching, skillsMatch } = data;
  // Other jobs, and a campus drive's internships, are on the job page.
  if (job.employmentType !== "INTERNSHIP" || job.driveId) redirect(`/student/jobs/${job.id}`);
  const studentId = actor.studentId!;
  const [resumes, documents, readiness] = await Promise.all([
    db.resume.findMany({ where: { studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, isDefault: true } }),
    db.studentDocument.findMany({ where: { studentId }, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, name: true } }),
    getSetting("aiReadiness"),
  ]);
  const last = job.applications[0];
  const active = last && !["WITHDRAWN", "REJECTED"].includes(last.stage);
  const closed = !!job.deadline && job.deadline < new Date();
  const preferences = matching && hasPreferences(student) ? preferenceMatch(job, student) : null;
  // The same rate as in the list; none when the role or skills rule the internship out.
  const rate = skillsMatch?.percent ?? preferences?.percent ?? null;
  const percent = rate == null ? null : eligibility.mismatch ? 0 : rate;
  const matched = skillsMatch?.matched ?? [], missing = skillsMatch ? job.skills.filter((s) => !matched.includes(s)) : [];
  const otherGaps = preferences?.parts.filter((p) => p.percent === 0 && p.label !== "Skills").map((p) => p.label.toLowerCase()) ?? [];
  const stipend = job.stipend ? pay(job) : "Not shared";
  const months = duration(job.durationMonths);
  const mode = WORK_MODE[job.workMode] ?? humanize(job.workMode);

  const rules = [
    job.eligibleDegrees.length > 0 && `Degree: ${job.eligibleDegrees.join(", ")}`,
    job.eligibleDepartments.length > 0 && `Branches: ${job.eligibleDepartments.join(", ")}`,
    job.graduationYears.length > 0 && `Graduation year: ${job.graduationYears.join(", ")}`,
    job.minCgpa != null && `Minimum CGPA ${job.minCgpa}`,
    job.maxBacklogs != null && (job.maxBacklogs === 0 ? "No active backlogs" : `Up to ${job.maxBacklogs} active backlogs`),
    job.experienceMin > 0 && `${job.experienceMin}+ years of experience`,
    job.eligibility,
  ].filter(Boolean) as string[];

  const applyButton = (label: string, className: string, defaultOpen = false) => active
    ? <Button asChild className={className}><Link href={`/student/applications/${last.id}`}>View application <ChevronRight /></Link></Button>
    : <ApplyDialog job={{ id: job.id, title: job.title, questions: job.questions.map((q) => ({ id: q.id, question: q.question, required: q.required })), requiredDocuments: job.requiredDocuments }} resumes={resumes} documents={documents}
        disabled={!eligibility.eligible || closed} defaultOpen={defaultOpen} atsCheck={readiness} triggerLabel={label} triggerClassName={`bg-primary text-primary-foreground hover:bg-primary/90 ${className}`} />;

  return (
    <div className="pb-10">
      <PageHeader title="Internship details" bold compact description={
        <span className="flex flex-wrap items-center gap-x-1.5">
          <Link href="/student/opportunities" className="hover:text-primary hover:underline">Opportunities</Link> / <Link href="/student/internships" className="hover:text-primary hover:underline">Internships</Link> / <span aria-current="page">{job.title}</span>
        </span>} />
      {!eligibility.eligible && !active && <div className="mb-5 flex items-start gap-3 rounded-2xl bg-destructive/[0.06] px-5 py-4 text-sm text-destructive ring-1 ring-destructive/20"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span><b>You&apos;re not eligible:</b> {eligibility.reasons.join("; ")}.</span></div>}
      {closed && <div className="mb-5 rounded-2xl bg-muted px-5 py-4 text-sm">Applications closed on {formatDate(job.deadline)}.</div>}

      <section className="panel mb-5 flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h2 className="break-words text-2xl font-semibold leading-tight text-primary sm:text-3xl">{job.title}</h2>
          <p className="mt-2 text-muted-foreground">{[...new Set([job.org.name, job.location, mode])].join(" | ")}</p>
          <p className="mt-2">{[months, job.stipend ? stipend : "Stipend not shared", !closed && (job.deadline ? `Deadline: ${formatDate(job.deadline)}` : "Open until filled")].filter(Boolean).join(" | ")}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-4 lg:items-end">
          {active ? <StudentStageBadge stage={toStudentStage(last.stage, false)} className="self-start text-sm lg:self-end" />
            : !eligibility.eligible ? <span className="self-start rounded-full bg-destructive/10 px-4 py-1.5 font-semibold text-destructive lg:self-end">Not eligible</span>
            : percent != null && <span className="self-start rounded-full bg-brand-teal/[0.14] px-4 py-1.5 font-semibold text-brand-teal lg:self-end">{percent}% match</span>}
          <div className="flex flex-wrap items-center gap-2">
            <SaveJobButton jobId={job.id} saved={job.savedBy.length > 0} label="Save internship" className="rounded-xl" />
            {applyButton("Apply now", "rounded-xl", apply === "1")}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <section className={CARD}>
            <h2 className={TITLE}>About this internship</h2>
            <p className={`mt-3 ${PROSE}`}>{job.description}</p>
            {job.responsibilities && <><h3 className={SUBTITLE}>Responsibilities</h3><p className={PROSE}>{job.responsibilities}</p></>}
          </section>

          <section className={CARD}>
            <h2 className={TITLE}>Skills and eligibility</h2>
            {job.skills.length > 0 && (
              <ul className="mt-3 divide-y">
                {job.skills.map((s) => {
                  const has = skillsMatch ? !missing.includes(s) : null;
                  return (
                    <li key={s} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
                      <span className="font-medium">{s}</span>
                      {has != null && (has
                        ? <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-teal"><Check aria-hidden="true" className="h-4 w-4" />Matches your skills</span>
                        : <span className="inline-flex items-center gap-1.5 text-sm font-medium text-warning"><TriangleAlert aria-hidden="true" className="h-4 w-4" />Not in your skills yet</span>)}
                    </li>
                  );
                })}
              </ul>
            )}
            {job.preferredSkills.length > 0 && <p className="mt-3 text-sm text-muted-foreground">Nice to have: {job.preferredSkills.join(", ")}</p>}
            <p className="mt-3 text-sm text-muted-foreground">Eligibility: {rules.length ? rules.join("; ") : "open to all students"}.</p>
          </section>

          <section className={CARD}>
            <h2 className={TITLE}>Application process</h2>
            {job.hiringStages.length > 0
              ? <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[15px]">{["Apply", ...job.hiringStages].map((s, i) => <li key={i} className="flex items-center gap-2">{i > 0 && <ArrowRight aria-hidden="true" className="h-4 w-4 text-muted-foreground" />}{s}</li>)}</ol>
              : <p className="mt-3 text-[15px]">Apply here and the employer will contact you about the next steps.</p>}
            {job.requiredDocuments.length > 0 && <p className="mt-3 text-sm text-muted-foreground">Documents to attach: resume, {job.requiredDocuments.map((d) => humanize(d).toLowerCase()).join(", ")}</p>}
            {job.expectedJoiningDate && <p className="mt-2 text-sm text-muted-foreground">Expected joining: {formatDate(job.expectedJoiningDate)}</p>}
          </section>

          <section className={`${CARD} space-y-4`}>
            <div>
              <h2 className={TITLE}>About {job.org.name}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                {job.org.status === "VERIFIED" && <span className="inline-flex items-center gap-1.5 font-medium text-brand-teal"><BadgeCheck aria-hidden="true" className="h-4 w-4" />Verified company</span>}
                {[job.org.industry, job.org.companySize && `${job.org.companySize} employees`, job.org.city].filter(Boolean).join(" · ")}
                {job.org.website && /^https?:\/\//i.test(job.org.website) && <a href={job.org.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">Website <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" /></a>}
              </p>
            </div>
            {job.org.description && <p className={PROSE}>{job.org.description}</p>}
            <CompanyStory org={job.org} />
          </section>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-20 xl:self-start">
          <section className={CARD}>
            <h2 className={TITLE}>Application snapshot</h2>
            {percent != null && <><p className="mt-4 text-sm text-muted-foreground">Match score</p><p className={`text-3xl font-semibold tabular-nums ${percent >= 40 ? "text-brand-teal" : "text-destructive"}`}>{percent}%</p></>}
            <dl className="mt-4 space-y-2 text-[15px]">
              {([["Mode", mode], ["Duration", months ?? "Not shared"], ["Stipend", stipend], ["Openings", String(job.vacancies)]] as const).map(([k, v]) => <div key={k} className="flex gap-1.5"><dt>{k}:</dt><dd className="min-w-0 font-medium">{v}</dd></div>)}
            </dl>
            {applyButton("Apply now", "mt-5 w-full rounded-xl")}
          </section>

          {matching && (
            <section className={CARD}>
              <h2 className={TITLE}>AI match insights</h2>
              {percent == null
                ? <p className="mt-3 text-sm text-muted-foreground">Add your skills and job preferences to see how well this internship fits you.</p>
                : (
                  <ul className="mt-3 space-y-2.5 text-[15px]">
                    {matched.length > 0 && <li className="flex gap-2 text-brand-teal"><Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />{names(matched)} aligned</li>}
                    {missing.length > 0 && <li className="flex gap-2 text-warning"><TriangleAlert aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />Skill {missing.length === 1 ? "gap" : "gaps"}: {names(missing)}</li>}
                    {otherGaps.length > 0 && <li className="flex gap-2 text-warning"><TriangleAlert aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />Outside your preferred {names(otherGaps)}</li>}
                  </ul>
                )}
              {missing.length > 0 && <p className="mt-3 text-sm text-muted-foreground">Improve {names(missing)} to strengthen your application.</p>}
              {(percent == null || missing.length > 0 || otherGaps.length > 0) && <Button asChild className="mt-4 rounded-xl"><Link href={percent != null && missing.length ? "/student/profile#skills" : "/student/profile#preferences"}>{percent == null ? "Set preferences" : missing.length ? "Improve skills" : "Edit preferences"} <ChevronRight /></Link></Button>}
              {readiness && resumes[0] && <Link href={`/student/resumes/ats?jobId=${job.id}&resumeId=${resumes[0].id}`} className="mt-4 block text-sm font-semibold text-brand-teal hover:underline">Check my resume&apos;s ATS score</Link>}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
