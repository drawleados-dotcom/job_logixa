import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, Bell, Bookmark, CalendarClock, Check, ClipboardCheck, ClipboardList, FileText, MapPin, Megaphone, Search, Sparkles, TrendingUp, Video, X, BadgeCheck, GraduationCap, Hourglass } from "lucide-react";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { CLOSING_SOON_DAYS, studentDashboard } from "@/lib/services/analytics";
import { assetUrl } from "@/lib/storage";
import { completionMessage } from "@/lib/profile-strength";
import { scoreLabel, scoreTone } from "@/lib/ats/score";
import { ROUND_LABEL, STUDENT_STAGE_LABEL } from "@/lib/constants";
import { confirmInterviewAction } from "@/server/actions/student";
import { PageHeader } from "@/components/app/page";
import { ActionButton } from "@/components/app/action-button";
import { companyTile, pay } from "@/components/site/job-card";
import { Avatar, HatchBar } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDate, formatInTz, humanize, initials, timeAgo } from "@/lib/utils";
import { ProfileCard } from "./profile/profile-card";
import { ApplicationsPie } from "./applications-pie";
import { NotificationList } from "./notification-list";
import { BuildResumeButton, PreviewResumeButton, UploadResumeButton } from "./resumes/popups";
import { VerifyMobile } from "./verify-mobile";

