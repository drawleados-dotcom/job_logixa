import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Award, BarChart3, Bookmark, BookOpen, Building2, CalendarDays, ChevronRight, CircleCheck, Clock, FileText, GraduationCap, Layers, Sparkles, Target, TrendingUp, User } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { CLOSING_SOON_DAYS, studentDashboard } from "@/lib/services/analytics";
import { SKILL_TARGET } from "@/lib/services/career";
import { MIN_SKILLS_MATCH } from "@/lib/services/jobs";
import { assetUrl } from "@/lib/storage";
import { ROUND_LABEL } from "@/lib/constants";
import { confirmInterviewAction } from "@/server/actions/student";
import { StudentStageBadge } from "@/components/app/page";
import { ActionButton } from "@/components/app/action-button";
import { Avatar, Progress } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDate, humanize, timeAgo } from "@/lib/utils";
import { Opportunities, type Opportunity, type OpportunityTab } from "./opportunities";
import { PreviewResumeButton } from "./resumes/popups";
import { ScoreBreakdown } from "./score-breakdown";
import { TargetRole } from "./target-role";
import { VerifyMobile } from "./verify-mobile";

type Data = Awaited<ReturnType<typeof studentDashboard>>;
type Job = Data["jobs"]["items"][number];
type Drive = Data["drives"][number];

/** Rows a list shows here; its link opens the rest. */
const SHOWN = 3;
const LINK = "inline-flex shrink-0 items-center gap-1 rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const More = ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => <Link href={href} className={cn(LINK, className)}>{children} <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>;

/** The heading of a card: icon, title and a link on the right. */
function Head({ icon: Icon, title, small, children }: { icon: LucideIcon; title: string; small?: boolean; children?: React.ReactNode }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-y-1", small ? "gap-x-2" : "gap-x-3")}>
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
      <h2 className={cn("mr-auto font-semibold tracking-tight", small ? "text-base" : "text-lg")}>{title}</h2>
      {children}
    </div>
  );
}

/** One of the four figures at the top. */
function Stat({ icon: Icon, label, children, link }: { icon: LucideIcon; label: string; children: React.ReactNode; link: React.ReactNode }) {
  return (
    <section aria-label={label} className="panel flex min-w-0 gap-3 p-5">
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="text-sm font-medium text-muted-foreground">{label}</h2>
        <div className="mb-3 mt-1.5">{children}</div>
        <div className="mt-auto">{link}</div>
      </div>
    </section>
  );
}
const FIGURE = "font-display text-[1.75rem] font-semibold leading-none tabular-nums";

/** One of the four small cards at the bottom, with its button on the last line. */
function Small({ icon: Icon, title, note, link, button, children }: { icon: LucideIcon; title: string; /** In red under the title, e.g. "Coming soon"; the link then stays on the right. */ note?: string; link: React.ReactNode; button?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="panel flex min-w-0 flex-col p-5">
      <div className="border-b pb-3">
        {note ? (
          <div className="flex items-start gap-2">
            <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="mr-auto min-w-0"><h2 className="text-base font-semibold tracking-tight">{title}</h2><p className="text-sm font-semibold text-destructive">{note}</p></div>
            <div className="mt-0.5 shrink-0">{link}</div>
          </div>
        ) : <Head icon={Icon} title={title} small>{link}</Head>}
      </div>
      <div className="flex-1 py-4 text-sm">{children}</div>
      {button && <Button asChild variant="secondary" className="justify-start rounded-xl"><Link href={button.href}>{button.label} <ArrowRight /></Link></Button>}
    </section>
  );
}

function CompanyLogo({ name, src }: { name: string; src: string | null | undefined }) {
  return src ? <Avatar name={name} src={src} className="h-10 w-10 rounded-xl" />
    : <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-primary"><Building2 className="h-5 w-5" /></span>;
}

