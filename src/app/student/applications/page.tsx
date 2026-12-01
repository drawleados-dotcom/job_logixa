import Link from "next/link";
import { getActor } from "@/lib/auth/current";
import { listStudentApplications } from "@/lib/services/applications";
import { PageHeader, StatusBadge, EmptyState } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { STUDENT_STAGES, STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import { formatDate, timeAgo } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view = "board" } = await searchParams;
  const { apps, saved } = await listStudentApplications(await getActor());
  const toggle = (
    <div className="inline-flex rounded-lg border bg-card p-0.5 text-sm">
      {["board", "table"].map((v) => <Link key={v} href={`?view=${v}`} className={cn("rounded-md px-3 py-1 capitalize", view === v && "bg-primary text-primary-foreground")}>{v}</Link>)}
    </div>
  );
  const cards: Record<string, { id: string; href: string; title: string; sub: string; meta: string }[]> = Object.fromEntries(STUDENT_STAGES.map((s) => [s, []]));
  saved.forEach((s) => cards.SAVED!.push({ id: s.jobId, href: `/student/jobs/${s.jobId}`, title: s.job.title, sub: s.job.org.name, meta: s.job.deadline ? `Apply by ${formatDate(s.job.deadline)}` : "Saved" }));
  apps.forEach((a) => cards[a.studentStage]!.push({ id: a.id, href: `/student/applications/${a.id}`, title: a.job.title, sub: a.job.org.name, meta: a.interviews[0] ? `Interview ${formatDate(a.interviews[0].scheduledAt, "dd MMM, h:mm a")}` : `Updated ${timeAgo(a.stageChangedAt)}` }));
  const tableRows = [
    ...saved.map((s) => ({ key: `saved-${s.jobId}`, href: `/student/jobs/${s.jobId}`, title: s.job.title, company: s.job.org.name, stage: "SAVED" as StudentStage, appliedAt: null as Date | null, updatedAt: s.createdAt })),
    ...apps.map((a) => ({ key: a.id, href: `/student/applications/${a.id}`, title: a.job.title, company: a.job.org.name, stage: a.studentStage, appliedAt: a.appliedAt, updatedAt: a.stageChangedAt })),
  ].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return (
    <>
      <PageHeader title="My Applications" description="Track every application. Stages are updated by employers in real time." actions={toggle} />
      {apps.length === 0 && saved.length === 0 ? <EmptyState title="No applications yet" description="Browse jobs and apply — your progress will appear here." action={<Link href="/student/jobs" className="text-sm font-medium text-primary">Find jobs →</Link>} /> : view === "table" ? (
        <Card>
          <Table className="min-w-[1900px]">
            <THead><TR><TH>Job</TH><TH>Company</TH>{STUDENT_STAGES.map((stage) => <TH key={stage} className="text-center">{STUDENT_STAGE_LABEL[stage]}</TH>)}<TH>Applied</TH><TH>Last update</TH></TR></THead>
            <TBody>
              {tableRows.map((row) => (
                <TR key={row.key}>
                  <TD><Link href={row.href} className="font-medium hover:text-primary">{row.title}</Link></TD>
                  <TD>{row.company}</TD>
                  {STUDENT_STAGES.map((stage) => <TD key={stage} className="text-center">{row.stage === stage ? <StatusBadge status={stage} /> : <span className="text-muted-foreground/30">—</span>}</TD>)}
                  <TD>{row.appliedAt ? formatDate(row.appliedAt) : "—"}</TD>
                  <TD className="text-muted-foreground">{timeAgo(row.updatedAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4">
          <div className="flex gap-3">
            {STUDENT_STAGES.map((s) => (
              <div key={s} className="w-64 shrink-0 rounded-xl bg-muted/50 p-2">
                <div className="flex items-center justify-between px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><span>{STUDENT_STAGE_LABEL[s]}</span><span className="rounded-full bg-background px-2">{cards[s]!.length}</span></div>
                <div className="space-y-2">
                  {cards[s]!.map((c) => (
                    <Link key={c.id} href={c.href} className="block rounded-lg border bg-card p-3 shadow-sm hover:border-primary">
                      <div className="text-sm font-medium">{c.title}</div>
                      <div className="text-xs text-muted-foreground">{c.sub}</div>
                      <div className="mt-1 text-[11px] text-muted-foreground">{c.meta}</div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
