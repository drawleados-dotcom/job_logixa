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
        <FilterSelect label="When" name="when" defaultValue={sp.when} options={[{ value: "past", label: "Past" }, { value: "all", label: "All" }]} />
        <FilterSelect label="Panel" name="mine" defaultValue={sp.mine} options={[{ value: "1", label: "Where I'm an interviewer" }]} />
      </FilterBar>
      {interviews.length === 0 ? <EmptyState icon={CalendarClock} title="No interviews" description="Schedule interviews from a candidate's page." /> : (
        <Card><Table>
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
      )}
    </>
  );
}