/** One tile of the bento grid: icon, title, optional count and tagline, a link to the full page, then its content. */
function Tile({ title, tagline, icon: Icon, count, href, linkLabel, dark, className, children }: {
  title: string; tagline?: string; icon: LucideIcon; count?: number; href: string; linkLabel: string; dark?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className={cn("flex min-w-0 flex-col p-5", dark ? "rounded-3xl bg-primary text-primary-foreground" : "panel", className)}>
      <div className="mb-4 flex items-center gap-2.5">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", dark ? "bg-white/10" : "bg-primary/[0.07] text-primary")}><Icon className="h-4 w-4" /></span>
        <h2 className="min-w-0 font-display text-base font-semibold leading-tight tracking-tight">{title}</h2>
        {!!count && <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", dark ? "bg-white/10" : "bg-muted")}>{count}</span>}
        <Link href={href} aria-label={linkLabel} title={linkLabel} className={cn("icon-btn ml-auto h-9 w-9", dark && "border-transparent bg-brand-teal text-white hover:bg-brand-teal/85")}><ArrowUpRight /></Link>
      </div>
      {tagline && <p className="-mt-1 mb-4 text-sm text-muted-foreground">{tagline}</p>}
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  );
}

/** What a tile says when there is nothing in it yet, and what to do about it. */
function Empty({ title, children, href, action, dark }: { title?: string; children: React.ReactNode; href?: string; action?: string; dark?: boolean }) {
  return (
    <div className={cn("flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl px-4 py-6 text-center text-sm", dark ? "bg-white/[0.06] text-primary-foreground/75" : "bg-muted/60 text-muted-foreground")}>
      <div className="max-w-xs">
        {title && <p className={cn("mb-1 font-medium", dark ? "text-primary-foreground" : "text-foreground")}>{title}</p>}
        <p>{children}</p>
      </div>
      {href && action && <Button asChild size="sm" variant={dark ? "accent" : "outline"}><Link href={href}>{action}</Link></Button>}
    </div>
  );
}

function CompanyLogo({ name, src }: { name: string; src: string | null | undefined }) {
  return src
    ? <Avatar name={name} src={src} className="h-10 w-10 rounded-xl" />
    : <span aria-hidden="true" className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold", companyTile(name))}>{initials(name)}</span>;
}

/** An open job in a list: company, pay, the date to apply by and how well it matches. */
function JobRow({ job: j, logo, badge }: { job: Job; logo: string | null | undefined; badge?: { percent: number; label: string } | null }) {
  return (
    <li>
      <Link href={`/student/jobs/${j.id}`} className={ROW}>
        <CompanyLogo name={j.org.name} src={logo} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{j.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{j.org.name} · {j.location} · {humanize(j.employmentType)}</span>
        </span>
        <span className="hidden shrink-0 text-right sm:block">
          <span className="block text-sm font-medium">{pay(j)}</span>
          {j.deadline && <span className="block text-xs text-muted-foreground">Apply by {formatDate(j.deadline, "dd MMM")}</span>}
        </span>
        {badge && <Badge variant={badge.percent >= 70 ? "success" : "default"} className="shrink-0">{badge.percent}% {badge.label}</Badge>}
      </Link>
    </li>
  );
}

/** "Closes today", "Closes tomorrow" or "Closes in 5 days", by the calendar in India. */
function closesIn(deadline: Date) {
  const day = (d: Date) => Math.floor((+d + 5.5 * 3600_000) / 86400_000);
  const days = day(deadline) - day(new Date());
  return days <= 0 ? "Closes today" : days === 1 ? "Closes tomorrow" : `Closes in ${days} days`;
}

/** Part of an interview's date or time, in the interview's own time zone. */
const inTz = (iv: { scheduledAt: Date; timezone: string }, parts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: iv.timezone, ...parts }).format(iv.scheduledAt);

type Job = Awaited<ReturnType<typeof studentDashboard>>["jobs"]["items"][number];

const ROW = "flex min-w-0 items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-muted";
const SUBHEAD = "mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground";
const LEVEL: Record<string, number> = { BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3, EXPERT: 4 };

/** The student portal's home: the profile card and a tile per part of the job hunt, each linking to its page. */
export default async function StudentDashboard() {
  const actor = (await getActor())!;
  const [d, p, avatar] = await Promise.all([
    studentDashboard(actor),
    db.studentProfile.findUniqueOrThrow({ where: { id: actor.studentId! }, include: { college: { select: { name: true } } } }),
    assetUrl(actor.avatarKey),
  ]);
  const jobs = d.jobs.items.slice(0, 4);
  const resumes = d.resumes.slice(0, 2); // the third place is "Add New Resume"
  // The eligible ones that aren't right above already.
  const recommended = new Set(jobs.map((j) => j.id));
  const eligible = d.eligible.items.filter((j) => !recommended.has(j.id)).slice(0, 6);
  const internships = d.closingInternships.items.slice(0, 3);
  const logos = new Map(await Promise.all([...jobs, ...eligible, ...internships].map(async (j) => [j.id, await assetUrl(j.org.logoKey)] as const)));
  const skills = [...d.skills].sort((a, b) => (LEVEL[b.level ?? ""] ?? 0) - (LEVEL[a.level ?? ""] ?? 0)).slice(0, 5);
  const steps = [
    { label: "Application Submitted", value: d.journey.applied, href: "/student/applications" },
    { label: "Shortlisted", value: d.journey.shortlisted, href: "/student/applications" },
    { label: "Interviewed", value: d.journey.interviewed, href: "/student/interviews" },
    { label: "Offers", value: d.journey.offers, href: "/student/offers" },
    { label: "Hired", value: d.journey.hired, href: "/student/offers" },
    { label: "Rejected", value: d.journey.rejected, href: "/student/applications?stage=REJECTED", rejected: true },
  ];

  const name = actor.name.trim().split(/\s+/)[0]!;

  return (
    <>
      <PageHeader title={d.firstVisit ? `Welcome, ${name}` : `Welcome back, ${name}!`} crumb="Career Dashboard" description="Stay connected with opportunities that match your skills and aspirations."
        actions={<Button asChild><Link href="/student/jobs"><Search /> Find jobs</Link></Button>} />
      {!actor.phoneVerified && <VerifyMobile />}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-flow-dense md:grid-cols-2 xl:grid-cols-12">
        <ProfileCard p={p} name={actor.name} avatar={avatar} plain={JSON.parse(JSON.stringify({ ...p, name: actor.name }))} linksHref="/student/profile#links" className="xl:col-span-5 2xl:col-span-4" />

        <Tile title="Recommended jobs" icon={Sparkles} count={d.jobs.total} href="/student/jobs" linkLabel="See all recommended jobs" className="md:col-span-2 xl:col-span-7 2xl:col-span-8">
          {jobs.length === 0 ? (
            <Empty href="/student/resumes" action="Update my resume">{d.jobs.basis.resume ? "No open jobs match the skills in your resume closely right now. Listing more of your skills in it can bring up more." : "Add your resume and jobs that match its skills appear here."}</Empty>
          ) : (
            <ul className="space-y-1">
              {jobs.map((j) => <JobRow key={j.id} job={j} logo={logos.get(j.id)} badge={j.skillsMatch && d.jobs.basis.from ? { percent: j.skillsMatch.percent, label: "skills match" } : j.match && { percent: j.match.percent, label: "match" }} />)}
            </ul>
          )}
        </Tile>

        <Tile title="Eligible jobs" icon={BadgeCheck} count={d.eligible.total} href="/student/jobs?view=eligible" linkLabel="See all eligible jobs" className="md:col-span-2 xl:col-span-12">
          {d.eligible.total === 0 ? (
            <Empty href="/student/profile#preferences" action="Edit job preferences">No open jobs you&apos;re eligible for right now. Adding roles and skills to your preferences can bring up more.</Empty>
          ) : eligible.length === 0 ? (
            <p className="text-sm text-muted-foreground">Every open job you&apos;re eligible for is already in your recommended jobs.</p>
          ) : (
            <ul className={cn("grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-1", eligible.length > 1 && "xl:grid-cols-2")}>
              {eligible.map((j) => <JobRow key={j.id} job={j} logo={logos.get(j.id)} badge={j.match && { percent: j.match.percent, label: "match" }} />)}
            </ul>
          )}
        </Tile>

        <Tile title="My Applications" icon={ClipboardList} href="/student/applications" linkLabel="See all applications" dark className="xl:col-span-6">
          {d.total === 0 ? (
            <Empty dark href="/student/jobs" action="Find jobs">Apply to a job and follow every step here.</Empty>
          ) : (
            <>
              <div className="flex items-end gap-2">
                <span className="font-display text-5xl font-medium leading-none tracking-tight tabular-nums">{d.active}</span>
                <span className="pb-1 text-sm text-primary-foreground/75">Active Application{d.active === 1 ? "" : "s"}</span>
              </div>
              {/* Three rows tall; more scroll, with a scrollbar that stays visible so it's clear there are more. */}
              <ul className={cn("mt-5 space-y-1", d.applications.length > 3 && "max-h-[10.25rem] overflow-y-auto overscroll-contain pr-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/30 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-white/10 [&::-webkit-scrollbar]:w-1.5")}>
                {d.applications.map((a) => (
                  <li key={a.id}>
                    <Link href={`/student/applications/${a.id}`} className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/[0.06] px-3 py-2 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{a.job.title}</span>
                        <span className="block truncate text-xs text-primary-foreground/70">{a.job.org.name}</span>
                      </span>
                      <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium", a.studentStage === "ASSESSMENT" ? "bg-amber-300 text-amber-950" : "bg-white/10")}>{STUDENT_STAGE_LABEL[a.studentStage]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Tile>

        <Tile title="Upcoming Interviews" icon={CalendarClock} count={d.upcomingInterviews.length} href="/student/interviews" linkLabel="See all interviews" className="md:col-span-2 xl:col-span-6">
          {d.upcomingInterviews.length === 0 ? (
            <div className="flex flex-1 flex-col justify-between gap-4 rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
              <p>Your scheduled interviews will appear here. Keep exploring opportunities and stay ready for your next career milestone.</p>
              <Link href="/student/jobs" aria-label="Search for jobs" title="Search for jobs" className="flex h-11 w-11 shrink-0 items-center justify-center self-end rounded-full bg-primary text-primary-foreground shadow-sm transition-transform hover:scale-105"><Search className="h-4 w-4" /></Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {d.upcomingInterviews.slice(0, 3).map((iv) => (
                <li key={iv.id} className="flex gap-3">
                  <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-teal/10 leading-none text-brand-teal">
                    <span className="font-display text-lg font-semibold tabular-nums">{inTz(iv, { day: "numeric" })}</span>
                    <span className="mt-0.5 text-[11px] font-medium">{inTz(iv, { month: "short" })}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/student/applications/${iv.applicationId}`} className="block truncate text-sm font-medium hover:text-primary hover:underline">{iv.application.job.title}</Link>
                    <div className="truncate text-xs text-muted-foreground">{iv.application.job.org.name} · {ROUND_LABEL[iv.round]}</div>
                    <div className="text-xs text-muted-foreground">{inTz(iv, { weekday: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" })} ({iv.durationMinutes} min)</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {iv.candidateConfirmed ? <Badge variant="success"><Check className="h-3 w-3" /> Confirmed</Badge>
                        : iv.rescheduleRequestedAt ? <Badge variant="warning">Reschedule requested</Badge>
                        : <ActionButton size="sm" action={confirmInterviewAction.bind(null, iv.id)}>Confirm attendance</ActionButton>}
                      {iv.meetingLink && <a href={iv.meetingLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"><Video className="h-3.5 w-3.5" />Join</a>}
                      {iv.venue && <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{iv.venue}</span></span>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tile>

        <Tile title="Internships closing soon" icon={Hourglass} count={d.closingInternships.total} href="/student/internships?sort=deadline" linkLabel="See all internships" className="md:col-span-2 xl:col-span-6">
          {internships.length === 0 ? (
            <Empty href="/student/internships" action="Find internships">No internships you&apos;re eligible for close in the next {CLOSING_SOON_DAYS} days.</Empty>
          ) : (
            <ul className="space-y-1">
              {internships.map((j) => (
                <li key={j.id}>
                  <Link href={`/student/jobs/${j.id}`} className={ROW}>
                    <CompanyLogo name={j.org.name} src={logos.get(j.id)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{j.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{j.org.name} · {j.location} · {pay(j)}</span>
                    </span>
                    <Badge variant="warning" className="shrink-0">{closesIn(j.deadline!)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tile>

        <Tile title="Upcoming campus drives" icon={GraduationCap} count={d.drives.length} href="/student/drives" linkLabel="See all campus drives" className="md:col-span-2 xl:col-span-6">
          {!d.collegeVerified ? (
            <Empty href="/student/profile#academic" action="Check my college">Your college&apos;s placement drives appear here once it has verified you.</Empty>
          ) : d.drives.length === 0 ? (
            <Empty>No drives are planned right now. New ones from your college appear here.</Empty>
          ) : (
            <ul className="space-y-1">
              {d.drives.slice(0, 3).map((v) => (
                <li key={v.id}>
                  <Link href={`/student/drives/${v.id}`} className={ROW}>
                    <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-teal/10 leading-none text-brand-teal">
                      <span className="font-display text-lg font-semibold tabular-nums">{formatDate(v.driveDate, "d")}</span>
                      <span className="mt-0.5 text-[11px] font-medium">{formatDate(v.driveDate, "MMM")}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{v.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{v.companies.map((c) => c.company.name).join(", ") || "Companies to be announced"}{v.venue && ` · ${v.venue}`}</span>
                      {!v.registered && v.eligibility.eligible && v.registrationDeadline && v.registrationDeadline >= new Date() && <span className="block text-xs text-muted-foreground">Register by {formatDate(v.registrationDeadline, "dd MMM")}</span>}
                    </span>
                    {v.registered ? <Badge variant="success" className="shrink-0">Registered</Badge> : v.eligibility.eligible ? <Badge className="shrink-0">Eligible</Badge> : <Badge variant="destructive" className="shrink-0" title={v.eligibility.reasons.join("; ")}>Not eligible</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tile>

        <Tile title="Career Journey" icon={TrendingUp} href="/student/profile" linkLabel="Open my profile" className="md:col-span-2 xl:col-span-12">
          <div className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <h3 className={SUBHEAD}>Application Overview</h3>
              <ApplicationsPie split={d.split} />
            </div>
            <div className="min-w-0 border-t pt-5 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0">
              <h3 className={SUBHEAD}>Recruitment Milestones</h3>
              <ol className="space-y-0.5">
                {steps.map((s) => (
                  <li key={s.label} className={cn(s.rejected && "!mt-1.5 border-t pt-1.5")}>
                    <Link href={s.href} className="flex items-center gap-3 rounded-full px-1.5 py-1.5 text-sm transition-colors hover:bg-muted">
                      <span aria-hidden="true" className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full", !s.value ? "border-2 border-border" : s.rejected ? "bg-destructive text-white" : "bg-brand-teal text-white")}>{s.value > 0 && (s.rejected ? <X className="h-3 w-3" /> : <Check className="h-3 w-3" />)}</span>
                      <span className={cn("flex-1", !s.value && "text-muted-foreground")}>{s.label}</span>
                      <span className={cn("pr-1 font-display font-semibold tabular-nums", !s.value && "font-normal text-muted-foreground")}>{s.value}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
            <div className="min-w-0 border-t pt-5 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0">
              <h3 className={SUBHEAD}>Profile Completion</h3>
              <div className="font-display text-4xl font-medium leading-none tabular-nums">{d.completion.percent}%</div>
              <HatchBar value={d.completion.percent} tone={d.completion.percent === 100 ? "teal" : "navy"} className="mt-3" label={`Profile Completion ${d.completion.percent}%`} />
              <p className="mt-3 text-sm text-muted-foreground">{completionMessage(d.completion)}</p>
              {d.completion.missing.length > 0 && <Button asChild size="sm" variant="outline" className="mt-3"><Link href="/student/profile">Complete my profile</Link></Button>}
            </div>
          </div>
        </Tile>

        <Tile title="Skills & Expertise" tagline="Showcase the skills that define your professional potential." icon={ClipboardCheck} href="/student/profile#skills" linkLabel="Edit my skills" className="xl:col-span-3">
          {skills.length === 0 ? (
            <Empty href="/student/profile#skills" action="Add skills">Add your skills to be matched to jobs.</Empty>
          ) : (
            <ul className="space-y-3.5">
              {skills.map((s) => (
                <li key={s.name} className="text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate" title={s.name}>{s.name}</span>
                    {s.level && <span className="shrink-0 text-xs text-muted-foreground">{humanize(s.level)}</span>}
                  </div>
                  {s.level && <span aria-hidden="true" className="mt-1.5 flex gap-1">{[1, 2, 3, 4].map((n) => <span key={n} className={cn("h-1.5 flex-1 rounded-full", n <= LEVEL[s.level!]! ? "bg-brand-teal" : "bg-foreground/10")} />)}</span>}
                </li>
              ))}
            </ul>
          )}
        </Tile>

        <Tile title="Resume Manager" tagline="Manage your resumes and present your experience with confidence." icon={FileText} count={d.resumes.length} href="/student/resumes" linkLabel="Manage resumes" className="xl:col-span-9">
          <ul className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-3">
            {resumes.map((r) => (
              <li key={r.id} className="flex min-w-0 flex-col rounded-2xl bg-muted/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08] text-primary"><FileText className="h-4 w-4" /></span>
                  <PreviewResumeButton resumeId={r.id} name={r.name} size="sm" variant="outline" />
                </div>
                <div className="mt-3 line-clamp-2 break-words text-sm font-medium" title={r.name}>{r.name}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">Added {formatDate(r.createdAt)}</div>
                <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-3 text-xs">
                  {r.isDefault && <Badge variant="success">Default</Badge>}
                  <Link href={`/student/resumes/ats?resumeId=${r.id}`} className="rounded-full font-medium text-primary hover:underline">
                    {r.atsScore === null ? "Check ATS score" : <Badge variant={scoreTone(r.atsScore)}>ATS {r.atsScore} · {scoreLabel(r.atsScore)}</Badge>}
                  </Link>
                </div>
              </li>
            ))}
            <li className={cn("flex min-h-32 min-w-0 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-4 text-center", resumes.length === 0 && "xl:col-span-3", resumes.length === 1 && "xl:col-span-2")}>
              <h3 className="text-sm font-medium">Add New Resume</h3>
              <div className="flex flex-wrap justify-center gap-2">
                <UploadResumeButton size="sm" />
                <BuildResumeButton size="sm" variant="outline" />
              </div>
            </li>
          </ul>
        </Tile>

        <Tile title="Activity & Assessments" icon={Bell} href="/student/inbox" linkLabel="Open my inbox" className="md:col-span-2 xl:col-span-7">
          <div className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
            <div className="min-w-0">
              <h3 className={SUBHEAD}>Recent Activity</h3>
              {d.recent.length === 0 ? <p className="text-sm text-muted-foreground">You&apos;re all caught up.</p> : <NotificationList items={d.recent} />}
            </div>
            <div className="min-w-0 border-t pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
              <h3 className={SUBHEAD}>Assessment Pending</h3>
              {d.assessments.length === 0 ? <p className="text-sm text-muted-foreground">None right now. Assessments employers send you appear here.</p> : (
                <ul className="space-y-1">
                  {d.assessments.slice(0, 3).map((a) => (
                    <li key={a.id}>
                      <Link href={`/student/inbox/${a.id}`} className={cn(ROW, "flex-col items-start gap-2 bg-warning/10 p-3 hover:bg-warning/[0.16]")}>
                        <span className="w-full min-w-0">
                          <span className="block truncate text-sm font-medium">{a.job.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">{a.job.org.name} · {a.interviews[0] ? formatInTz(a.interviews[0].scheduledAt, a.interviews[0].timezone) : `sent ${timeAgo(a.stageChangedAt)}`}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">Start Assessment</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <h3 className={cn(SUBHEAD, "mt-5 border-t pt-4")}>Announcements</h3>
              {d.announcements.length === 0 ? <p className="text-sm text-muted-foreground">Notices from your college and Logixa appear here.</p> : (
                <ul className="space-y-1">
                  {d.announcements.map((a) => (
                    <li key={a.id}>
                      <Link href="/student/drives" className="flex items-start gap-2.5 rounded-2xl p-2 transition-colors hover:bg-muted">
                        <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{a.title}</span>
                          <span className="line-clamp-2 text-xs text-muted-foreground">{a.body}</span>
                          <span className="block text-[11px] text-muted-foreground">{a.org?.name ?? "Logixa"} · {timeAgo(a.createdAt)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Tile>

        <Tile title="Saved jobs" icon={Bookmark} count={d.saved.total} href="/student/saved-jobs" linkLabel="See all saved jobs" className="md:col-span-2 xl:col-span-5">
          {d.saved.items.length === 0 ? (
            <Empty title="No Saved Opportunities Yet" href="/student/jobs" action="Find jobs">Save interesting opportunities to revisit and apply when you&apos;re ready.</Empty>
          ) : (
            <ul className="space-y-1">
              {d.saved.items.slice(0, 3).map((j) => (
                <li key={j.jobId}>
                  <Link href={`/student/jobs/${j.jobId}`} className={ROW}>
                    <CompanyLogo name={j.company} src={j.logoUrl} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{j.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{j.company} · {j.location}</span>
                    </span>
                    <span className={cn("shrink-0 text-xs", j.open ? "text-muted-foreground" : "font-medium text-destructive")}>{!j.open ? "Closed" : j.deadline ? `Apply by ${formatDate(j.deadline, "dd MMM")}` : `Saved ${timeAgo(j.savedAt)}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tile>
      </div>
    </>
  );
}
