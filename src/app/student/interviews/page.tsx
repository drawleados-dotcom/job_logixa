import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState } from "@/components/app/page";
import { CALENDAR_TABS, PageTabs } from "@/components/app/page-tabs";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/app/action-button";
import { confirmInterviewAction } from "@/server/actions/student";
import { ROUND_LABEL } from "@/lib/constants";
import { RESCHEDULE_REQUEST_CUTOFF_HOURS } from "@/lib/services/hiring";
import { formatDateTime } from "@/lib/utils";
import { CalendarClock, MapPin, Video } from "lucide-react";
import Link from "next/link";
import { RequestReschedule } from "./request-reschedule";

export default async function StudentInterviews() {
  const actor = await requirePortal("STUDENT");
  const now = new Date();
  const interviews = await db.interview.findMany({
    where: { application: { studentId: actor!.studentId! } },
    include: { application: { include: { job: { select: { title: true, org: { select: { name: true } } } } } } },
    orderBy: { scheduledAt: "asc" },
  });
  const upcoming = interviews.filter((i) => i.status === "SCHEDULED" && i.scheduledAt >= now);
  const past = interviews.filter((i) => !upcoming.includes(i)).reverse();
  const Item = ({ iv }: { iv: (typeof interviews)[number] }) => (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{iv.application.job.title}</span><Badge variant="secondary">{ROUND_LABEL[iv.round]}</Badge><StatusBadge status={iv.status} />{iv.rescheduleCount > 0 && <Badge variant="warning">Rescheduled</Badge>}</div>
        <div className="text-sm text-muted-foreground">{iv.application.job.org.name}</div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-1"><CalendarClock className="h-4 w-4" />{formatDateTime(iv.scheduledAt)} ({iv.durationMinutes} min)</span>
          {iv.meetingLink && <a href={iv.meetingLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><Video className="h-4 w-4" />Join meeting</a>}
          {iv.venue && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{iv.venue}</span>}
        </div>
        {iv.instructions && <p className="rounded-md bg-muted/50 p-2 text-sm"><b>Instructions:</b> {iv.instructions}</p>}
        {iv.status === "SCHEDULED" && iv.rescheduleRequestedAt && (
          <p className="rounded-md bg-warning/[0.08] p-2 text-sm ring-1 ring-warning/20">
            <b>Reschedule requested</b> — you suggested {(iv.rescheduleRequestTimes ?? []).map((t) => formatDateTime(t)).join(", ")}. Waiting for the employer; the interview stays at its current time until they accept.
          </p>
        )}
        <Link href={`/student/applications/${iv.applicationId}`} className="text-xs text-primary hover:underline">View application & feedback</Link>
      </div>
      {iv.status === "SCHEDULED" && iv.scheduledAt >= now && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
          {iv.candidateConfirmed ? <Badge variant="success">Attendance confirmed</Badge> : !iv.rescheduleRequestedAt && <ActionButton size="sm" action={confirmInterviewAction.bind(null, iv.id)}>Confirm attendance</ActionButton>}
          {iv.scheduledAt.getTime() - now.getTime() >= RESCHEDULE_REQUEST_CUTOFF_HOURS * 3600_000 && <RequestReschedule interviewId={iv.id} current={formatDateTime(iv.scheduledAt)} pending={!!iv.rescheduleRequestedAt} />}
        </div>
      )}
    </li>
  );
  return (
    <>
      <PageHeader title="Calendar & interviews" compact description="Reminders are sent 24 hours before each interview. Can't make a time? Request a reschedule." />
      <PageTabs {...CALENDAR_TABS} current="/student/interviews" />
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Upcoming</h2>
      {upcoming.length === 0 ? <EmptyState icon={CalendarClock} title="No upcoming interviews" /> : <Card><ul className="divide-y">{upcoming.map((iv) => <Item key={iv.id} iv={iv} />)}</ul></Card>}
      <h2 className="mb-2 mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Past & cancelled</h2>
      {past.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : <Card><ul className="divide-y">{past.map((iv) => <Item key={iv.id} iv={iv} />)}</ul></Card>}
    </>
  );
}
