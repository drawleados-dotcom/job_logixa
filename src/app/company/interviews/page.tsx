import Link from "next/link";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState, FilterBar, FilterSelect } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ROUND_LABEL } from "@/lib/constants";
import { formatDateTime, timeAgo } from "@/lib/utils";
import { RECRUITER_ROLES } from "@/lib/auth/guards";
import { getStageSettings } from "@/lib/services/pipeline";
import { scorecardsDueWhere } from "@/lib/services/recruitment-pace";
import { ScheduleInterview } from "../candidates/[id]/interviews";
import { CalendarClock } from "lucide-react";
import type { ApplicationStage, InterviewRound } from "@prisma/client";

/** The interview stages a candidate can be moved into, and the round each one stands for. */
const STAGE_ROUND = { INTERVIEW_1: "ROUND_1", INTERVIEW_2: "ROUND_2", HR_INTERVIEW: "HR" } as const satisfies Partial<Record<ApplicationStage, InterviewRound>>;

export default async function CompanyInterviews({ searchParams }: { searchParams: Promise<{ when?: string; mine?: string }> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const orgId = actor!.org!.id;
  const now = new Date();
  const canRecruit = (RECRUITER_ROLES as string[]).includes(actor!.memberRole!);
  // Candidates moved to an interview stage whose interview has no time yet. They have no panel,
  // so they're left out of "Where I'm an interviewer", and they aren't past.
  const showAwaiting = !sp.mine && sp.when !== "past" && sp.when !== "feedback";
  const [interviews, awaiting, stageSettings, members] = await Promise.all([
    db.interview.findMany({
      where: {
        application: { job: { orgId } },
        ...(sp.when === "feedback" ? scorecardsDueWhere(orgId, now) : sp.when === "past" ? { scheduledAt: { lt: now } } : sp.when === "all" ? {} : { scheduledAt: { gte: now }, status: "SCHEDULED" }),
        ...(sp.mine ? { panel: { some: { userId: actor!.id } } } : {}),
      },
      include: { application: { include: { job: { select: { title: true } }, student: { include: { user: { select: { name: true } } } } } }, panel: { include: { user: { select: { name: true } } } }, _count: { select: { feedback: true } } },
      orderBy: { scheduledAt: sp.when === "past" || sp.when === "feedback" ? "desc" : "asc" },
      take: 200,
    }),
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
    canRecruit && showAwaiting ? db.orgMember.findMany({ where: { orgId }, include: { user: { select: { id: true, name: true } } } }) : [],
  ]);
  const team = members.map((m) => ({ id: m.userId, name: m.user.name, role: m.role }));
  const roundFor = (stage: ApplicationStage) => STAGE_ROUND[stage as keyof typeof STAGE_ROUND];
  return (
    <>
      <PageHeader title="Interviews" description="All interviews across your jobs." />
      <FilterBar action="/company/interviews">
        <FilterSelect label="When" name="when" defaultValue={sp.when} allLabel="Upcoming" options={[{ value: "past", label: "Past" }, { value: "feedback", label: "Scorecard pending" }, { value: "all", label: "All" }]} />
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
      {interviews.length === 0 ? <EmptyState icon={CalendarClock} title="No interviews" description={sp.when === "feedback" ? "Every interview that has taken place has a scorecard." : awaiting.length ? "Schedule one of the candidates above to see it here." : "Move a candidate to an interview stage, then schedule the interview here."} /> : (
        <>
        {/* Phones and tablets: one card per interview (two per row on tablets), since eight table columns can't fit. */}
        <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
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
                <p className="mt-3 flex items-center gap-2 text-sm font-medium"><CalendarClock className="h-4 w-4 shrink-0 text-muted-foreground" />{formatDateTime(i.scheduledAt)}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div><dt className="text-xs text-muted-foreground">Round</dt><dd>{ROUND_LABEL[i.round]}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Mode</dt><dd className="capitalize">{i.mode.toLowerCase()}{i.meetingLink && <> · <a href={i.meetingLink} target="_blank" rel="noreferrer" className="normal-case text-primary">join</a></>}</dd></div>
                  <div className="min-w-0"><dt className="text-xs text-muted-foreground">Panel</dt><dd className="truncate">{i.panel.map((p) => p.user.name).join(", ") || "—"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Feedback</dt><dd>{i._count.feedback}</dd></div>
                </dl>
                {(i.candidateConfirmed || (i.status === "SCHEDULED" && i.rescheduleRequestedAt)) && (
                  <div className="mt-3 flex flex-wrap gap-1">{i.candidateConfirmed && <Badge variant="success">confirmed</Badge>}{i.status === "SCHEDULED" && i.rescheduleRequestedAt && <Badge variant="warning">reschedule requested</Badge>}</div>
                )}
              </Card>
            </li>
          ))}
        </ul>
        <Card className="hidden lg:block"><Table>
          <THead><TR><TH>When</TH><TH>Candidate</TH><TH>Job</TH><TH>Round</TH><TH>Mode</TH><TH>Panel</TH><TH>Status</TH><TH>Feedback</TH></TR></THead>
          <TBody>{interviews.map((i) => (
            <TR key={i.id}>
              <TD className="whitespace-nowrap">{formatDateTime(i.scheduledAt)}</TD>
              <TD><Link href={`/company/candidates/${i.applicationId}`} className="font-medium hover:text-primary">{i.application.student.user.name}</Link></TD>
              <TD>{i.application.job.title}</TD>
              <TD>{ROUND_LABEL[i.round]}</TD>
              <TD>{i.mode.toLowerCase()}{i.meetingLink && <> · <a href={i.meetingLink} target="_blank" rel="noreferrer" className="text-primary">join</a></>}</TD>
              <TD className="max-w-[180px] truncate">{i.panel.map((p) => p.user.name).join(", ") || "—"}</TD>
              <TD><div className="flex gap-1"><StatusBadge status={i.status} />{i.candidateConfirmed && <Badge variant="success">confirmed</Badge>}{i.status === "SCHEDULED" && i.rescheduleRequestedAt && <Badge variant="warning">reschedule requested</Badge>}</div></TD>
              <TD>{i._count.feedback}</TD>
            </TR>
          ))}</TBody>
        </Table></Card>
        </>
      )}
    </>
  );
}
