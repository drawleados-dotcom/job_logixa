import Link from "next/link";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState, FilterBar, FilterSelect } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ROUND_LABEL } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import { CalendarClock } from "lucide-react";

export default async function CompanyInterviews({ searchParams }: { searchParams: Promise<{ when?: string; mine?: string }> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const now = new Date();
  const interviews = await db.interview.findMany({
    where: {
      application: { job: { orgId: actor!.org!.id } },
      ...(sp.when === "past" ? { scheduledAt: { lt: now } } : sp.when === "all" ? {} : { scheduledAt: { gte: now }, status: "SCHEDULED" }),
      ...(sp.mine ? { panel: { some: { userId: actor!.id } } } : {}),
    },
    include: { application: { include: { job: { select: { title: true } }, student: { include: { user: { select: { name: true } } } } } }, panel: { include: { user: { select: { name: true } } } }, _count: { select: { feedback: true } } },
    orderBy: { scheduledAt: sp.when === "past" ? "desc" : "asc" },
    take: 200,
  });
  return (
    <>
      <PageHeader title="Interviews" description="All interviews across your jobs." />
      <FilterBar action="/company/interviews">
        <FilterSelect label="When" name="when" defaultValue={sp.when} allLabel="Upcoming" className="min-w-0 flex-1 sm:min-w-[150px] sm:flex-none" options={[{ value: "past", label: "Past" }, { value: "all", label: "All" }]} />
        <FilterSelect label="Panel" name="mine" defaultValue={sp.mine} allLabel="Everyone" className="min-w-0 flex-1 sm:min-w-[150px] sm:flex-none" options={[{ value: "1", label: "Where I'm an interviewer" }]} />
      </FilterBar>
      {interviews.length === 0 ? <EmptyState icon={CalendarClock} title="No interviews" description="Schedule interviews from a candidate's page." /> : (
        <>
        {/* Phones: one card per interview, since eight table columns can't fit. */}
        <ul className="space-y-3 md:hidden">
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
        <Card className="hidden md:block"><Table>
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
