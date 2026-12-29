import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Briefcase, Building2, CircleAlert, FileSearch, Timer } from "lucide-react";
import { SupportContacts } from "@/components/app/support-contacts";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { getJobForStudent } from "@/lib/services/jobs";
import { NotFoundError } from "@/lib/errors";
import { assetUrl } from "@/lib/storage";
import { PageHeader, DL, StudentStageBadge } from "@/components/app/page";
import { toStudentStage } from "@/lib/constants";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { cn, formatDate, humanize, initials } from "@/lib/utils";
import { SaveJobButton } from "../save-button";
import { daysUntil, inDays } from "../closes-in";
import { ApplyDialog } from "./apply-dialog";
import { JobSections } from "@/components/app/job-sections";
import { CompanyStory } from "@/components/app/company-story";
import { companyTile, pay } from "@/components/site/job-card";
import { atsJobInput, scoreResume } from "@/lib/services/resume-ats";
import { scoreLabel, skillsMatch } from "@/lib/ats/score";
import { SkillsMatchView } from "@/components/app/skills-match";
import { SkillsCard } from "./skills-card";
import { getSetting } from "@/lib/services/settings";
import { deadlinePassed } from "@/lib/job-status";

const WORK_MODE: Record<string, string> = { ONSITE: "In office", REMOTE: "Remote", HYBRID: "Hybrid" };
const PANEL = "space-y-6 rounded-2xl bg-card/80 p-5 text-sm ring-1 ring-black/[0.04] sm:p-6";
const PROSE = "whitespace-pre-line text-[15px] leading-relaxed text-foreground/85";

