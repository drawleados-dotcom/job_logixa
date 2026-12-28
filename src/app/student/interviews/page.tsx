import Link from "next/link";
import { ArrowRight, CalendarClock, Clock, MapPin, Video } from "lucide-react";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import type { Actor } from "@/lib/auth/actor";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/app/action-button";
import { confirmInterviewAction } from "@/server/actions/student";
import { ROUND_LABEL } from "@/lib/constants";
import { RESCHEDULE_REQUEST_CUTOFF_HOURS } from "@/lib/services/hiring";
import { searchJobs } from "@/lib/services/jobs";
import { cn, formatDateTime, formatInTz, humanize } from "@/lib/utils";
import { JobTiles } from "../jobs/job-tiles";
import { InterviewCalendar, type Mark } from "./calendar";
import { RequestReschedule } from "./request-reschedule";

const TITLE = "text-xl font-semibold text-primary";
const JOBS = 3;
const MODE: Record<string, string> = { ONLINE: "Virtual", ONSITE: "In person", PHONE: "Phone", CAMPUS: "On campus" };

/** Part of a date, in the interview's own time zone. */
const inTz = (d: Date, timeZone: string, parts: Intl.DateTimeFormatOptions, locale = "en-IN") => new Intl.DateTimeFormat(locale, { timeZone, ...parts }).format(d);
/** yyyy-MM-dd */
const dayIn = (d: Date, timeZone: string) => inTz(d, timeZone, { year: "numeric", month: "2-digit", day: "2-digit" }, "en-CA");

/** The jobs to show under the interviews: the recommended ones, then others they can apply to. Internships have their own page. */
async function jobsForYou(actor: Actor) {
  const found = new Map<string, Awaited<ReturnType<typeof searchJobs>>["items"][number]>();
  for (const view of ["recommended", "eligible", "all"]) {
    for (const j of (await searchJobs(actor, { view })).items) if (j.employmentType !== "INTERNSHIP") found.set(j.id, found.get(j.id) ?? j);
    if (found.size >= JOBS) break;
  }
  return [...found.values()].slice(0, JOBS);
}

