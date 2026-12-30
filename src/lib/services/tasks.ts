import type { Prisma, TaskPriority, TaskStatus } from "@prisma/client";
import { db } from "../db";
import type { Actor } from "../auth/actor";
import { ORG_ADMIN_ROLES, RECRUITER_ROLES, requireOrg } from "../auth/guards";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify } from "../notify";
import { endOfDay } from "../dates";
import { CLOSING_SOON_DAYS, closingSoonWhere } from "../job-status";
import { delayedCandidates, scorecardsDueWhere } from "./recruitment-pace";
import { formatDateTime } from "../utils";
import { taskSchema, TASK_STATUSES, type TaskInput } from "../validation/task";

/**
 * Recruitment Action Center: tasks the team assigns to each other, with a priority and a deadline.
 * Recruiters, HR managers and administrators create and assign them; whoever a task is assigned to
 * (interviewers too) moves it through Open → In progress → Completed.
 */

export const PRIORITY_ORDER: TaskPriority[] = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

/** Overdue: not completed and past its deadline. Due today: not completed, deadline later today. */
export function taskWhen(t: { status: TaskStatus; dueAt: Date }, now = new Date()): "overdue" | "today" | "later" | "done" {
  if (t.status === "COMPLETED") return "done";
  if (t.dueAt < now) return "overdue";
  return t.dueAt <= endOfDay(now) ? "today" : "later";
}

/** Overdue, Due today, In progress and Completed. */
export async function taskCounts(orgId: string, now = new Date(), opts: { assigneeId?: string } = {}) {
  const base: Prisma.RecruitmentTaskWhereInput = { orgId, ...(opts.assigneeId ? { assigneeId: opts.assigneeId } : {}) };
  const open: Prisma.RecruitmentTaskWhereInput = { ...base, status: { in: ["OPEN", "IN_PROGRESS"] } };
  const [overdue, today, inProgress, completed] = await Promise.all([
    db.recruitmentTask.count({ where: { ...open, dueAt: { lt: now } } }),
    db.recruitmentTask.count({ where: { ...open, dueAt: { gte: now, lte: endOfDay(now) } } }),
    db.recruitmentTask.count({ where: { ...base, status: "IN_PROGRESS" } }),
    db.recruitmentTask.count({ where: { ...base, status: "COMPLETED" } }),
  ]);
  return { overdue, today, inProgress, completed };
}

export type TaskFilter = { status?: string; priority?: string; assignee?: string; when?: string; q?: string };

export async function listTasks(actor: Actor | null, f: TaskFilter = {}, now = new Date()) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const open: TaskStatus[] = ["OPEN", "IN_PROGRESS"];
  const where: Prisma.RecruitmentTaskWhereInput = {
    orgId,
    ...(f.status && (TASK_STATUSES as readonly string[]).includes(f.status) ? { status: f.status as TaskStatus } : f.when ? {} : { status: { in: open } }),
    ...(f.priority && PRIORITY_ORDER.includes(f.priority as TaskPriority) ? { priority: f.priority as TaskPriority } : {}),
    ...(f.assignee === "me" ? { assigneeId: actor!.id } : f.assignee === "none" ? { assigneeId: null } : f.assignee ? { assigneeId: f.assignee } : {}),
    ...(f.when === "overdue" ? { status: { in: open }, dueAt: { lt: now } } : f.when === "today" ? { status: { in: open }, dueAt: { gte: now, lte: endOfDay(now) } } : {}),
    ...(f.q?.trim() ? { title: { contains: f.q.trim(), mode: "insensitive" } } : {}),
  };
  const tasks = await db.recruitmentTask.findMany({
    where, take: 300, orderBy: [{ dueAt: "asc" }],
    include: {
      assignee: { select: { id: true, name: true } }, createdBy: { select: { name: true } },
      application: { select: { id: true, job: { select: { title: true } }, student: { select: { user: { select: { name: true } } } } } },
    },
  });
  // Overdue first, then by priority, then the nearest deadline.
  const rank = (t: (typeof tasks)[number]) => (t.status === "COMPLETED" ? 2 : t.dueAt < now ? 0 : 1);
  return tasks.sort((a, b) => rank(a) - rank(b) || PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority) || +a.dueAt - +b.dueAt);
}