/** The score over the past month, one point per day the dashboard was opened. */
function Trend({ scores }: { scores: number[] }) {
  const low = Math.min(...scores) - 2, range = Math.max(...scores) + 2 - low;
  const line = scores.map((s, i) => `${(i / (scores.length - 1)) * 100},${30 - ((s - low) / range) * 28}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label={`Career Health over the past month, from ${scores[0]} to ${scores.at(-1)}`} className="h-10 w-full text-brand-teal">
      <polygon points={`0,30 ${line} 100,30`} className="fill-current opacity-10" />
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** Whole days from today, by the calendar in India. */
const daysUntil = (d: Date) => { const day = (x: Date) => Math.floor((+x + 5.5 * 3600_000) / 86400_000); return day(d) - day(new Date()); };
const inDays = (d: Date) => { const n = daysUntil(d); return n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`; };
const closes = (d: Date | null): Opportunity["closes"] => d && { text: `Closes ${inDays(d)}`, soon: daysUntil(d) <= CLOSING_SOON_DAYS, date: `Apply by ${formatDate(d, "dd MMM")}` };
/** Part of an interview's date or time, in the interview's own time zone. */
const inTz = (iv: { scheduledAt: Date; timezone: string }, parts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: iv.timezone, ...parts }).format(iv.scheduledAt);
const time = (iv: { scheduledAt: Date; timezone: string }) => inTz(iv, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
const points = (n: number) => `${n > 0 ? "+" : ""}${n} point${Math.abs(n) === 1 ? "" : "s"}`;

function whyMatched(j: Job) {
  const skills = j.skillsMatch?.matched ?? [];
  const role = j.match?.parts.some((p) => p.label === "Role" && p.percent === 100);
  return [
    skills.length ? `your ${skills.slice(0, 3).join(", ")} skill${skills.length === 1 ? "" : "s"}` : "",
    role ? "one of your preferred roles" : "",
  ].filter(Boolean).join(", and ").replace(/^./, (c) => c.toUpperCase()) || null;
}

/** `bySkills`: the rate is the match with the skills in the resume, as on Recommended for you. */
function fromJob(j: Job, bySkills: boolean): Opportunity {
  const percent = (bySkills ? j.skillsMatch : j.match)?.percent;
  return {
    id: j.id, href: `/student/jobs/${j.id}`, title: j.title, org: j.org.name, location: j.location, mode: j.workMode === "ONSITE" ? "In office" : humanize(j.workMode),
    badge: percent == null ? null : { text: `${percent}% fit`, tone: percent >= 70 ? "success" : "default" },
    closes: closes(j.deadline), why: whyMatched(j), saved: j.saved,
  };
}
const canRegister = (v: Drive) => !v.registered && v.eligibility.eligible && !!v.registrationDeadline && v.registrationDeadline >= new Date();
function fromDrive(v: Drive): Opportunity {
  return {
    id: v.id, href: `/student/drives/${v.id}`, title: v.title, org: v.companies.map((c) => c.company.name).join(", ") || "Companies to be announced", location: v.venue, mode: formatDate(v.driveDate, "dd MMM"),
    badge: v.registered ? { text: "Registered", tone: "success" } : v.eligibility.eligible ? { text: "Eligible", tone: "default" } : { text: "Not eligible", tone: "destructive" },
    closes: canRegister(v) ? { ...closes(v.registrationDeadline)!, date: `Register by ${formatDate(v.registrationDeadline, "dd MMM")}` } : null, why: null, saved: null,
  };
}

function opportunityTabs(d: Data): OpportunityTab[] {
  // Matched to the skills in the resume. Without any (or with Student–Job Matching switched off), the jobs they can apply to.
  const matched = !!d.jobs.basis.from;
  const jobs = matched ? d.jobs : d.eligible;
  const rows = (items: Job[], bySkills = false) => items.map((j) => fromJob(j, bySkills));
  return [
    {
      key: "jobs", label: matched ? "Matched jobs" : "Eligible jobs", total: jobs.total, best: rows(jobs.items, matched),
      closing: rows(d.closingSoon.items.filter((j) => !matched || (j.skillsMatch?.percent ?? 0) >= MIN_SKILLS_MATCH), matched),
      all: { href: `/student/jobs?view=${matched ? "recommended" : "eligible"}`, label: "See all jobs" },
      empty: matched ? { text: "No open jobs match the skills in your resume closely right now.", href: "/student/jobs?view=all", action: "Explore open jobs" } : { text: "No open jobs to apply to right now. Upload your resume to be matched as new ones open.", href: "/student/resumes", action: "Upload resume" },
    },
    {
      key: "internships", label: "Internships", total: d.internships.total, best: rows(d.internships.items), closing: rows(d.closingSoon.items.filter((j) => j.employmentType === "INTERNSHIP")),
      all: { href: "/student/internships?view=eligible", label: "See all internships" },
      empty: { text: "No matching internships are available right now.", href: "/student/internships?view=all", action: "Explore internships" },
    },
    {
      key: "drives", label: "Campus drives", total: d.drives.length, best: d.drives.map(fromDrive),
      closing: d.drives.filter((v) => canRegister(v) && daysUntil(v.registrationDeadline!) <= CLOSING_SOON_DAYS).sort((a, b) => +a.registrationDeadline! - +b.registrationDeadline!).map(fromDrive),
      all: { href: "/student/drives", label: "See all campus drives" },
      empty: d.collegeVerified ? { text: "No drives are planned right now. New ones from your college appear here." } : { text: "Once your college is verified, its placement drives appear here.", href: "/student/profile#academic", action: "Check my college" },
    },
  ];
}

type Deadline = { key: string; at: Date | null; day: string; month: string; kind: string; title: string; note: string; due?: boolean; action: React.ReactNode };

/** Interviews, offers, assessments, drives and saved jobs with a date coming up, the first one first. */
function deadlines(d: Data): Deadline[] {
  const on = (at: Date) => ({ at, day: formatDate(at, "dd"), month: formatDate(at, "MMM") });
  const button = (href: string, label: string) => <Button asChild size="sm" variant="outline" className="rounded-xl"><Link href={href}>{label}</Link></Button>;
  const dated: Deadline[] = [
    ...d.upcomingInterviews.map((iv) => ({
      key: iv.id, at: iv.scheduledAt, day: inTz(iv, { day: "2-digit" }), month: inTz(iv, { month: "short" }), kind: iv.round === "ASSESSMENT" ? "Assessment" : "Interview", title: iv.application.job.title,
      note: `${time(iv)} · ${iv.mode === "ONLINE" ? "Virtual" : iv.venue ?? humanize(iv.mode)}`,
      action: iv.candidateConfirmed ? <Badge variant="success">Confirmed</Badge> : iv.rescheduleRequestedAt ? <Badge variant="warning">Reschedule requested</Badge>
        : <ActionButton size="sm" variant="outline" className="rounded-xl" aria-label={`Confirm attendance: ${iv.application.job.title}`} action={confirmInterviewAction.bind(null, iv.id)}>RSVP</ActionButton>,
    })),
    ...d.offers.filter((o) => o.expiresAt).map((o) => ({ key: o.id, ...on(o.expiresAt!), kind: "Offer · Due", due: true, title: o.title, note: `${o.application.job.org.name} · Respond ${inDays(o.expiresAt!)}`, action: button("/student/offers", "Respond") })),
    ...d.drives.filter((v) => daysUntil(v.driveDate) >= 0).map((v) => ({
      key: v.id, ...on(v.driveDate), kind: "Campus drive", title: v.title, note: v.venue ?? "Venue to be announced",
      action: v.registered ? <Badge variant="success">Registered</Badge> : <More href={`/student/drives/${v.id}`}>{canRegister(v) ? "Register" : "Check eligibility"}</More>,
    })),
    ...d.saved.items.filter((j) => j.open && j.deadline && daysUntil(j.deadline) <= CLOSING_SOON_DAYS).map((j) => ({ key: j.jobId, ...on(j.deadline!), kind: "Saved job · Closing", due: true, title: j.title, note: `${j.company} · Closes ${inDays(j.deadline!)}`, action: button(`/student/jobs/${j.jobId}`, "Apply") })),
  ].sort((a, b) => +a.at - +b.at);
  // An assessment the employer set no time for has no date, but it is waiting for the student now.
  const waiting = d.assessments.filter((a) => !a.interviews.length).map((a): Deadline => ({ key: a.id, at: null, day: "", month: "", kind: "Assessment · Due", due: true, title: a.job.title, note: `${a.job.org.name} · Sent ${timeAgo(a.stageChangedAt)}`, action: button(`/student/inbox/${a.id}`, "Start test") }));
  return [...waiting, ...dated];
}

/** The one thing to do next, on the navy banner: what an employer waits for first. */
function nextStep(d: Data): { icon: LucideIcon; title: string; note: string; when?: string; action: React.ReactNode } {
  const style = "shrink-0 rounded-xl bg-white text-primary hover:bg-white/90";
  const link = (href: string, label: string) => <Button asChild className={style}><Link href={href}>{label} <ArrowRight /></Link></Button>;
  const offer = d.offers[0];
  if (offer) return { icon: Award, title: "Respond to your offer", note: `${offer.title} · ${offer.application.job.org.name}`, when: offer.expiresAt ? `Respond ${inDays(offer.expiresAt)}` : undefined, action: link("/student/offers", "View offer") };
  const iv = d.upcomingInterviews.find((i) => !i.candidateConfirmed && !i.rescheduleRequestedAt);
  if (iv) return { icon: CalendarDays, title: "Confirm your interview", note: iv.application.job.title, when: `${inTz(iv, { day: "numeric", month: "short" })}, ${time(iv)}`, action: <ActionButton className={style} action={confirmInterviewAction.bind(null, iv.id)}>Confirm attendance <ArrowRight /></ActionButton> };
  const test = d.assessments[0];
  if (test) return { icon: FileText, title: "Complete your assessment", note: `${test.job.title} · ${test.job.org.name}`, action: link(`/student/inbox/${test.id}`, "Start assessment") };
  if (d.career.health && d.completion.missing.length) return { icon: User, title: "Complete your profile", note: `${d.completion.percent}% done. Employers see complete profiles first`, action: link("/student/profile", "Complete profile") };
  return { icon: Sparkles, title: "Find your next opportunity", note: "Explore the jobs open to you", action: link("/student/jobs", "Explore jobs") };
}

/** What would help most: the key skill furthest from the target, then the resume, then applying. */
function suggestion({ career, resumes }: Data) {
  const gap = career.keySkills.filter((s) => s.points < SKILL_TARGET).sort((a, b) => a.points - b.points || b.demand - a.demand)[0];
  if (gap) return {
    icon: BarChart3, title: gap.points ? `Strengthen your ${gap.name}` : `Learn ${gap.name}`,
    text: `${gap.name} is ${SKILL_TARGET - gap.points} points below your ${career.role} target. ${gap.demand}% of open ${career.role} jobs ask for it.`, href: "/student/profile#skills", action: "Update my skills",
  };
  if (!resumes.length) return { icon: FileText, title: "Add your resume", text: "Jobs are matched to the skills in it, and you need one to apply.", href: "/student/resumes", action: "Add resume" };
  if (!career.role) return { icon: Target, title: "Set your target role", text: "See which skills employers ask for in the role you want, and how close you are.", href: "/student/profile#preferences", action: "Choose a role" };
  if (career.health && (resumes[0]!.atsScore ?? 0) < 75) return { icon: FileText, title: "Improve your resume", text: resumes[0]!.atsScore == null ? "Check how well employers' screening software reads your resume." : `Its ATS score is ${resumes[0]!.atsScore} out of 100. See what to fix.`, href: `/student/resumes/ats?resumeId=${resumes[0]!.id}`, action: "Review resume" };
  return { icon: Sparkles, title: "You're ready to apply", text: `Your skills meet the target${career.role ? ` for ${career.role}` : ""}. Apply to the jobs that fit you best.`, href: "/student/jobs", action: "Explore jobs" };
}

/** The student portal's home. Every figure is the student's own, and each card links to the page behind it. */
export default async function StudentDashboard() {
  const actor = await requirePortal("STUDENT");
  const d = await studentDashboard(actor);
  const { health, keySkills, role } = d.career;
  const tabs = opportunityTabs(d);
  const recent = d.applications.slice(0, SHOWN);
  const logoKeys = new Map([...d.jobs.items, ...d.eligible.items, ...d.internships.items, ...d.closingSoon.items].map((j) => [j.id, j.org]));
  // Only the rows that can show: the first few of each tab, in either order.
  const shown = [...new Map(tabs.flatMap((t) => [...t.best.slice(0, SHOWN), ...t.closing.slice(0, SHOWN)]).map((o) => [o.id, o])).values()];
  const [logos, recentLogos] = await Promise.all([
    Promise.all(shown.map(async (o) => [o.id, <CompanyLogo key={o.id} name={o.org} src={await assetUrl(logoKeys.get(o.id)?.logoKey)} />] as const)),
    Promise.all(recent.map((a) => assetUrl(a.job.org.logoKey))),
  ]);
  const step = nextStep(d), tip = suggestion(d), coming = deadlines(d).slice(0, SHOWN);
  const name = actor.name.trim().split(/\s+/)[0]!;
  const resume = d.resumes[0];
  const savedNext = d.saved.items.filter((j) => j.open && j.deadline).sort((a, b) => +a.deadline! - +b.deadline!)[0];
  const [latest, previous] = d.feedback;
  const { internship, event } = d.learning;
  const tracker = [
    { label: "Applied", value: d.total, href: "/student/applications?stage=SENT" },
    { label: "Shortlisted", value: d.shortlisted, href: "/student/applications" },
    { label: "Interviews", value: d.interviewed, href: "/student/interviews" },
    { label: "Offers", value: d.offered, href: "/student/offers" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-5 xl:grid-cols-2">
        <div className="min-w-0">
          <h1 className="text-[25px] font-semibold leading-tight tracking-tight md:text-[30px]">{d.firstVisit ? "Welcome" : "Welcome back"}, {name}</h1>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">Track applications, prepare for interviews and find the right opportunities.</p>
          <TargetRole roles={d.career.roles} />
        </div>
        <section aria-label="Next step" className="flex min-w-0 flex-col gap-4 rounded-2xl bg-primary p-5 text-primary-foreground sm:flex-row sm:items-center">
          <step.icon aria-hidden="true" className="hidden h-6 w-6 shrink-0 sm:block" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">{step.title}</h2>
            <p className="text-sm">{step.note}{step.when && <> · <span className="font-semibold underline underline-offset-4">{step.when}</span></>}</p>
          </div>
          {step.action}
        </section>
      </div>
      {!actor.phoneVerified && <VerifyMobile />}

      {/* Profile completion and Career Health are gone while Career Readiness is switched off (AI Control Center). */}
      <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2", health && "xl:grid-cols-4")}>
        {health && <>
          <Stat icon={User} label="Profile completion" link={<More href="/student/profile">{d.completion.percent === 100 ? "View profile" : "Complete profile"}</More>}>
            <div className={FIGURE}>{d.completion.percent}%</div>
            <Progress value={d.completion.percent} tone="teal" className="mt-3" />
          </Stat>
          <Stat icon={TrendingUp} label="Career Health" link={health.trend.length > 1 ? <Trend scores={health.trend} /> : <p className="text-sm text-muted-foreground">Your trend starts with your next visit.</p>}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><span className={FIGURE}>{health.score}</span> <span className="text-sm text-muted-foreground">/ 100</span></div>
              {!!health.change && <Badge variant={health.change > 0 ? "success" : "warning"}>{points(health.change)}</Badge>}
            </div>
          </Stat>
        </>}
        <Stat icon={Layers} label="Active applications" link={<More href="/student/applications">Track applications</More>}><div className={FIGURE}>{d.active}</div></Stat>
        <Stat icon={CalendarDays} label="Upcoming interviews" link={<More href="/student/interviews">View schedule</More>}><div className={FIGURE}>{d.upcomingInterviews.length}</div></Stat>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="Application tracker" className="panel min-w-0 overflow-hidden">
          <div className="bg-primary p-5 text-primary-foreground">
            <Head icon={FileText} title="Application tracker"><More href="/student/applications" className="text-primary-foreground">View all applications</More></Head>
            <ol className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl sm:grid-cols-4 sm:gap-0">
              {tracker.map((t, i) => (
                // From sm up each step ends in an arrow over the next one; the last one is teal.
                <li key={t.label} className={cn("relative", i === tracker.length - 1 ? "bg-brand-teal" : "bg-sidebar-accent")}>
                  {i > 0 && <svg aria-hidden="true" viewBox="0 0 12 60" preserveAspectRatio="none" className="absolute inset-y-0 left-0 hidden h-full w-3 sm:block"><path d="M0 0L12 30L0 60Z" className="fill-sidebar-accent" /><path d="M0 0L12 30L0 60" fill="none" stroke="white" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>}
                  <Link href={t.href} className="block px-5 py-3 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white">
                    <span className="block text-sm">{t.label}</span><span className="font-display text-2xl font-semibold tabular-nums">{t.value}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
          <div className="p-5">
            <h3 className="text-sm font-semibold">Recent application activity</h3>
            {recent.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Jobs you apply to are tracked here. <Link href="/student/jobs" className="font-semibold text-primary hover:underline">Explore jobs</Link></p> : (
              <ul className="mt-1 divide-y">
                {recent.map((a, i) => (
                  <li key={a.id}>
                    <Link href={`/student/applications/${a.id}`} className="group flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                      <CompanyLogo name={a.job.org.name} src={recentLogos[i]} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold group-hover:text-primary group-hover:underline">{a.job.title}</span>
                        <span className="block truncate text-sm text-muted-foreground">{a.job.org.name}</span>
                      </span>
                      <span className="max-sm:order-last max-sm:basis-full max-sm:pl-14 sm:w-44"><StudentStageBadge stage={a.studentStage} /></span>
                      <span className="w-14 text-sm text-muted-foreground">{formatDate(a.stageChangedAt, "dd MMM")}</span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section aria-label="Upcoming & deadlines" className="panel flex min-w-0 flex-col p-5">
          <Head icon={CalendarDays} title="Upcoming & deadlines"><More href="/student/interviews">View schedule</More></Head>
          {coming.length === 0 ? <p className="flex flex-1 items-center justify-center py-8 text-center text-sm text-muted-foreground">Interviews, campus drives and closing dates of the jobs you save appear here.</p> : (
            <ul className="mt-2 divide-y">
              {coming.map((c) => (
                <li key={c.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                  <span className={cn("flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl font-semibold uppercase leading-tight", c.due ? "bg-warning/[0.14] text-warning" : "bg-brand-teal/10 text-brand-teal")}>
                    {c.at ? <><span className="text-lg tabular-nums">{c.day}</span><span className="text-sm">{c.month}</span></> : <Clock aria-hidden="true" className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1 basis-40">
                    <div className={cn("text-xs font-semibold uppercase", c.due ? "text-warning" : "text-brand-teal")}>{c.kind}</div>
                    <div className="truncate text-sm font-semibold" title={c.title}>{c.title}</div>
                    <div className="truncate text-sm text-muted-foreground" title={c.note}>{c.note}</div>
                  </div>
                  {c.action}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Opportunities tabs={tabs.map((t) => ({ ...t, best: t.best.slice(0, SHOWN) }))} logos={Object.fromEntries(logos)} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
        <section aria-label="Career Health & skill gaps" className="panel min-w-0 p-5">
          <Head icon={BarChart3} title={health ? "Career Health & skill gaps" : "Skill gaps"}>{health && <ScoreBreakdown score={health.score} parts={health.parts} className={LINK} />}</Head>
          <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
            {health && (
              <div className="flex shrink-0 flex-col items-center gap-2 sm:border-r sm:pr-6">
                <div className="relative h-28 w-28" role="img" aria-label={`Career Health ${health.score} out of 100`}>
                  <svg viewBox="0 0 64 64" aria-hidden="true" className="h-full w-full -rotate-90">
                    <circle cx="32" cy="32" r="28" fill="none" strokeWidth="6" className="stroke-foreground/[0.07]" />
                    {health.score > 0 && <circle cx="32" cy="32" r="28" fill="none" strokeWidth="6" pathLength={100} strokeDasharray="100 100" style={{ strokeDashoffset: 100 - health.score }} className="animate-ring stroke-brand-teal" />}
                  </svg>
                  <span className="absolute inset-0 flex flex-col items-center justify-center"><span className={FIGURE}>{health.score}</span><span className="text-sm text-muted-foreground">/ 100</span></span>
                </div>
                {health.change !== null && <span className={cn("text-sm font-medium", health.change < 0 ? "text-warning" : "text-success")}>{health.change ? `${points(health.change)} this month` : "Steady this month"}</span>}
              </div>
            )}
            <div className="min-w-0 flex-1">
              {keySkills.length === 0 ? (
                <p className="text-sm text-muted-foreground">{role ? `There are no open ${role} jobs to compare your skills with right now.` : <><Link href="/student/profile#preferences" className="font-semibold text-primary hover:underline">Set a target role</Link> to see the skills employers ask for and how close you are.</>}</p>
              ) : <>
                <p className="mb-4 text-sm text-muted-foreground">Key skills vs. target ({SKILL_TARGET}, Advanced)</p>
                <ul className="space-y-4">
                  {keySkills.map((s) => (
                    <li key={s.name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_4.25rem] items-center gap-3 text-sm">
                      <span className="truncate" title={s.name}>{s.name}</span><Progress value={s.points} tone="teal" /><span className="text-right tabular-nums">{s.points} / {SKILL_TARGET}</span>
                    </li>
                  ))}
                </ul>
              </>}
            </div>
          </div>
        </section>

        <section aria-label="AI Career Copilot" className="panel flex min-w-0 flex-col p-5">
          <Head icon={Sparkles} title="AI Career Copilot">{health && <More href="/student/resumes/ats">Review my resume</More>}</Head>
          <div className="mt-4 flex flex-1 items-start gap-4 rounded-2xl bg-brand-teal/10 p-5">
            <tip.icon aria-hidden="true" className="h-6 w-6 shrink-0 text-primary" />
            <div className="min-w-0">
              <h3 className="font-semibold">{tip.title}</h3>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">{tip.text}</p>
              <Button asChild className="rounded-xl"><Link href={tip.href}>{tip.action} <ArrowRight /></Link></Button>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Small icon={GraduationCap} title="My Learning" note="Coming soon" link={<More href="/student/events">Events</More>} button={internship ? { href: "/student/internships#yours", label: "Continue internship" } : { href: "/student/events", label: event ? "View event" : "Explore events" }}>
          {internship ? <>
            <p className="font-semibold">{internship.title}</p><p className="text-muted-foreground">Internship · {internship.companyName}</p>
            <div className="mt-3 flex items-center gap-3"><Progress value={internship.progress} tone="teal" /><span className="tabular-nums">{internship.progress}%</span></div>
          </> : event ? <>
            <p className="font-semibold">{event.title}</p><p className="text-muted-foreground">{humanize(event.type)} · {event.org.name}</p><p className="mt-2">{formatDate(event.startsAt, "dd MMM, h:mm a")}</p>
          </> : <p className="flex gap-2 text-muted-foreground"><BookOpen aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />Internships under way and the workshops and seminars you register for appear here.</p>}
        </Small>

        <Small icon={FileText} title="Resume & Portfolio" link={<More href="/student/resumes">{resume ? "Edit" : "Add"}</More>}>
          {resume ? (
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1 basis-44">
                <p className="truncate font-semibold" title={resume.name}>{resume.name}</p>
                <p className="text-muted-foreground">{resume.isDefault && <><CircleCheck aria-hidden="true" className="mr-1 inline h-4 w-4 align-text-bottom text-success" />Primary · </>}Added {timeAgo(resume.createdAt)}</p>
              </div>
              <PreviewResumeButton resumeId={resume.id} name={resume.name} size="sm" variant="outline" />
            </div>
          ) : <p className="text-muted-foreground">Upload or build a resume to apply and get matched to jobs.</p>}
          <Link href="/student/portfolio" className="mt-4 flex items-center gap-3 border-y py-3 font-semibold hover:text-primary"><Layers aria-hidden="true" className="h-5 w-5" />{d.projects ? `${d.projects} portfolio project${d.projects === 1 ? "" : "s"}` : "Add portfolio projects"}<ChevronRight aria-hidden="true" className="ml-auto h-4 w-4" /></Link>
        </Small>

        <Small icon={Bookmark} title="Saved Jobs" link={<More href="/student/saved-jobs">View all</More>} button={d.saved.total ? { href: "/student/saved-jobs", label: "Review saved roles" } : { href: "/student/jobs", label: "Explore jobs" }}>
          <p><span className={FIGURE}>{d.saved.total}</span> saved role{d.saved.total === 1 ? "" : "s"}</p>
          {savedNext ? (
            <Link href={`/student/jobs/${savedNext.jobId}`} className="mt-3 block rounded-xl bg-warning/10 p-3 hover:bg-warning/[0.16]">
              <span className="flex items-center gap-1.5 font-semibold text-warning"><Clock aria-hidden="true" className="h-4 w-4" />Next closes {inDays(savedNext.deadline!)}</span>
              <span className="block truncate">{savedNext.title} · {savedNext.company}</span>
            </Link>
          ) : d.saved.total === 0 && <p className="mt-3 text-muted-foreground">Save jobs that interest you and come back when you&apos;re ready to apply.</p>}
        </Small>

        <Small icon={Target} title="Interview Prep" link={<More href="/student/interviews">Interviews</More>} button={latest ? { href: `/student/applications/${latest.applicationId}`, label: "View feedback" } : { href: "/student/interviews", label: "View interviews" }}>
          {latest ? <>
            <p className="font-semibold">Latest interview feedback</p>
            <p className="my-2 flex flex-wrap items-center gap-3"><span className={FIGURE}>{latest.percent}%</span>{previous && latest.percent !== previous.percent && <Badge variant={latest.percent > previous.percent ? "success" : "warning"}>{latest.percent > previous.percent ? "+" : ""}{latest.percent - previous.percent} pts</Badge>}</p>
            <p className="text-muted-foreground">{latest.title} · {ROUND_LABEL[latest.round]}</p>
          </> : <p className="text-muted-foreground">Scores and feedback that employers share after an interview appear here, so you know what to work on.</p>}
        </Small>
      </div>
    </div>
  );
}
