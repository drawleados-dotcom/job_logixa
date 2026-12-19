import Link from "next/link";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState, FilterBar, FilterSelect } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ACTIVE_STAGES, ROUND_LABEL } from "@/lib/constants";
import { formatInTz, timeAgo } from "@/lib/utils";
import { addDays, addMonths, aroundDays, dayKey, dayLabel, parseDay, parseMonth, weekOf } from "@/lib/calendar-days";
import { StatTile } from "@/components/app/employer-dashboard";
import { RECRUITER_ROLES } from "@/lib/auth/guards";
import { getStageSettings } from "@/lib/services/pipeline";
import { scorecardsDueWhere } from "@/lib/services/recruitment-pace";
import { InterviewActions, RescheduleRequest, ScheduleInterview } from "../candidates/[id]/interviews";
import { InterviewCalendar } from "./calendar";
import { CalendarCheck, CalendarClock, CalendarRange, CheckCircle2, MessageSquareWarning } from "lucide-react";
import type { ApplicationStage, InterviewRound, Prisma } from "@prisma/client";

/** The interview stages a candidate can be moved into, and the round each one stands for. */
const STAGE_ROUND = { INTERVIEW_1: "ROUND_1", INTERVIEW_2: "ROUND_2", HR_INTERVIEW: "HR" } as const satisfies Partial<Record<ApplicationStage, InterviewRound>>;