export type AutomaticTask = { key: "screening" | "feedback" | "offers" | "status" | "jobs"; title: string; detail: string; priority: TaskPriority; href: string; button: string };

/**
 * What the recruitment records themselves say is waiting, as tasks. They are worked out each time and never saved: one
 * goes away when its work is done, and nobody is notified. Each opens the list it counts. For those who can do them.
 */
export async function automaticTasks(actor: Actor | null, now = new Date()): Promise<AutomaticTask[]> {
  const { orgId } = requireOrg(actor, "COMPANY");
  if (!RECRUITER_ROLES.includes(actor!.memberRole!)) return [];
  const [waiting, feedback, drafts, delayed, closing] = await Promise.all([
    // Moved into a stage the company added after the first one: someone has looked at it.
    db.application.count({ where: { job: { orgId }, stage: "NEW", OR: [{ customStage: null }, { customStage: { isSet: false } }] } }),
    db.interview.count({ where: scorecardsDueWhere(orgId, now) }),
    db.offer.count({ where: { application: { job: { orgId } }, status: "DRAFT" } }),
    delayedCandidates(orgId, now),
    db.job.count({ where: { orgId, ...closingSoonWhere(now) } }),
  ]);
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  const late = delayed.filter((d) => d.stage === "NEW" && !d.customStage).length;
  const tasks: (AutomaticTask & { count: number })[] = [
    { count: waiting, key: "screening", title: `Review ${n(waiting, "new application")}`, detail: late ? `${late} past your screening SLA` : "Waiting for a first look", priority: late ? "HIGH" : "MEDIUM", href: "/company/candidates?stage=NEW", button: "Review" },
    { count: delayed.length, key: "status", title: `Update the status of ${n(delayed.length, "candidate")}`, detail: "In their stage longer than your recruitment SLA", priority: "HIGH", href: "/company/candidates?delayed=1", button: "Update" },
    { count: feedback, key: "feedback", title: `Collect feedback for ${n(feedback, "interview")}`, detail: "Interview time has passed, no feedback yet", priority: "HIGH", href: "/company/interviews?when=feedback", button: "Collect" },
    { count: drafts, key: "offers", title: `Approve ${n(drafts, "pending offer")}`, detail: "Drafts ready for a final check and release", priority: "HIGH", href: "/company/offers?status=DRAFT", button: "Approve" },
    { count: closing, key: "jobs", title: `Renew ${n(closing, "expiring job")}`, detail: `Deadline within ${CLOSING_SOON_DAYS} days: extend it or let it close`, priority: "MEDIUM", href: "/company/jobs?status=CLOSING_SOON", button: "Renew" },
  ];
  return tasks.filter((t) => t.count > 0).sort((a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)).map(({ count: _count, ...t }) => t);
}

/** Each team member's open tasks: how many, how many overdue, due today, and completed. */
export async function recruiterWorkload(actor: Actor | null, now = new Date()) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const [members, tasks, candidates] = await Promise.all([
    db.orgMember.findMany({ where: { orgId, user: { status: "ACTIVE" } }, select: { userId: true, role: true, user: { select: { name: true } } }, orderBy: { createdAt: "asc" } }),
    db.recruitmentTask.findMany({ where: { orgId, assigneeId: { not: null } }, select: { assigneeId: true, status: true, dueAt: true } }),
    db.application.findMany({ where: { job: { orgId }, assignedToId: { not: null }, stage: { in: ["NEW", "SCREENING", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "ON_HOLD"] } }, select: { assignedToId: true } }),
  ]);
  return members.map((m) => {
    const mine = tasks.filter((t) => t.assigneeId === m.userId);
    const when = mine.map((t) => taskWhen(t, now));
    return {
      id: m.userId, name: m.user.name, role: m.role,
      pending: when.filter((w) => w !== "done").length,
      overdue: when.filter((w) => w === "overdue").length,
      today: when.filter((w) => w === "today").length,
      completed: when.filter((w) => w === "done").length,
      candidates: candidates.filter((c) => c.assignedToId === m.userId).length,
    };
  }).sort((a, b) => b.overdue - a.overdue || b.pending - a.pending || a.name.localeCompare(b.name));
}