export default async function JobDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ apply?: string }> }) {
  const { apply } = await searchParams;
  const actor = await requirePortal("STUDENT");
  let data;
  try { data = await getJobForStudent(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { job, eligibility, matching, skillScore } = data;
  const [resumes, documents, logo, banner, applied, readiness] = await Promise.all([
    db.resume.findMany({ where: { studentId: actor!.studentId! }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, isDefault: true } }),
    db.studentDocument.findMany({ where: { studentId: actor!.studentId! }, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, name: true } }),
    assetUrl(job.org.logoKey),
    assetUrl(job.org.bannerKey),
    db.application.count({ where: { jobId: job.id, stage: { not: "WITHDRAWN" } } }),
    getSetting("aiReadiness"),
  ]);
  const last = job.applications[0];
  const active = last && !["WITHDRAWN", "REJECTED"].includes(last.stage);
  const closed = deadlinePassed(job.deadline);
  // ATS score of the student's default resume for this job, based on the job's required skills. None while
  // Career Readiness is switched off (AI Control Center).
  const defaultResume = readiness && resumes[0] ? await db.resume.findUnique({ where: { id: resumes[0].id } }) : null;
  const ats = defaultResume ? await scoreResume(defaultResume, atsJobInput(job)).catch(() => null) : null;
  const notResume = ats?.notResume;
  const atsSkills = ats && !notResume ? skillsMatch(ats) : null;

  const internship = job.employmentType === "INTERNSHIP";
  const list = internship ? "/student/internships" : "/student/jobs";
  const kind = job.drive ? "Campus drive" : internship ? "Open internship" : "Open job";
  const undisclosed = internship ? !job.stipend : !job.salaryMin && !job.salaryMax;
  const deadline = closed ? null : job.deadline;
  const facts: [string, string][] = [
    [internship ? "Stipend" : "CTC", undisclosed ? "Not shared" : pay(job)],
    ["Role", `${humanize(job.employmentType)} · ${WORK_MODE[job.workMode] ?? humanize(job.workMode)}`],
    [closed ? "Closed" : "Closes", job.deadline ? formatDate(job.deadline, "EEE, dd MMM yyyy") : "Open until filled"],
    ["Interest", `${applied} applied · ${job.vacancies} ${job.vacancies === 1 ? "opening" : "openings"}`],
  ];

  return (
    <div className="pb-10">
      <PageHeader title={job.title} description={`${job.org.name} · ${kind}`} back={job.drive ? { href: `/student/drives/${job.drive.id}`, label: job.drive.title } : { href: list, label: internship ? "Internships" : "Explore jobs" }} />
      {!eligibility.eligible && <div className="mb-5 flex items-start gap-3 rounded-3xl bg-destructive/[0.06] px-5 py-4 text-sm text-destructive ring-1 ring-destructive/20"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span><b>You&apos;re not eligible:</b> {eligibility.reasons.join("; ")}.</span></div>}
      {closed && <div className="mb-5 rounded-3xl bg-muted px-5 py-4 text-sm">Applications closed on {formatDate(job.deadline)}.</div>}

      {/* The job at a glance, and Apply */}
      <section className="panel bg-gradient-to-br from-brand-blue/[0.11] via-brand-blue/[0.02] to-transparent mb-5 flex flex-col gap-6 p-5 sm:p-7 lg:flex-row lg:items-center lg:gap-8">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Briefcase aria-hidden="true" className="h-4 w-4" />{kind}</p>
          <div className="mt-4 flex items-start gap-4">
            {logo ? <Avatar name={job.org.name} src={logo} className="h-16 w-16 rounded-2xl" /> : <span aria-hidden="true" className={cn("flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-lg font-bold", companyTile(job.org.name))}>{initials(job.org.name)}</span>}
            <div className="min-w-0">
              <h2 className="break-words text-2xl font-medium leading-tight tracking-tight sm:text-3xl">{job.title}</h2>
              <p className="mt-1.5 font-medium text-muted-foreground">{job.org.name} · {job.location}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {eligibility.eligible
                  ? <span className="inline-flex items-center gap-1.5 rounded-full bg-success/[0.12] px-3 py-1 font-medium text-success"><BadgeCheck aria-hidden="true" className="h-3.5 w-3.5" />You&apos;re eligible</span>
                  : <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1 font-medium text-destructive"><CircleAlert aria-hidden="true" className="h-3.5 w-3.5" />Not eligible</span>}
                {deadline && <span className={cn("inline-flex items-center gap-1.5", daysUntil(deadline) <= 2 ? "rounded-full bg-warning/[0.14] px-3 py-1 font-semibold text-warning" : "text-muted-foreground")}><Timer aria-hidden="true" className="h-3.5 w-3.5" />Closes {inDays(deadline)}</span>}
              </div>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 min-[1400px]:grid-cols-4">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-2xl border border-border/70 bg-card px-4 py-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {/* One below the other, on the right of the card on wide screens. */}
        <div className="flex shrink-0 flex-col gap-3 border-t pt-5 lg:w-48 lg:self-stretch lg:justify-center lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 lg:box-content">
          {active
            ? <><StudentStageBadge stage={toStudentStage(last!.stage, false)} className="self-center" /><Button asChild className="w-full"><Link href={`/student/applications/${last!.id}`}>View application</Link></Button></>
            : <ApplyDialog job={{ id: job.id, title: job.title, questions: job.questions.map((q) => ({ id: q.id, question: q.question, required: q.required })), requiredDocuments: job.requiredDocuments }} resumes={resumes} documents={documents} disabled={!eligibility.eligible || !!closed} defaultOpen={apply === "1"} atsCheck={readiness} triggerClassName="w-full" />}
          {!job.driveId && <SaveJobButton jobId={job.id} saved={job.savedBy.length > 0} className="w-full" />}
          <Button asChild variant="outline" className="w-full"><Link href={list}>All {internship ? "internships" : "jobs"}</Link></Button>
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          {/* Student–Job Matching switched off (AI Control Center): no skills match to show. */}
          {matching && <SkillsCard job={job} score={skillScore} />}

          <section className="panel bg-gradient-to-br from-brand-blue/[0.11] via-brand-blue/[0.03] to-transparent p-4 sm:p-5">
            <div className="px-1 pb-4"><p className="text-xs font-medium text-brand-blue">Role brief</p><h2 className="mt-0.5 text-xl font-semibold">Description</h2></div>
            <div className={PANEL}>
              <section><h3 className="mb-2 text-base font-semibold">About the role</h3><p className={PROSE}>{job.description}</p></section>
              {job.responsibilities && <section><h3 className="mb-2 text-base font-semibold">Responsibilities</h3><p className={PROSE}>{job.responsibilities}</p></section>}
              <JobSections job={job} sectionClassName="[&_h2]:text-base" />
              <section>
                <h3 className="mb-3 text-base font-semibold">Job details</h3>
                <DL items={[
                  ...(job.department ? [["Department", job.department] as [string, string]] : []),
                  ["Experience", `${job.experienceMin}${job.experienceMax ? `–${job.experienceMax}` : "+"} years`],
                  ["Location", job.location],
                  ...(job.durationMonths ? [["Duration", `${job.durationMonths} months`] as [string, string]] : []),
                ]} />
              </section>
            </div>
          </section>

          <section className="panel bg-gradient-to-br from-brand-teal/[0.12] via-brand-teal/[0.03] to-transparent p-4 sm:p-5">
            <div className="px-1 pb-4"><p className="text-xs font-medium text-brand-teal">Company</p><h2 className="mt-0.5 text-xl font-semibold">About {job.org.name}</h2></div>
            <div className={PANEL}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {banner && <img src={banner} alt="" className="aspect-[4/1] w-full rounded-2xl object-cover" />}
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/[0.07] text-primary"><Building2 className="h-5 w-5" /></span>
                <div className="min-w-0"><div className="font-display text-lg font-semibold">{job.org.name}</div><p className="text-muted-foreground">{[job.org.industry, job.org.companySize && `${job.org.companySize} employees`, job.org.city].filter(Boolean).join(" · ")}</p></div>
              </div>
              {job.org.description && <p className={PROSE}>{job.org.description}</p>}
              <CompanyStory org={job.org} />
            </div>
          </section>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24 xl:self-start">
          {readiness && <section className="panel p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 font-semibold"><FileSearch aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-teal" />Resume ATS score</h2>
                {defaultResume && <p className="mt-0.5 truncate text-xs text-muted-foreground">{defaultResume.name}</p>}
              </div>
              {ats && !notResume && <div className="shrink-0 text-right"><div className="font-display text-2xl font-medium leading-none tabular-nums">{ats.score}<span className="text-sm text-muted-foreground">/100</span></div><div className="mt-1 text-[11px] text-muted-foreground">{scoreLabel(ats.score)}</div></div>}
            </div>
            {atsSkills ? <div className="mt-4"><SkillsMatchView match={atsSkills} compact /></div>
              : !defaultResume ? <p className="mt-3 text-sm text-muted-foreground">Add a resume to see how well it matches this job. You also need one to apply.</p>
              
              : notResume ? <p className="mt-3 text-sm text-muted-foreground">{notResume}</p>
              : !ats && <p className="mt-3 text-sm text-muted-foreground">We couldn&apos;t read this resume. Open the full check to see why.</p>}
            <Link href={defaultResume ? `/student/resumes/ats?jobId=${job.id}&resumeId=${defaultResume.id}` : "/student/resumes"} className="mt-4 inline-block text-xs font-semibold text-brand-teal hover:underline">{defaultResume ? "See the full ATS report" : "Add a resume"}</Link>
          </section>}

          <section className="panel overflow-hidden">
            <div aria-hidden="true" className="h-1.5 bg-gradient-to-r from-brand-teal to-primary" />
            <div className="p-5">
              <h2 className="font-semibold">Need help?</h2>
              <p className="mt-1 text-xs text-muted-foreground">Questions about this {internship ? "internship" : "job"}? Contact Talentsphere support.</p>
              <SupportContacts className="mt-4" />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
