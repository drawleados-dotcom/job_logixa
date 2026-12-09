import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireActor, requireOrg, requireStudent, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { saveUpload, storage } from "../storage";
import { INBOX_LIMITS, STAGE_LABEL, STUDENT_STAGE_LABEL, toStudentStage } from "../constants";

/**
 * Inbox: one conversation per application, between the student and the company's recruiters.
 * The conversation shows the application's stage changes as status updates (from
 * ApplicationStageHistory) and the messages both sides send, with documents attached.
 */

const MAX_ATTACHMENTS = INBOX_LIMITS.attachments;
const MAX_MESSAGE_LENGTH = INBOX_LIMITS.length;

type Side =
  | { side: "student"; actor: Actor; where: Prisma.ApplicationWhereInput }
  | { side: "company"; actor: Actor; orgId: string; where: Prisma.ApplicationWhereInput };

/** A student sees their own applications; a recruiter sees their company's. */
function inboxSide(actor: Actor | null): Side {
  const a = requireActor(actor);
  if (a.role === "STUDENT") {
    const { studentId } = requireStudent(a);
    return { side: "student", actor: a, where: { studentId } };
  }
  const { orgId } = requireOrg(a, "COMPANY", { roles: RECRUITER_ROLES });
  return { side: "company", actor: a, orgId, where: { job: { orgId } } };
}

const upcomingInterviews = () => ({ where: { status: "SCHEDULED" as const, scheduledAt: { gte: new Date() } }, select: { id: true } });

/** The stage as each side calls it: students see the student-friendly stages. */
function stageLabel(side: Side["side"], stage: Parameters<typeof toStudentStage>[0], upcoming: boolean) {
  return side === "student" ? STUDENT_STAGE_LABEL[toStudentStage(stage, upcoming)] : STAGE_LABEL[stage];
}

export type InboxThread = Awaited<ReturnType<typeof listInbox>>[number];

/**
 * Conversations, most recent first. Students: every application (each starts with "Applied").
 * Recruiters: the applications someone has written about; others open from the candidate page.
 */
export async function listInbox(actor: Actor | null) {
  const s = inboxSide(actor);
  const apps = await db.application.findMany({
    where: s.side === "student" ? s.where : { AND: [s.where, { lastMessage: { not: null } }] },
    orderBy: [{ lastMessageAt: "desc" }, { stageChangedAt: "desc" }],
    take: 100,
    select: {
      id: true, stage: true, stageChangedAt: true, lastMessageAt: true, lastMessage: true, lastMessageFromCompany: true, studentUnread: true, companyUnread: true,
      job: { select: { title: true, org: { select: { name: true, logoKey: true } } } },
      student: { select: { user: { select: { name: true, avatarKey: true } } } },
      interviews: upcomingInterviews(),
    },
  });
  return apps.map((a) => {
    const status = stageLabel(s.side, a.stage, a.interviews.length > 0);
    const mine = a.lastMessageFromCompany === (s.side === "company");
    return {
      id: a.id,
      // Students: the job, then the company. Recruiters: the candidate, then the job.
      title: s.side === "student" ? a.job.title : a.student.user.name,
      subtitle: s.side === "student" ? a.job.org.name : a.job.title,
      avatarName: s.side === "student" ? a.job.org.name : a.student.user.name,
      avatarKey: s.side === "student" ? a.job.org.logoKey : a.student.user.avatarKey,
      status,
      preview: a.lastMessage ? `${mine ? "You: " : ""}${a.lastMessage}` : `Status: ${status}`,
      at: a.lastMessageAt ?? a.stageChangedAt,
      unread: Boolean(s.side === "student" ? a.studentUnread : a.companyUnread),
    };
  });
}

export type ThreadItem =
  | { kind: "status"; id: string; at: Date; label: string; note: string | null }
  | { kind: "message"; id: string; at: Date; mine: boolean; author: string; body: string; attachments: { name: string; key: string; mimeType: string; size: number }[] };

/** One conversation, oldest first. Opening it marks it read for the reader's side. */
export async function getThread(actor: Actor | null, applicationId: string) {
  const s = inboxSide(actor);
  const app = await db.application.findFirst({
    where: { AND: [{ id: applicationId }, s.where] },
    include: {
      job: { select: { id: true, title: true, org: { select: { name: true, logoKey: true } } } },
      student: { select: { userId: true, user: { select: { name: true, avatarKey: true } } } },
      history: { orderBy: { createdAt: "asc" } },
      messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } },
      interviews: upcomingInterviews(),
    },
  });
  if (!app) throw new NotFoundError("Conversation");
  const unreadField = s.side === "student" ? "studentUnread" : "companyUnread";
  const wasUnread = Boolean(app[unreadField]);
  if (wasUnread) await db.application.update({ where: { id: app.id }, data: { [unreadField]: false } });

  const statuses: ThreadItem[] = [];
  for (const h of app.history) {
    // Students see the stage name only (history notes are internal), and one entry when two
    // stages read the same to them (e.g. Screening and Shortlisted are both "Under Review").
    const label = stageLabel(s.side, h.toStage, true);
    if (s.side === "student" && statuses.at(-1)?.kind === "status" && (statuses.at(-1) as { label: string }).label === label) continue;
    statuses.push({ kind: "status", id: h.id, at: h.createdAt, label, note: s.side === "company" ? h.note : null });
  }
  const orgName = app.job.org.name;
  const messages: ThreadItem[] = app.messages.map((m) => ({
    kind: "message", id: m.id, at: m.createdAt, mine: m.fromCompany === (s.side === "company"), body: m.body, attachments: m.attachments,
    author: m.fromCompany
      ? (s.side === "student" ? `${m.author?.name ?? "Recruiter"} · ${orgName}` : m.authorId === s.actor.id ? "You" : m.author?.name ?? "Recruiter")
      : (s.side === "student" ? "You" : app.student.user.name),
  }));
  const items = [...statuses, ...messages].sort((a, b) => a.at.getTime() - b.at.getTime());

  return {
    side: s.side,
    wasUnread,
    thread: {
      id: app.id,
      jobId: app.job.id,
      title: s.side === "student" ? app.job.title : app.student.user.name,
      subtitle: s.side === "student" ? orgName : app.job.title,
      avatarName: s.side === "student" ? orgName : app.student.user.name,
      avatarKey: s.side === "student" ? app.job.org.logoKey : app.student.user.avatarKey,
      // StatusBadge key: student-friendly stage for students, the ATS stage for recruiters.
      statusKey: s.side === "student" ? toStudentStage(app.stage, app.interviews.length > 0) : app.stage,
      items,
    },
  };
}