export async function createTask(actor: Actor | null, input: TaskInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = taskSchema.parse(input);
  const member = await db.orgMember.findFirst({ where: { orgId, userId: v.assigneeId, user: { status: "ACTIVE" } }, select: { userId: true } });
  if (!member) throw new AppError("Assign the task to an active member of your team");
  const app = v.applicationId ? await db.application.findFirst({ where: { id: v.applicationId, job: { orgId } }, select: { id: true } }) : null;
  if (v.applicationId && !app) throw new AppError("That candidate isn't in your pipeline");
  const task = await db.recruitmentTask.create({
    data: { orgId, title: v.title, description: v.description || null, priority: v.priority, dueAt: v.dueAt, assigneeId: v.assigneeId, createdById: actor!.id, applicationId: app?.id ?? null },
  });
  await activity({ orgId, actorId: actor!.id, entityType: "RecruitmentTask", entityId: task.id, action: "task.created", summary: `Assigned task "${v.title}"` });
  if (v.assigneeId !== actor!.id) {
    await notify({ userIds: [v.assigneeId], type: "task.assigned", title: `New task: ${v.title}`, body: `${actor!.name} assigned you a ${v.priority.toLowerCase()} priority task, due ${formatDateTime(v.dueAt)}.`, link: "/company/tasks?assignee=me" });
  }
  return task;
}

/** The assignee, or anyone who may assign tasks, moves a task on (or reopens it). */
export async function setTaskStatus(actor: Actor | null, id: string, status: TaskStatus) {
  const { orgId, memberRole } = requireOrg(actor, "COMPANY");
  if (!TASK_STATUSES.includes(status)) throw new AppError("Choose a status");
  const task = await db.recruitmentTask.findFirst({ where: { id, orgId } });
  if (!task) throw new NotFoundError("Task");
  if (task.assigneeId !== actor!.id && !RECRUITER_ROLES.includes(memberRole)) throw new ForbiddenError("Only the person it's assigned to can update this task");
  await db.recruitmentTask.update({ where: { id }, data: { status, completedAt: status === "COMPLETED" ? new Date() : null } });
  await activity({ orgId, actorId: actor!.id, entityType: "RecruitmentTask", entityId: id, action: "task.status", summary: `Marked task "${task.title}" ${status.replace("_", " ").toLowerCase()}` });
}

export async function reassignTask(actor: Actor | null, id: string, assigneeId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const [task, member] = await Promise.all([
    db.recruitmentTask.findFirst({ where: { id, orgId } }),
    db.orgMember.findFirst({ where: { orgId, userId: assigneeId, user: { status: "ACTIVE" } } }),
  ]);
  if (!task) throw new NotFoundError("Task");
  if (!member) throw new AppError("Assign the task to an active member of your team");
  await db.recruitmentTask.update({ where: { id }, data: { assigneeId } });
  if (assigneeId !== actor!.id) await notify({ userIds: [assigneeId], type: "task.assigned", title: `Task assigned to you: ${task.title}`, body: `${actor!.name} assigned you this task.`, link: "/company/tasks?assignee=me" });
}

export async function deleteTask(actor: Actor | null, id: string) {
  const { orgId, memberRole } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const task = await db.recruitmentTask.findFirst({ where: { id, orgId } });
  if (!task) throw new NotFoundError("Task");
  if (task.createdById !== actor!.id && !ORG_ADMIN_ROLES.includes(memberRole)) throw new ForbiddenError("Only the person who created the task or an administrator can delete it");
  await db.recruitmentTask.delete({ where: { id } });
}