export default async function CompanyInterviews({ searchParams }: { searchParams: Promise<{ when?: string; mine?: string; day?: string; month?: string }> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const orgId = actor!.org!.id;
  const now = new Date();
  const canRecruit = (RECRUITER_ROLES as string[]).includes(actor!.memberRole!);
  // Candidates moved to an interview stage whose interview has no time yet. They have no panel,
  // so they're left out of "Where I'm an interviewer", and they aren't past.
  const today = dayKey(now);
  const week = weekOf(today);
  const day = parseDay(sp.day);
  const month = parseMonth(sp.month) ?? (day ?? today).slice(0, 7);
  // The days listed below, when the list is for particular ones.
  const days = day ? { from: day, to: day } : sp.when === "today" ? { from: today, to: today } : sp.when === "week" ? week : null;
  const on = (i: { scheduledAt: Date; timezone: string }, d: { from: string; to: string }) => { const k = dayKey(i.scheduledAt, i.timezone); return k >= d.from && k <= d.to; };
  const monthDays = { from: `${month}-01`, to: addDays(`${addMonths(month, 1)}-01`, -1) };
  const inOrg = { application: { job: { orgId } }, ...(sp.mine ? { panel: { some: { userId: actor!.id } } } : {}) } satisfies Prisma.InterviewWhereInput;
  const listWhere: Prisma.InterviewWhereInput = days ? { scheduledAt: aroundDays(days.from, days.to), status: { not: "CANCELLED" } }
    : sp.when === "feedback" ? scorecardsDueWhere(orgId, now) : sp.when === "completed" ? { status: "COMPLETED" } : sp.when === "past" ? { scheduledAt: { lt: now } } : sp.when === "all" ? {} : { scheduledAt: { gte: now }, status: "SCHEDULED" };
  const newestFirst = !days && ["past", "feedback", "completed"].includes(sp.when ?? "");
  const showAwaiting = !sp.mine && !day && (!sp.when || sp.when === "all");
  const [found, inMonth, thisWeek, feedbackDue, completed, candidates, awaiting, stageSettings, members] = await Promise.all([
    db.interview.findMany({
      where: { ...inOrg, ...listWhere },
      include: { application: { include: { job: { select: { title: true } }, student: { include: { user: { select: { name: true } } } } } }, panel: { include: { user: { select: { name: true } } } }, _count: { select: { feedback: true } } },
      orderBy: { scheduledAt: newestFirst ? "desc" : "asc" },
      take: 200,
    }),
    db.interview.findMany({ where: { ...inOrg, status: { not: "CANCELLED" }, scheduledAt: aroundDays(monthDays.from, monthDays.to) }, select: { id: true, scheduledAt: true, timezone: true, application: { select: { student: { select: { user: { select: { name: true } } } } } } }, orderBy: { scheduledAt: "asc" } }),
    db.interview.findMany({ where: { ...inOrg, status: { not: "CANCELLED" }, scheduledAt: aroundDays(week.from, week.to) }, select: { scheduledAt: true, timezone: true } }),
    db.interview.count({ where: { ...inOrg, ...scorecardsDueWhere(orgId, now) } }),
    db.interview.count({ where: { ...inOrg, status: "COMPLETED" } }),
    canRecruit ? db.application.findMany({ where: { job: { orgId }, stage: { in: ACTIVE_STAGES.filter((s) => s !== "OFFER_RELEASED") } }, orderBy: { stageChangedAt: "desc" }, take: 200, select: { id: true, job: { select: { title: true } }, student: { select: { user: { select: { name: true } } } } } }) : [],
    showAwaiting ? db.application.findMany({
      where: {
        job: { orgId },
        customStage: null,
        OR: Object.entries(STAGE_ROUND).map(([stage, round]) => ({ stage: stage as ApplicationStage, interviews: { none: { round, status: "SCHEDULED" } } })),
      },
      select: { id: true, stage: true, stageChangedAt: true, job: { select: { title: true } }, student: { select: { user: { select: { name: true } } } } },
      orderBy: { stageChangedAt: "asc" },
      take: 200,
    }) : [],
    getStageSettings(orgId),
    canRecruit ? db.orgMember.findMany({ where: { orgId }, include: { user: { select: { id: true, name: true } } } }) : [],
  ]);
  const team = members.map((m) => ({ id: m.userId, name: m.user.name, role: m.role }));
  const interviews = days ? found.filter((i) => on(i, days)) : found;
  const href = (params: Record<string, string | null>) => {
    const q = new URLSearchParams(Object.entries({ ...sp, ...params }).filter((e): e is [string, string] => !!e[1]));
    return `/company/interviews${q.size ? `?${q}` : ""}`;
  };
  const tile = (when: string) => ({ href: href({ when, day: null }), active: !day && sp.when === when });
  const title = day ? dayLabel(day) : { today: "Today", week: "This week", feedback: "Feedback pending", completed: "Completed", past: "Past interviews", all: "All interviews" }[sp.when ?? ""] ?? "Upcoming interviews";
  const roundFor = (stage: ApplicationStage) => STAGE_ROUND[stage as keyof typeof STAGE_ROUND];
  type Row = (typeof interviews)[number];
  const actions = (i: Row) => <InterviewActions interview={i} appId={i.applicationId} canRecruit={canRecruit} isPanelist={i.panel.some((p) => p.userId === actor!.id)} />;
  const request = (i: Row) => <RescheduleRequest interview={{ ...i, rescheduleRequestTimes: i.rescheduleRequestTimes.map((t) => t.toISOString()) }} appId={i.applicationId} canRecruit={canRecruit} format={i.rescheduleRequestTimes.map((t) => formatInTz(t, i.timezone))} />;
  return (
    <>
      <PageHeader title="Interviews" description="All interviews across your jobs." actions={canRecruit && candidates.length > 0 ? <ScheduleInterview team={team} candidates={candidates.map((c) => ({ value: c.id, label: `${c.student.user.name} · ${c.job.title}` }))} /> : undefined} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Today" value={thisWeek.filter((i) => on(i, { from: today, to: today })).length} icon={CalendarCheck} {...tile("today")} />
        <StatTile label="This Week" value={thisWeek.filter((i) => on(i, week)).length} icon={CalendarRange} {...tile("week")} />
        <StatTile label="Feedback Pending" value={feedbackDue} icon={MessageSquareWarning} {...tile("feedback")} />
        <StatTile label="Completed" value={completed} icon={CheckCircle2} {...tile("completed")} />
      </div>
      {/* From lg up: a small calendar beside the list. Below that they stack, calendar first. */}
      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
      <InterviewCalendar month={month} day={day} today={today} href={href}
        items={inMonth.map((i) => ({ id: i.id, name: i.application.student.user.name, scheduledAt: i.scheduledAt, timezone: i.timezone }))} />
      <div className="min-w-0">
      <FilterBar action="/company/interviews">
        <FilterSelect label="When" name="when" defaultValue={sp.when} allLabel="Upcoming" options={[{ value: "today", label: "Today" }, { value: "week", label: "This week" }, { value: "past", label: "Past" }, { value: "feedback", label: "Feedback pending" }, { value: "completed", label: "Completed" }, { value: "all", label: "All" }]} />
        <FilterSelect label="Panel" name="mine" defaultValue={sp.mine} allLabel="Everyone" options={[{ value: "1", label: "Where I'm an interviewer" }]} />
      </FilterBar>
      {awaiting.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-1 text-base font-semibold">Needs a time ({awaiting.length})</h2>
          <p className="mb-3 text-sm text-muted-foreground">Candidates moved to an interview stage. Schedule the interview to add it to the board and notify the candidate.</p>
          <Card><ul className="divide-y">
            {awaiting.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <Link href={`/company/candidates/${a.id}`} className="block truncate font-medium hover:text-primary">{a.student.user.name}</Link>
                  <p className="truncate text-sm text-muted-foreground">{a.job.title} · {stageSettings.labels[a.stage] ?? ROUND_LABEL[roundFor(a.stage)]} · moved {timeAgo(a.stageChangedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="warning">not scheduled</Badge>
                  {canRecruit && <ScheduleInterview applicationId={a.id} team={team} round={roundFor(a.stage)} label="Schedule" title={`Schedule ${ROUND_LABEL[roundFor(a.stage)]} · ${a.student.user.name}`} />}
                </div>
              </li>
            ))}
          </ul></Card>
        </section>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">{title} ({interviews.length})</h2>{day && <Link scroll={false} href={href({ day: null })} className="text-sm font-medium text-primary hover:underline">Clear day</Link>}</div>
      {interviews.length === 0 ? <EmptyState icon={CalendarClock} title="No interviews" description={days ? "Nothing is scheduled for these dates." : sp.when === "completed" ? "Interviews marked completed show here." : sp.when === "feedback" ? "Every interview that has taken place has a scorecard." : awaiting.length ? "Schedule one of the candidates above to see it here." : "Move a candidate to an interview stage, then schedule the interview here."} /> : (
        <>
        {/* Until the column beside the calendar is wide enough for the table: one card per interview. */}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 min-[1360px]:hidden">
          {interviews.map((i) => (
            <li key={i.id}>
              <Card className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/company/candidates/${i.applicationId}`} className="block truncate font-semibold hover:text-primary">{i.application.student.user.name}</Link>
                    <p className="truncate text-sm text-muted-foreground">{i.application.job.title}</p>
                  </div>
                  <StatusBadge status={i.status} />
                </div>
                <p className="mt-3 flex items-center gap-2 text-sm font-medium"><CalendarClock className="h-4 w-4 shrink-0 text-muted-foreground" />{formatInTz(i.scheduledAt, i.timezone)}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div><dt className="text-xs text-muted-foreground">Round</dt><dd>{ROUND_LABEL[i.round]}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Mode</dt><dd className="capitalize">{i.mode.toLowerCase()}{i.meetingLink && <> · <a href={i.meetingLink} target="_blank" rel="noreferrer" className="normal-case text-primary">join</a></>}</dd></div>
                  <div className="min-w-0"><dt className="text-xs text-muted-foreground">Panel</dt><dd className="truncate">{i.panel.map((p) => p.user.name).join(", ") || "—"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Feedback</dt><dd>{i._count.feedback}</dd></div>
                </dl>
                {(i.candidateConfirmed || (i.status === "SCHEDULED" && i.rescheduleRequestedAt)) && (
                  <div className="mt-3 flex flex-wrap gap-1">{i.candidateConfirmed && <Badge variant="success">confirmed</Badge>}{i.status === "SCHEDULED" && i.rescheduleRequestedAt && <Badge variant="warning">reschedule requested</Badge>}</div>
                )}
                {request(i)}
                <div className="mt-3">{actions(i)}</div>
              </Card>
            </li>
          ))}
        </ul>
        <Card className="hidden min-[1360px]:block"><Table className="[&_td]:px-3 [&_td:first-child]:pl-5 [&_td:last-child]:pr-5 [&_th]:px-3 [&_th:first-child]:pl-5 [&_th:last-child]:pr-5">
          <THead><TR><TH>When</TH><TH>Candidate</TH><TH>Type</TH><TH>Panel</TH><TH>Status</TH><TH>Actions</TH></TR></THead>
          <TBody>{interviews.map((i) => (
            <TR key={i.id}>
              <TD className="min-w-[7.5rem]">{formatInTz(i.scheduledAt, i.timezone)}<div className="text-xs text-muted-foreground">{i.durationMinutes} min</div></TD>
              <TD><Link href={`/company/candidates/${i.applicationId}`} className="font-medium hover:text-primary">{i.application.student.user.name}</Link><div className="text-xs text-muted-foreground">{i.application.job.title}</div></TD>
              <TD>{ROUND_LABEL[i.round]}<div className="text-xs text-muted-foreground"><span className="capitalize">{i.mode.toLowerCase()}</span>{i.meetingLink && <> · <a href={i.meetingLink} target="_blank" rel="noreferrer" className="text-primary">join</a></>}</div></TD>
              <TD className="max-w-[120px] truncate">{i.panel.map((p) => p.user.name).join(", ") || "—"}</TD>
              <TD><div className="flex flex-wrap gap-1"><StatusBadge status={i.status} />{i.candidateConfirmed && <Badge variant="success">confirmed</Badge>}{i.status === "SCHEDULED" && i.rescheduleRequestedAt && <Badge variant="warning">reschedule requested</Badge>}</div><div className="mt-1 whitespace-nowrap text-xs text-muted-foreground">Feedback: {i._count.feedback}</div></TD>
              <TD className="max-w-xs">{actions(i)}{request(i)}</TD>
            </TR>
          ))}</TBody>
        </Table></Card>
        </>
      )}
      </div>
      </div>
    </>
  );
}
