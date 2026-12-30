import Link from "next/link";
import { AlarmClock, CalendarCheck, CheckCircle2, ClipboardList, Loader, Trash2 } from "lucide-react";
import type { TaskPriority } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { ORG_ADMIN_ROLES, RECRUITER_ROLES } from "@/lib/permissions";
import { ACTIVE_STAGES } from "@/lib/constants";
import { automaticTasks, listTasks, recruiterWorkload, taskCounts, taskWhen } from "@/lib/services/tasks";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/validation/task";
import { EmptyState, FilterBar, FilterInput, FilterSelect, PageHeader, PillLink } from "@/components/app/page";
import { ActionButton } from "@/components/app/action-button";
import { StatTile } from "@/components/app/employer-dashboard";
import { Avatar, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteTaskAction } from "@/server/actions/company";
import { formatDateTime, humanize } from "@/lib/utils";
import { AssignTask, TaskAssignee, TaskStatusSelect } from "./task-controls";
import { listParams } from "@/lib/list-params";

export const metadata = { title: "Action Center" };

const PRIORITY: Record<TaskPriority, BadgeProps["variant"]> = { CRITICAL: "destructive", HIGH: "warning", MEDIUM: "default", LOW: "secondary" };

/** Recruitment Action Center: the team's tasks, their deadlines, and who has how much to do. */
export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams, { status: TASK_STATUSES, priority: TASK_PRIORITIES, when: ["overdue", "today"] });
  const actor = await requirePortal("COMPANY");
  const orgId = actor.org!.id;
  const now = new Date();
  const canAssign = RECRUITER_ROLES.includes(actor.memberRole!);
  const [counts, tasks, workload, automatic, candidates] = await Promise.all([
    taskCounts(orgId, now),
    listTasks(actor, sp, now),
    recruiterWorkload(actor, now),
    automaticTasks(actor, now),
    canAssign ? db.application.findMany({ where: { job: { orgId }, stage: { in: ACTIVE_STAGES } }, orderBy: { stageChangedAt: "desc" }, take: 200, select: { id: true, job: { select: { title: true } }, student: { select: { user: { select: { name: true } } } } } }) : [],
  ]);
  type Task = (typeof tasks)[number];
  const team = workload.map((m) => ({ value: m.id, label: m.name })).sort((a, b) => a.label.localeCompare(b.label));
  const filtered = ["status", "priority", "assignee", "when", "q"].some((k) => sp[k]);
  const due = (t: Task) => {
    const when = taskWhen(t, now);
    return <span className={when === "overdue" ? "text-destructive" : when === "today" ? "text-warning" : undefined}>{formatDateTime(t.dueAt)}{when === "overdue" ? " · Overdue" : when === "today" ? " · Due today" : ""}</span>;
  };
  const about = (t: Task) => t.application && <Link href={`/company/candidates/${t.application.id}`} className="text-xs text-primary hover:underline">{t.application.student.user.name} · {t.application.job.title}</Link>;
  const remove = (t: Task) => ((t.createdById === actor.id && canAssign) || ORG_ADMIN_ROLES.includes(actor.memberRole!)) && (
    <ActionButton size="sm" variant="ghost" className="text-destructive" aria-label={`Delete ${t.title}`} confirm={{ title: "Delete this task?", confirmLabel: "Delete", destructive: true }} action={deleteTaskAction.bind(null, t.id)}><Trash2 /></ActionButton>
  );
  const mayMove = (t: Task) => canAssign || t.assigneeId === actor.id;
  return (
    <>
      <PageHeader title="Action Center" description="Recruitment tasks, their deadlines and your team's workload."
        actions={canAssign ? <AssignTask team={team} candidates={candidates.map((c) => ({ value: c.id, label: `${c.student.user.name} · ${c.job.title}` }))} /> : undefined} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Overdue" value={counts.overdue} icon={AlarmClock} href="/company/tasks?when=overdue" active={sp.when === "overdue"} />
        <StatTile label="Due Today" value={counts.today} icon={CalendarCheck} href="/company/tasks?when=today" active={sp.when === "today"} />
        <StatTile label="In Progress" value={counts.inProgress} icon={Loader} href="/company/tasks?status=IN_PROGRESS" active={sp.status === "IN_PROGRESS"} />
        <StatTile label="Completed" value={counts.completed} icon={CheckCircle2} href="/company/tasks?status=COMPLETED" active={sp.status === "COMPLETED"} />
      </div>
      <FilterBar action="/company/tasks">
        <FilterInput label="Search" name="q" defaultValue={sp.q} placeholder="Task title" />
        <FilterSelect label="Status" name="status" defaultValue={sp.status} allLabel="Not completed" options={TASK_STATUSES.map((v) => ({ value: v, label: humanize(v) }))} />
        <FilterSelect label="Priority" name="priority" defaultValue={sp.priority} options={TASK_PRIORITIES.map((v) => ({ value: v, label: humanize(v) }))} />
        <FilterSelect label="Assigned to" name="assignee" defaultValue={sp.assignee} allLabel="Everyone" options={[{ value: "me", label: "Me" }, { value: "none", label: "Unassigned" }, ...team.filter((t) => t.value !== actor.id)]} />
      </FilterBar>
      {!filtered && automatic.length > 0 && (
        <Card className="mb-5">
          <CardHeader><CardTitle>Automatic tasks</CardTitle><p className="text-xs text-muted-foreground">From your recruitment records. Each one goes away when its work is done, and isn&apos;t counted above.</p></CardHeader>
          <CardContent>
            <ul className="divide-y">{automatic.map((t) => (
              <li key={t.key} className="flex items-center justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-medium">{t.title}</span><Badge variant={PRIORITY[t.priority]}>{humanize(t.priority)}</Badge></div><p className="mt-0.5 text-xs text-muted-foreground">{t.detail}</p></div>
                <PillLink href={t.href} aria-label={t.title}>{t.button}</PillLink>
              </li>
            ))}</ul>
          </CardContent>
        </Card>
      )}
      {tasks.length === 0 ? (
        <EmptyState icon={ClipboardList} title={filtered ? "No tasks match" : automatic.length ? "No tasks assigned" : "No open tasks"} description={filtered ? "Change or reset the filters to see other tasks." : canAssign ? "Assign a task to someone on your team to track it here." : "Tasks assigned by your recruiters show here."} />
      ) : (
        <Card>
          <ul className="divide-y lg:hidden">{tasks.map((t) => (
            <li key={t.id} className="space-y-2 p-4 text-sm">
              <div className="flex items-start justify-between gap-3"><span className="min-w-0 break-words font-medium">{t.title}</span><Badge variant={PRIORITY[t.priority]}>{humanize(t.priority)}</Badge></div>
              {t.description && <p className="whitespace-pre-line text-muted-foreground">{t.description}</p>}
              {about(t)}
              <p className="text-xs text-muted-foreground">{t.assignee?.name ?? "Unassigned"} · {due(t)}</p>
              <div className="flex items-center gap-2"><TaskStatusSelect id={t.id} status={t.status} disabled={!mayMove(t)} />{remove(t)}</div>
            </li>
          ))}</ul>
          <Table className="max-lg:hidden">
            <THead><TR><TH>Task</TH><TH>Priority</TH><TH>Assigned to</TH><TH>Deadline</TH><TH>Status</TH><TH><span className="sr-only">Delete</span></TH></TR></THead>
            <TBody>{tasks.map((t) => (
              <TR key={t.id}>
                <TD className="max-w-sm">
                  <div className="break-words font-medium">{t.title}</div>
                  {t.description && <p className="line-clamp-2 whitespace-pre-line text-xs text-muted-foreground" title={t.description}>{t.description}</p>}
                  {about(t)}
                </TD>
                <TD><Badge variant={PRIORITY[t.priority]}>{humanize(t.priority)}</Badge></TD>
                <TD>{canAssign ? <TaskAssignee id={t.id} value={t.assigneeId} team={team} /> : t.assignee?.name ?? "Unassigned"}</TD>
                <TD className="whitespace-nowrap">{due(t)}</TD>
                <TD><TaskStatusSelect id={t.id} status={t.status} disabled={!mayMove(t)} /></TD>
                <TD>{remove(t)}</TD>
              </TR>
            ))}</TBody>
          </Table>
        </Card>
      )}
      <Card className="mt-6">
        <CardHeader><CardTitle>Recruiter workload</CardTitle></CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{workload.map((m) => (
            <li key={m.id}>
              <Link href={`/company/tasks?assignee=${m.id === actor.id ? "me" : m.id}`} className="flex h-full items-center gap-3 rounded-2xl border p-4 hover:bg-muted/60">
                <Avatar name={m.name} />
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{m.name}</div><div className="text-xs text-muted-foreground">{humanize(m.role)} · {m.candidates} {m.candidates === 1 ? "candidate" : "candidates"}</div></div>
                <div className="shrink-0 text-right text-xs"><div><b className="text-sm tabular-nums">{m.pending}</b> pending</div><div className={m.overdue ? "text-destructive" : "text-muted-foreground"}>{m.overdue} overdue</div></div>
              </Link>
            </li>
          ))}</ul>
        </CardContent>
      </Card>
    </>
  );
}