export default async function StudentInterviews() {
  const actor = await requirePortal("STUDENT");
  const now = new Date();
  const [interviews, jobs] = await Promise.all([
    db.interview.findMany({
      where: { application: { studentId: actor.studentId! } },
      include: { application: { include: { job: { select: { title: true, org: { select: { name: true } } } } } } },
      orderBy: { scheduledAt: "asc" },
    }),
    jobsForYou(actor),
  ]);
  const upcoming = interviews.filter((i) => i.status === "SCHEDULED" && i.scheduledAt >= now);
  const past = interviews.filter((i) => !upcoming.includes(i)).reverse();
  // Cancelled ones stay in the list below, off the calendar.
  const marks: Mark[] = interviews.filter((i) => i.status !== "CANCELLED").map((iv) => ({
    id: `interview-${iv.id}`, day: dayIn(iv.scheduledAt, iv.timezone), title: `${iv.application.job.title} at ${iv.application.job.org.name}`,
    time: inTz(iv.scheduledAt, iv.timezone, { hour: "numeric", minute: "2-digit" }), state: upcoming.includes(iv) ? "upcoming" : "past",
  }));
  const today = dayIn(now, "Asia/Kolkata");

  const item = (iv: (typeof interviews)[number]) => {
    const next = upcoming.includes(iv);
    return (
      <li key={iv.id} id={`interview-${iv.id}`} className="flex scroll-mt-24 flex-wrap items-start gap-x-4 gap-y-3 rounded-2xl p-3 transition-colors target:bg-brand-teal/[0.08] target:ring-1 target:ring-brand-teal/40 sm:p-4">
        <span aria-hidden="true" className={cn("flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl font-semibold uppercase leading-tight", next ? "bg-brand-teal/10 text-brand-teal" : "bg-muted text-muted-foreground")}>
          <span className="text-lg tabular-nums">{inTz(iv.scheduledAt, iv.timezone, { day: "2-digit" })}</span><span className="text-sm">{inTz(iv.scheduledAt, iv.timezone, { month: "short" })}</span>
        </span>
        <div className="min-w-0 flex-1 basis-56 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-words font-semibold"><Link href={`/student/applications/${iv.applicationId}`} className="hover:text-primary hover:underline">{iv.application.job.title}</Link></h3>
            <Badge variant="secondary">{ROUND_LABEL[iv.round]}</Badge>
            {!next && <StatusBadge status={iv.status} />}
            {iv.rescheduleCount > 0 && <Badge variant="warning">Rescheduled</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">{iv.application.job.org.name}</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1.5"><Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />{formatInTz(iv.scheduledAt, iv.timezone)} ({iv.durationMinutes} min)</span>
            <span className="inline-flex items-center gap-1.5">{iv.venue && <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />}{[MODE[iv.mode] ?? humanize(iv.mode), iv.venue].filter(Boolean).join(", ")}</span>
          </p>
          {iv.instructions && <p className="whitespace-pre-line rounded-xl bg-muted/70 px-3 py-2 text-sm"><b>Instructions:</b> {iv.instructions}</p>}
          {next && iv.rescheduleRequestedAt && (
            <p className="rounded-xl bg-warning/[0.08] px-3 py-2 text-sm ring-1 ring-warning/20">
              <b>Reschedule requested.</b> You suggested {(iv.rescheduleRequestTimes ?? []).map((t) => formatDateTime(t)).join(", ")}. The interview stays at its current time until the employer accepts.
            </p>
          )}
          {!next && <Link href={`/student/applications/${iv.applicationId}`} className="inline-block text-sm font-medium text-primary hover:underline">View application &amp; feedback</Link>}
        </div>
        {next && (
          <div className="flex flex-wrap items-center gap-2 xl:w-48 xl:flex-col xl:items-stretch">
            {iv.candidateConfirmed ? <Badge variant="success" className="justify-center">Attendance confirmed</Badge> : !iv.rescheduleRequestedAt && <ActionButton size="sm" action={confirmInterviewAction.bind(null, iv.id)}>Confirm attendance</ActionButton>}
            {iv.meetingLink && <Button asChild size="sm" variant="outline"><a href={iv.meetingLink} target="_blank" rel="noreferrer"><Video /> Join meeting</a></Button>}
            {+iv.scheduledAt - +now >= RESCHEDULE_REQUEST_CUTOFF_HOURS * 3600_000 && <RequestReschedule interviewId={iv.id} current={formatInTz(iv.scheduledAt, iv.timezone)} pending={!!iv.rescheduleRequestedAt} />}
          </div>
        )}
      </li>
    );
  };

  return (
    <>
      <PageHeader title="Calendar & Interviews" compact description="Reminders are sent 24 hours before each interview. Can't make a time? Request a reschedule." />

      {/* A quarter for the calendar and three for the interviews; on smaller screens the calendar keeps a width its days fit in. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 md:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <section aria-label="Interview calendar" className="panel min-w-0 p-4 md:sticky md:top-24">
          <InterviewCalendar marks={marks} today={today} start={upcoming[0] ? dayIn(upcoming[0].scheduledAt, upcoming[0].timezone) : today} />
        </section>
        <section aria-labelledby="upcoming-title" className="panel min-w-0 p-4 sm:p-5">
          <h2 id="upcoming-title" className={cn(TITLE, "flex items-center gap-2 px-1")}>Upcoming interviews{upcoming.length > 0 && <span className="rounded-full bg-muted px-2.5 py-0.5 text-sm tabular-nums">{upcoming.length}</span>}</h2>
          {upcoming.length ? <ul className="mt-3 space-y-1">{upcoming.map(item)}</ul> : (
            <div className="flex flex-col items-center gap-3 px-4 py-14 text-center text-sm text-muted-foreground">
              <CalendarClock aria-hidden="true" className="h-8 w-8 text-primary" />
              <p className="max-w-sm">No interviews are scheduled right now. When an employer schedules one, it appears here and on the calendar.</p>
            </div>
          )}
        </section>
      </div>

      <section aria-labelledby="jobs-title" className="mt-9">
        <h2 id="jobs-title" className={cn(TITLE, "mb-3")}>{jobs.some((j) => j.eligibility.eligible) ? "Jobs for you" : "Open jobs"}</h2>
        {jobs.length ? <JobTiles jobs={jobs} studentId={actor.studentId!} /> : <p className="panel px-6 py-10 text-center text-sm text-muted-foreground">There are no open jobs right now. New ones appear here.</p>}
        <div className="mt-6 flex justify-center"><Button asChild size="lg"><Link href="/student/jobs">Explore jobs <ArrowRight /></Link></Button></div>
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past-title" className="panel mt-9 p-4 sm:p-5">
          <h2 id="past-title" className={cn(TITLE, "px-1")}>Past &amp; cancelled interviews</h2>
          <ul className="mt-3 space-y-1">{past.map(item)}</ul>
        </section>
      )}
    </>
  );
}