/** A message from the student or a recruiter, with up to MAX_ATTACHMENTS documents. */
export async function sendMessage(actor: Actor | null, applicationId: string, body: string, files: File[] = []) {
  const s = inboxSide(actor);
  const app = await db.application.findFirst({
    where: { AND: [{ id: applicationId }, s.where] },
    include: { job: { select: { title: true, orgId: true, org: { select: { name: true } } } }, student: { select: { userId: true, user: { select: { name: true } } } } },
  });
  if (!app) throw new NotFoundError("Conversation");
  const text = body.trim();
  const uploads = files.filter((f) => f && typeof f !== "string" && f.size > 0);
  if (!text && uploads.length === 0) throw new AppError("Write a message or attach a document");
  if (text.length > MAX_MESSAGE_LENGTH) throw new AppError(`A message can be up to ${MAX_MESSAGE_LENGTH} characters`);
  if (uploads.length > MAX_ATTACHMENTS) throw new AppError(`Attach up to ${MAX_ATTACHMENTS} documents to a message`);
  if (uploads.reduce((n, f) => n + f.size, 0) > INBOX_LIMITS.totalBytes) throw new AppError("Documents can be up to 10 MB in total per message");

  // Store the documents only once the sender may write here; if one fails, remove the others.
  const saved: Awaited<ReturnType<typeof saveUpload>>[] = [];
  try {
    for (const f of uploads) saved.push(await saveUpload(f, "document", `messages/${app.id}`));
  } catch (e) {
    await Promise.all(saved.map((f) => storage().remove(f.key).catch(() => undefined)));
    throw e;
  }

  const fromCompany = s.side === "company";
  const preview = (text || (saved.length === 1 ? `Document: ${saved[0]!.name}` : `${saved.length} documents`)).replace(/\s+/g, " ").slice(0, 140);
  const studentName = app.student.user.name;
  const message = await db.$transaction(async (tx) => {
    const m = await tx.applicationMessage.create({
      data: {
        applicationId: app.id, authorId: s.actor.id, fromCompany, body: text,
        attachments: saved.map((f) => ({ name: f.name.slice(0, 120), key: f.key, mimeType: f.contentType, size: f.size })),
      },
    });
    await tx.application.update({
      where: { id: app.id },
      data: { lastMessageAt: m.createdAt, lastMessage: preview, lastMessageFromCompany: fromCompany, ...(fromCompany ? { studentUnread: true } : { companyUnread: true }) },
    });
    await activity({
      orgId: app.job.orgId, actorId: s.actor.id, subjectUserId: app.student.userId, entityType: "Application", entityId: app.id,
      action: fromCompany ? "message.sent" : "message.received",
      summary: fromCompany ? `${s.actor.name} messaged ${studentName}` : `${studentName} sent a message`,
    }, tx);
    return m;
  });

  if (fromCompany) {
    await notify({ userIds: [app.student.userId], type: "application.message", title: `New message from ${app.job.org.name}`, body: `${app.job.title}: ${preview}`, link: `/student/inbox/${app.id}` });
  } else {
    // The recruiter the candidate is assigned to, or else every recruiter.
    const to = app.assignedToId ? [app.assignedToId] : await orgMemberIds(app.job.orgId, RECRUITER_ROLES);
    await notify({ userIds: to, type: "application.message", title: `New message from ${studentName}`, body: `${app.job.title}: ${preview}`, link: `/company/inbox/${app.id}`, email: false });
  }
  return message;
}

/** Conversations with something new for the reader (sidebar badge); 0 for anyone without an inbox. */
export async function inboxUnreadCount(actor: Actor | null) {
  let s: Side;
  try { s = inboxSide(actor); } catch (e) { if (e instanceof ForbiddenError) return 0; throw e; }
  return db.application.count({
    // Recruiters' list holds only written-about conversations, so count only those.
    where: s.side === "student" ? { AND: [s.where, { studentUnread: true }] } : { AND: [s.where, { companyUnread: true }, { lastMessage: { not: null } }] },
  });
}
