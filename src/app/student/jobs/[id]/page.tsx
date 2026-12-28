import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BadgeCheck, Check, CircleAlert, ChevronRight, ExternalLink } from "lucide-react";
import { SupportContacts } from "@/components/app/support-contacts";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { getJobForStudent } from "@/lib/services/jobs";
import { SKILL_TARGET, jobSkillsFor } from "@/lib/services/career";
import { hasPreferences, matchPoints, preferenceMatch } from "@/lib/services/job-match";
import { NotFoundError } from "@/lib/errors";
import { StudentStageBadge } from "@/components/app/page";
import { toStudentStage } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { cn, formatDate, humanize } from "@/lib/utils";
import { SaveJobButton } from "../save-button";
import { ApplyDialog } from "./apply-dialog";
import { CompanyStory } from "@/components/app/company-story";
import { pay } from "@/components/site/job-card";
import { atsJobInput, scoreResume } from "@/lib/services/resume-ats";
import { scoreLabel } from "@/lib/ats/score";
import { WORK_MODE, closesIn, list, matchRate } from "../job-text";
import { getSetting } from "@/lib/services/settings";

const PROSE = "whitespace-pre-line text-[15px] leading-relaxed";
const CARD = "panel p-5 sm:p-6";
const TITLE = "font-display text-xl font-semibold text-primary";
const PREFERENCES = "/student/profile#preferences";

