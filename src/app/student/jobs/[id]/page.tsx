import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Building2, CalendarClock, CircleAlert, ExternalLink, FileSearch, MapPin, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { getJobForStudent } from "@/lib/services/jobs";
import { hasPreferences, preferenceMatch } from "@/lib/services/job-match";
import { NotFoundError } from "@/lib/errors";
import { assetUrl } from "@/lib/storage";
import { PageHeader, DL, StudentStageBadge } from "@/components/app/page";
import { toStudentStage } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, HatchBar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";
import { cn, formatDate, humanize, initials } from "@/lib/utils";
import { SaveJobButton } from "../save-button";
import { ApplyDialog } from "./apply-dialog";
import { JobSections } from "@/components/app/job-sections";
import { CompanyStory } from "@/components/app/company-story";
import { companyTile, pay } from "@/components/site/job-card";
import { atsJobInput, scoreResume } from "@/lib/services/resume-ats";
import { scoreLabel, skillsMatch } from "@/lib/ats/score";
import { SkillsMatchView } from "@/components/app/skills-match";
import { ProfileTabs } from "../../profile/profile-tabs";

export default async function JobDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ apply?: string }> }) {
  const { apply } = await searchParams;
  const actor = await getActor();
  let data;
  try { data = await getJobForStudent(actor, (await params).id); } catch (e) { if (e instanceof NotFoundError) notFound(); throw e; }
  const { job, eligibility, student } = data;
  const [resumes, documents, logo, banner] = await Promise.all([
    db.resume.findMany({ where: { studentId: actor!.studentId! }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, isDefault: true } }),
    db.studentDocument.findMany({ where: { studentId: actor!.studentId! }, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, name: true } }),
    assetUrl(job.org.logoKey),
    assetUrl(job.org.bannerKey),
  ]);
  const last = job.applications[0];
  const active = last && !["WITHDRAWN", "REJECTED"].includes(last.stage);
  const closed = job.deadline && job.deadline < new Date();
  const match = hasPreferences(student) ? preferenceMatch(job, student) : null;
  // ATS score of the student's default resume for this job, based on the job's required skills.
  const defaultResume = resumes[0] ? await db.resume.findUnique({ where: { id: resumes[0].id } }) : null;
  const ats = defaultResume ? await scoreResume(defaultResume, atsJobInput(job)).catch(() => null) : null;
  const atsSkills = ats ? skillsMatch(ats) : null;

  const applyButton = active
    ? <Button asChild variant="secondary" className="h-12"><Link href={`/student/applications/${last!.id}`}>View application <StudentStageBadge stage={toStudentStage(last!.stage, false)} className="ml-1" /></Link></Button>
    : <ApplyDialog job={{ id: job.id, title: job.title, questions: job.questions.map((q) => ({ id: q.id, question: q.question, required: q.required })), requiredDocuments: job.requiredDocuments }} resumes={resumes} documents={documents} disabled={!eligibility.eligible || !!closed} defaultOpen={apply === "1"} triggerClassName="h-12 px-7" />;

  return (
    <div className="pb-24">
      <PageHeader title={job.title} crumb="Details" description={`${job.org.name} · ${job.location}`} back={job.drive ? { href: `/student/drives/${job.drive.id}`, label: job.drive.title } : { href: "/student/jobs", label: "Explore jobs" }} />
      {!eligibility.eligible && <div className="mb-5 flex items-start gap-3 rounded-3xl bg-destructive/[0.06] px-5 py-4 text-sm text-destructive ring-1 ring-destructive/20"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><span><b>You&apos;re not eligible:</b> {eligibility.reasons.join("; ")}.</span></div>}
      {closed && <div className="mb-5 rounded-3xl bg-muted px-5 py-4 text-sm">Applications closed on {formatDate(job.deadline)}.</div>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[22.5rem_minmax(0,1fr)]">
        <aside className="space-y-3 xl:sticky xl:top-24 xl:self-start">
          <div className="panel p-2">
            <div className="rounded-[1.4rem] bg-secondary/80 p-5">
              <div className="flex items-start justify-between gap-3">
                {logo ? <Avatar name={job.org.name} src={logo} className="h-16 w-16 rounded-2xl" /> : <span className={cn("flex h-16 w-16 items-center justify-center rounded-2xl text-lg font-bold", companyTile(job.org.name))}>{initials(job.org.name)}</span>}
                {!job.driveId && <SaveJobButton jobId={job.id} saved={job.savedBy.length > 0} iconOnly />}
              </div>
              <h2 className="mt-4 font-display text-2xl font-medium leading-tight tracking-tight">{job.org.name}</h2>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{job.location}</p>
              <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-brand-teal px-2.5 py-1 font-medium text-white">{humanize(job.employmentType)}</span>
                <span className="rounded-full bg-card px-2.5 py-1">{humanize(job.workMode)}</span>
                {job.department && <span className="rounded-full bg-card px-2.5 py-1">{job.department}</span>}
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 px-3 pb-2 pt-4">
              <div className="min-w-0">
                <div className="font-display font-semibold">{pay(job)}</div>
                <div className="text-xs text-muted-foreground">{job.deadline ? `Apply by ${formatDate(job.deadline)}` : "No deadline"}</div>
              </div>
            </div>
          </div>

          {match && (
            <div className="panel p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-medium"><Sparkles className="h-4 w-4 text-brand-teal" /> Job match</div>
                <div className="text-right"><div className="font-display text-3xl font-medium tabular-nums leading-none">{match.percent}%</div><div className="mt-1 text-[11px] text-muted-foreground">Match rate</div></div>
              </div>
              <ul className="mt-4 space-y-1.5">
                {match.parts.map((p) => (
                  <li key={p.label} className="flex items-center gap-2">
                    <span className="flex w-[7.5rem] shrink-0 items-center justify-between rounded-full bg-card px-3 py-1.5 text-xs font-medium shadow-sm ring-1 ring-black/[0.05]">
                      {p.label}<span className={cn("flex items-center gap-1 text-[11px]", p.percent >= 50 ? "text-brand-teal" : "text-destructive")}><span className="h-1.5 w-1.5 rounded-full bg-current" />{p.percent}%</span>
                    </span>
                    <HatchBar value={p.percent} tone={p.percent >= 50 ? "teal" : "rose"} className="h-7 flex-1" label={`${p.label}: ${p.percent}%`} />
                  </li>
                ))}
              </ul>
              <Link href="/student/profile#preferences" className="mt-3 inline-block text-xs font-semibold text-brand-teal hover:underline">Based on your job preferences</Link>
            </div>
          )}

          {defaultResume && (
            <div className="panel p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0"><div className="flex items-center gap-2 font-medium"><FileSearch className="h-4 w-4 text-brand-teal" /> Resume ATS score</div><div className="mt-0.5 truncate text-xs text-muted-foreground">{defaultResume.name}</div></div>
                {ats && <div className="text-right"><div className="font-display text-3xl font-medium tabular-nums leading-none">{ats.score}<span className="text-base text-muted-foreground">/100</span></div><div className="mt-1 text-[11px] text-muted-foreground">{scoreLabel(ats.score)}</div></div>}
              </div>
              {atsSkills ? <div className="mt-4"><SkillsMatchView match={atsSkills} compact /></div> : !ats && <p className="mt-3 text-sm text-muted-foreground">We couldn&apos;t read this resume. Open the full check to see why.</p>}
              <Link href={`/student/resumes/ats?jobId=${job.id}&resumeId=${defaultResume.id}`} className="mt-3 inline-block text-xs font-semibold text-brand-teal hover:underline">See the full ATS report</Link>
            </div>
          )}

          <div className="panel p-5">
            <div className="mb-3 flex items-center gap-2 font-medium">{eligibility.eligible ? <BadgeCheck className="h-4 w-4 text-brand-teal" /> : <CircleAlert className="h-4 w-4 text-destructive" />} Eligibility</div>
            <p className="text-sm text-muted-foreground">{eligibility.eligible ? "This job fits your role and skills, and you meet its degree, branch, batch, CGPA and backlog rules." : eligibility.reasons.join("; ")}</p>
            <Link href={`/student/resumes/ats?jobId=${job.id}`} className="mt-4 flex items-center gap-3 rounded-2xl bg-muted/70 p-3 text-sm transition-colors hover:bg-muted">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card text-primary"><FileSearch className="h-4 w-4" /></span>
              <span><span className="block font-medium">Check resume match</span><span className="text-xs text-muted-foreground">Compare a saved resume with this role</span></span>
            </Link>
          </div>
        </aside>

        <div className="min-w-0">
          <ProfileTabs sectionTab={{}} tabs={[{ value: "role", label: "About the role" }, { value: "details", label: "Details" }, { value: "company", label: "Company" }]}>
            <TabsContent value="role" className="space-y-5">
              <Card><CardHeader><CardTitle className="text-lg">About the role</CardTitle></CardHeader><CardContent className="whitespace-pre-line text-[15px] leading-relaxed text-foreground/85">{job.description}</CardContent></Card>
              {job.responsibilities && <Card><CardHeader><CardTitle className="text-lg">Responsibilities</CardTitle></CardHeader><CardContent className="whitespace-pre-line text-[15px] leading-relaxed text-foreground/85">{job.responsibilities}</CardContent></Card>}
              <JobSections job={job} />
            </TabsContent>
            <TabsContent value="details">
              <Card><CardContent className="space-y-6 p-6">
                <DL items={[
                  ["Type", humanize(job.employmentType)], ["Work mode", humanize(job.workMode)], ["Department", job.department],
                  [job.employmentType === "INTERNSHIP" ? "Stipend" : "Salary", pay(job)],
                  ...(job.durationMonths ? [["Duration", `${job.durationMonths} months`] as [string, string]] : []),
                  ["Experience", `${job.experienceMin}${job.experienceMax ? `–${job.experienceMax}` : "+"} years`], ["Vacancies", job.vacancies], ["Deadline", formatDate(job.deadline)],
                  ...(job.minCgpa ? [["Minimum CGPA", String(job.minCgpa)] as [string, string]] : []),
                  ...(job.graduationYears.length ? [["Batches", job.graduationYears.join(", ")] as [string, string]] : []),
                  ...(job.eligibleDepartments.length ? [["Departments", job.eligibleDepartments.join(", ")] as [string, string]] : []),
                ]} />
                {job.skills.length > 0 && <div><div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Skills</div><div className="flex flex-wrap gap-1.5">{job.skills.map((s) => <span key={s} className="rounded-full bg-muted px-3 py-1.5 text-sm">{s}</span>)}</div></div>}
              </CardContent></Card>
            </TabsContent>
            <TabsContent value="company">
              <Card><CardContent className="space-y-4 p-6 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {banner && <img src={banner} alt="" className="aspect-[4/1] w-full rounded-2xl object-cover" />}
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/[0.07] text-primary"><Building2 className="h-5 w-5" /></span>
                  <div><div className="font-display text-lg font-semibold">{job.org.name}</div><p className="text-muted-foreground">{[job.org.industry, job.org.companySize && `${job.org.companySize} employees`, job.org.city].filter(Boolean).join(" · ")}</p></div>
                </div>
                {job.org.description && <p className="whitespace-pre-line text-[15px] leading-relaxed">{job.org.description}</p>}
                <CompanyStory org={job.org} />
                {job.org.website && <a href={job.org.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-brand-teal hover:underline">{job.org.website} <ExternalLink className="h-3.5 w-3.5" /></a>}
              </CardContent></Card>
            </TabsContent>
          </ProfileTabs>
        </div>
      </div>

      {/* Floating action bar */}
      <div className="fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 lg:pl-[17.5rem]">
        <div className="flex items-center gap-2 rounded-full bg-card/95 p-1.5 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.4)] ring-1 ring-black/5 backdrop-blur">
          <span className="hidden items-center gap-2 pl-4 pr-2 text-sm sm:flex"><CalendarClock className="h-4 w-4 text-muted-foreground" />{job.deadline ? `Apply by ${formatDate(job.deadline, "dd MMM")}` : "Open"}</span>
          {!job.driveId && <SaveJobButton jobId={job.id} saved={job.savedBy.length > 0} iconOnly className="h-12 w-12" />}
          {applyButton}
        </div>
      </div>
    </div>
  );
}