export default async function JobDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ apply?: string }> }) {
  const { apply } = await searchParams;
  const actor = await requirePortal("STUDENT");
  let data;
  try { data = await getJobForStudent(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { job, eligibility, student, matching, skillsMatch } = data;
  // Internships have a page of their own; saved links, emails and notifications still point here.
  if (job.employmentType === "INTERNSHIP" && !job.driveId) redirect(`/student/internships/${job.id}${apply === "1" ? "?apply=1" : ""}`);
  const [resumes, documents, applied, readiness] = await Promise.all([
    db.resume.findMany({ where: { studentId: actor!.studentId! }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, isDefault: true } }),
    db.studentDocument.findMany({ where: { studentId: actor!.studentId! }, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, name: true } }),
    db.application.count({ where: { jobId: job.id, stage: { not: "WITHDRAWN" } } }),
    getSetting("aiReadiness"),
  ]);
  const last = job.applications[0];
  const active = last && !["WITHDRAWN", "REJECTED"].includes(last.stage);
  const closed = job.deadline && job.deadline < new Date();
  const match = matching && hasPreferences(student) ? preferenceMatch(job, student) : null;
  // ATS score of the student's default resume for this job, based on the job's required skills. None while
  // Career Readiness is switched off (AI Control Center).
  const defaultResume = readiness && resumes[0] ? await db.resume.findUnique({ where: { id: resumes[0].id } }) : null;
  const ats = defaultResume ? await scoreResume(defaultResume, atsJobInput(job)).catch(() => null) : null;
  const notResume = ats?.notResume;

  // The rate the job shows on the Jobs list, and what costs it points.
  const rate = matchRate({ match, mismatch: eligibility.mismatch, skillsMatch });
  // A job the role or skills rule out is a 0% match, so it has no points to count.
  const points = match ? matchPoints(match) : [];
  // The job's skills against the levels on the profile, in the same points as the dashboard.
  const mySkills = student.skillDetails.length ? student.skillDetails : student.skills.map((name) => ({ name, level: null }));
  const jobSkills = jobSkillsFor(job.skills, mySkills, skillsMatch?.matched);
  const namesOf = (status: string) => (matching ? jobSkills.filter((s) => s.status === status).map((s) => s.name) : []);
  const strong = namesOf("strong"), resumeOnly = namesOf("resume");
  const gaps = matching ? jobSkills.filter((s) => s.status === "improve").sort((a, b) => b.gap - a.gap) : [];
  const toImprove = gaps.map((s) => s.name);
  const otherGaps = points.filter((p) => p.lost > 0 && p.label !== "Skills");

  const internship = job.employmentType === "INTERNSHIP";
  const undisclosed = internship ? !job.stipend : !job.salaryMin && !job.salaryMax;
  const mode = WORK_MODE[job.workMode] ?? humanize(job.workMode);
  const salary = undisclosed ? "Not shared" : pay(job);
  const closing = closesIn(job.deadline);
  const eligibilityRules = [
    job.eligibleDegrees.length > 0 && `Degree: ${job.eligibleDegrees.join(", ")}`,
    job.eligibleDepartments.length > 0 && `Branches: ${job.eligibleDepartments.join(", ")}`,
    job.graduationYears.length > 0 && `Graduation year: ${job.graduationYears.join(", ")}`,
    job.minCgpa != null && `Minimum CGPA ${job.minCgpa}`,
    job.maxBacklogs != null && `Max ${job.maxBacklogs} active backlogs`,
    `Experience: ${job.experienceMin}${job.experienceMax ? `–${job.experienceMax}` : "+"} years`,
    job.eligibility,
  ].filter((r): r is string => !!r);
  const steps = ["Apply", ...job.hiringStages];
  const website = job.org.website && /^https?:\/\//i.test(job.org.website) ? job.org.website : null;
  const snapshot: [string, string][] = [
    ["Mode", mode], ["Employment", humanize(job.employmentType)], [internship ? "Stipend" : "Salary", salary],
    ...(job.durationMonths ? [["Duration", `${job.durationMonths} months`] as [string, string]] : []),
    ["Openings", String(job.vacancies)], ["Applied", String(applied)],
  ];
  const parent = job.drive ? { href: `/student/drives/${job.drive.id}`, label: job.drive.title } : { href: "/student/jobs", label: "Jobs" };
  /** Apply, or the application once there is one. Only one of the two on the page opens itself (?apply=1). */
  const applyButton = (className: string, opens = false) => active
    ? <Button asChild variant="secondary" className={className}><Link href={`/student/applications/${last!.id}`}>View application</Link></Button>
    : <ApplyDialog job={{ id: job.id, title: job.title, questions: job.questions.map((q) => ({ id: q.id, question: q.question, required: q.required })), requiredDocuments: job.requiredDocuments }} resumes={resumes} documents={documents} disabled={!eligibility.eligible || !!closed} defaultOpen={opens && apply === "1"} atsCheck={readiness} triggerLabel="Apply Now" triggerClassName={className} />;

  return (
    <div className="pb-10">
      <h1 className="font-display text-[25px] font-medium tracking-tight md:text-[30px] md:leading-[1.2]">Job Details</h1>
      <nav aria-label="Breadcrumb" className="mb-6 mt-2 text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-x-1.5">
          <li><Link href="/student/opportunities" className="hover:underline">Opportunities</Link> /</li>
          <li><Link href={parent.href} className="hover:underline">{parent.label}</Link> /</li>
          <li aria-current="page" className="min-w-0 break-words">{job.title}</li>
        </ol>
      </nav>
      {!eligibility.eligible && <div className="mb-5 flex items-start gap-3 rounded-3xl bg-destructive/[0.06] px-5 py-4 text-sm text-destructive ring-1 ring-destructive/20"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span><b>You&apos;re not eligible:</b> {eligibility.reasons.join("; ")}.</span></div>}
      {closed && <div className="mb-5 rounded-3xl bg-muted px-5 py-4 text-sm">Applications closed on {formatDate(job.deadline)}.</div>}

      <section className="panel mb-5 flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h2 className="break-words font-display text-2xl font-semibold leading-tight tracking-tight text-primary sm:text-3xl">{job.title}</h2>
          <p className="mt-2 text-muted-foreground">{job.org.name} | {job.location} | {mode}</p>
          <p className="mt-2">{humanize(job.employmentType)} | {undisclosed ? `${internship ? "Stipend" : "Salary"} not shared` : salary} | {job.deadline ? `Deadline: ${formatDate(job.deadline)}` : "Open until filled"}</p>
          {closing && <p className="mt-2 text-sm font-semibold text-warning">{closing}</p>}
        </div>
        <div className="flex shrink-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {rate != null && <span className="w-fit rounded-full bg-brand-teal/[0.12] px-4 py-1.5 font-semibold text-brand-teal">{rate}% match</span>}
            {last && <StudentStageBadge stage={toStudentStage(last.stage, false)} />}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!job.driveId && <SaveJobButton jobId={job.id} saved={job.savedBy.length > 0} label="Save job" className="rounded-xl" />}
            {applyButton("rounded-xl px-6", true)}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <section className={CARD}>
            <h2 className={TITLE}>About this job</h2>
            <p className={cn(PROSE, "mt-3")}>{job.description}</p>
            {job.responsibilities && <><h3 className="mb-2 mt-5 text-base font-semibold text-primary">Responsibilities</h3><p className={PROSE}>{job.responsibilities}</p></>}
            {job.department && <p className="mt-4 text-sm text-muted-foreground">Department: {job.department}</p>}
          </section>

          <section className={CARD}>
            <h2 className={TITLE}>Skills and eligibility</h2>
            {job.skills.length > 0 && (
              <ul className="mt-3 space-y-2.5 text-[15px]">
                {jobSkills.map((s, i) => (
                  <li key={s.name + i} className="flex flex-wrap items-baseline gap-x-1.5">
                    <span className="min-w-0 break-words">{s.name}</span>
                    {matching && <span className={s.status === "strong" ? "text-brand-teal" : "text-warning"}>{s.status === "strong" ? "Strong match" : s.status === "resume" ? "On your resume, not your profile" : "Improvement needed"}</span>}
                    {matching && s.points != null && <span className="tabular-nums">{s.points} / {SKILL_TARGET}</span>}
                  </li>
                ))}
              </ul>
            )}
            {job.preferredSkills.length > 0 && <p className="mt-3 text-sm">Nice to have: {job.preferredSkills.join(", ")}</p>}
            <p className="mt-3 text-sm text-muted-foreground">Eligibility: {eligibilityRules.join("; ")}</p>
          </section>

          <section className={CARD}>
            <h2 className={TITLE}>Application process</h2>
            <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
              {steps.map((step, i) => <li key={step + i} className="flex items-center gap-2">{i > 0 && <span aria-hidden="true">→</span>}{step}</li>)}
            </ol>
            {job.requiredDocuments.length > 0 && <p className="mt-3 text-sm">Documents to attach: resume, plus {list(job.requiredDocuments.map((d) => humanize(d).toLowerCase()))}.</p>}
            {job.expectedJoiningDate && <p className="mt-2 text-sm">Expected joining: {formatDate(job.expectedJoiningDate)}</p>}
            <div className="mt-5 space-y-4 border-t pt-5">
              <div>
                <h3 className="text-base font-semibold text-primary">About company</h3>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-medium">{job.org.name}</span>
                  {job.org.status === "VERIFIED" && <span className="inline-flex items-center gap-1 font-medium text-brand-teal"><BadgeCheck aria-hidden="true" className="h-4 w-4" />Verified company</span>}
                  {website && <a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">Visit website <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" /></a>}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{[job.org.industry, job.org.companySize && `${job.org.companySize} employees`, job.org.city].filter(Boolean).join(" · ")}</p>
              </div>
              {job.org.description && <p className={PROSE}>{job.org.description}</p>}
              <CompanyStory org={job.org} />
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className={CARD}>
            <h2 className={TITLE}>Application snapshot</h2>
            {rate != null && <><p className="mt-4 text-sm text-muted-foreground">Match score</p><p className="font-display text-3xl font-semibold tabular-nums text-brand-teal">{rate}%</p></>}
            <dl className="mt-4 space-y-2 text-[15px]">
              {snapshot.map(([label, value]) => <div key={label} className="flex gap-1.5"><dt>{label}:</dt><dd className="min-w-0 break-words">{value}</dd></div>)}
            </dl>
            <div className="mt-5">{applyButton("w-full rounded-xl")}</div>
          </section>

          {/* Student–Job Matching and Career Readiness can be switched off (AI Control Center). */}
          {(matching || readiness) && (
            <section className={CARD}>
              <h2 className={TITLE}>AI Match Insights</h2>
              {matching && (
                <>
                  <ul className="mt-4 space-y-3 text-[15px]">
                    {strong.length > 0 && <li className="flex items-start gap-2 text-brand-teal"><Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" /><span>{list(strong)} aligned</span></li>}
                    {gaps.map((s, i) => <li key={s.name + i} className="flex items-start gap-2 text-warning"><CircleAlert aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" /><span>{s.name} skill gap: {s.gap} pts</span></li>)}
                    {resumeOnly.length > 0 && <li className="flex items-start gap-2 text-warning"><CircleAlert aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" /><span>{list(resumeOnly)} on your resume, not your profile</span></li>}
                    {otherGaps.map((p) => <li key={p.label} className="flex items-start gap-2 text-warning"><CircleAlert aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" /><span>{p.label} doesn&apos;t match your {p.label === "Experience" ? "profile" : "preferences"}</span></li>)}
                  </ul>
                  {toImprove.length > 0 ? <p className="mt-4 text-sm text-muted-foreground">Improve {list(toImprove)} to strengthen your application.</p>
                    : resumeOnly.length > 0 ? <p className="mt-4 text-sm text-muted-foreground">Add {list(resumeOnly)} to your profile to strengthen your application.</p>
                    : !match ? <p className="mt-4 text-sm text-muted-foreground">Add the roles, locations and pay you want for a fuller match.</p>
                    : otherGaps.length === 0 && <p className="mt-4 text-sm text-muted-foreground">This job matches everything on your profile.</p>}
                  {toImprove.length > 0 || resumeOnly.length > 0 ? <Button asChild className="mt-4 w-4/5 justify-start rounded-xl"><Link href="/student/profile#skills">{toImprove.length > 0 ? "Improve Skills" : "Add Skills"} <ChevronRight /></Link></Button>
                    : (!match || otherGaps.length > 0) && <Button asChild className="mt-4 w-4/5 justify-start rounded-xl"><Link href={PREFERENCES}>{match ? "Edit preferences" : "Set job preferences"} <ChevronRight /></Link></Button>}
                </>
              )}
              {readiness && (
                <div className={cn("text-sm", matching ? "mt-5 border-t pt-4" : "mt-4")}>
                  <p>{!defaultResume ? "Add a resume to see its ATS score for this job. You also need one to apply." : notResume ? notResume : ats ? <>Resume ATS score: <b className="tabular-nums">{ats.score}/100</b> ({scoreLabel(ats.score)})</> : "We couldn't read this resume. Open the full check to see why."}</p>
                  <Link href={defaultResume ? `/student/resumes/ats?jobId=${job.id}&resumeId=${defaultResume.id}` : "/student/resumes"} className="mt-2 inline-block font-semibold text-brand-teal hover:underline">{defaultResume ? "See the full ATS report" : "Add a resume"}</Link>
                </div>
              )}
            </section>
          )}

          <section className={CARD}>
            <h2 className="font-semibold">Need help?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Questions about this job? Contact Talentsphere support.</p>
            <SupportContacts className="mt-4" />
          </section>
        </aside>
      </div>
    </div>
  );
}
