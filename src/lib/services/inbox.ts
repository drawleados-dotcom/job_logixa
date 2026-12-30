import type { Prisma } from "@prisma/client";
import { db, type Tx } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireActor, requireOrg, requireStudent, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { saveUpload, storage } from "../storage";
import { INBOX_LIMITS, RESCHEDULE_REQUEST_CUTOFF_HOURS, ROUND_LABEL, STUDENT_STAGE_LABEL, STUDENT_STEP_LABEL, toStudentStage } from "../constants";
import { formatInTz } from "../utils";
import { stageName } from "../pipeline";
import { getStageSettings } from "./pipeline";
import { deadlinePassed } from "../job-status";

/**
 * Inbox: one conversation per application, between the student and the company's recruiters.
 * The conversation shows the application's stage changes as status updates (from
 * ApplicationStageHistory), the offer once it is sent (from OfferEvent: the terms and letter, questions
 * and answers, the candidate's decision), each interview the company schedules (from Interview and
 * InterviewEvent: the time, how to join, later moves and cancellations) and the messages both sides
 * send, with documents attached.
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

/** The stage as each side calls it: students see the student-friendly stages, recruiters their company's names. */
function stageLabel(side: Side["side"], stage: Parameters<typeof toStudentStage>[0], upcoming: boolean, names: Awaited<ReturnType<typeof getStageSettings>>, customLabel?: string | null) {
  return side === "student" ? STUDENT_STAGE_LABEL[toStudentStage(stage, upcoming)] : customLabel ?? names.labels[stage];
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
      id: true, stage: true, customStage: true, stageChangedAt: true, lastMessageAt: true, lastMessage: true, lastMessageFromCompany: true, studentUnread: true, companyUnread: true,
      job: { select: { title: true, org: { select: { name: true, logoKey: true } } } },
      student: { select: { user: { select: { name: true, avatarKey: true } } } },
      interviews: upcomingInterviews(),
    },
  });
  const names = await getStageSettings(s.side === "company" ? s.orgId : null);
  return apps.map((a) => {
    const status = stageLabel(s.side, a.stage, a.interviews.length > 0, names, s.side === "company" ? stageName(names, a) : null);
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

/** Offer terms as OfferEvent.snapshot stores them (dates as ISO strings). */
export type OfferTerms = { title: string; salary: number; currency: string; bonus: number | null; joiningDate: string; location: string | null; notes: string | null; expiresAt: string | null };

export type ThreadItem =
  // A stage change ("Status: …"), or an offer update such as "Offer accepted" (event: true).
  | { kind: "status"; id: string; at: Date; label: string; note: string | null; event?: boolean }
  | { kind: "message"; id: string; at: Date; mine: boolean; author: string; body: string; tag?: string; attachments: { name: string; key: string; mimeType: string; size: number }[]; link?: { url: string; label: string } | null }
  // A sent offer. Only the latest one carries the letter and, while it awaits an answer, respond = true.
  | { kind: "offer"; id: string; at: Date; mine: boolean; author: string; offerId: string; version: number; terms: OfferTerms; perMonth: boolean; letterKey: string | null; respond: boolean; expired: boolean }
  // A scheduled interview as it stands now (its latest time, link and status). The student can
  // confirm it or ask to move it while it is upcoming.
  | {
    kind: "interview"; id: string; at: Date; mine: boolean; author: string; interviewId: string; round: string; when: string; durationMinutes: number;
    mode: string; meetingLink: string | null; venue: string | null; instructions: string | null; status: string; rescheduled: boolean;
    confirmed: boolean; requestedTimes: string[]; canConfirm: boolean; canRequestReschedule: boolean;
  };

/**
 * Records something said in the conversation outside a message (an offer sent, accepted or asked
 * about): it moves the conversation to the top of both inboxes and is unread for the other side.
 */
export async function noteInInbox(tx: Tx, applicationId: string, preview: string, fromCompany: boolean) {
  await tx.application.update({
    where: { id: applicationId },
    data: { lastMessageAt: new Date(), lastMessage: preview.replace(/\s+/g, " ").trim().slice(0, 140), lastMessageFromCompany: fromCompany, ...(fromCompany ? { studentUnread: true } : { companyUnread: true }) },
  });
}

/** One conversation, oldest first. Opening it marks it read for the reader's side. */
export async function getThread(actor: Actor | null, applicationId: string) {
  const s = inboxSide(actor);
  const app = await db.application.findFirst({
    where: { AND: [{ id: applicationId }, s.where] },
    include: {
      job: { select: { id: true, title: true, employmentType: true, orgId: true, org: { select: { name: true, logoKey: true } } } },
      student: { select: { userId: true, user: { select: { name: true, avatarKey: true } } } },
      history: { orderBy: { createdAt: "asc" } },
      messages: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } },
      offer: { include: { events: { orderBy: { createdAt: "asc" } } } },
      interviews: upcomingInterviews(),
    },
  });
  if (!app) throw new NotFoundError("Conversation");
  const interviews = await db.interview.findMany({ where: { applicationId: app.id }, include: { events: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "asc" } });
  const unreadField = s.side === "student" ? "studentUnread" : "companyUnread";
  const wasUnread = Boolean(app[unreadField]);
  if (wasUnread) await db.application.update({ where: { id: app.id }, data: { [unreadField]: false } });

  const names = await getStageSettings(app.job.orgId);
  const statuses: ThreadItem[] = [];
  for (const h of app.history) {
    // Students see the stage name only (history notes are internal), and one entry when two
    // stages read the same to them (e.g. Screening and Shortlisted are both "Under review").
    // Interview rounds read "Interview scheduled" to students; an assessment stays "Assessment".
    const label = s.side === "student" ? STUDENT_STEP_LABEL[toStudentStage(h.toStage, h.toStage !== "ASSESSMENT")] : stageLabel(s.side, h.toStage, true, names, h.toCustomLabel);
    if (s.side === "student" && statuses.at(-1)?.kind === "status" && (statuses.at(-1) as { label: string }).label === label) continue;
    statuses.push({ kind: "status", id: h.id, at: h.createdAt, label, note: s.side === "company" ? h.note : null });
  }
  const orgName = app.job.org.name;
  const offerEvents = app.offer?.events ?? [];
  const offerActorIds = [...new Set([...offerEvents.map((e) => e.actorId), ...interviews.map((iv) => iv.createdById)].filter((id): id is string => !!id))];
  const offerActors = new Map((offerActorIds.length ? await db.user.findMany({ where: { id: { in: offerActorIds } }, select: { id: true, name: true } }) : []).map((u) => [u.id, u.name]));
  /** Who wrote something, as the reader sees it. */
  const authorOf = (fromCompany: boolean, authorId: string | null, name: string | null | undefined) => fromCompany
    ? (s.side === "student" ? `${name ?? "Recruiter"} · ${orgName}` : authorId === s.actor.id ? "You" : name ?? "Recruiter")
    : (s.side === "student" ? "You" : app.student.user.name);
  const mine = (fromCompany: boolean) => fromCompany === (s.side === "company");

  const messages: ThreadItem[] = app.messages.map((m) => ({
    kind: "message", id: m.id, at: m.createdAt, mine: mine(m.fromCompany), body: m.body, attachments: m.attachments, author: authorOf(m.fromCompany, m.authorId, m.author?.name),
    link: m.linkUrl ? { url: m.linkUrl, label: m.linkLabel || "Open link" } : null,
  }));

  // The offer, from the moment it is sent; drafts and revisions stay with the recruiters.
  const offerItems: ThreadItem[] = [];
  const offer = app.offer;
  if (offer) {
    const sent = new Set<number>();
    const latestSent = offerEvents.findLast((e) => e.type === "SENT");
    const expired = deadlinePassed(offer.expiresAt);
    for (const e of offerEvents) {
      const by = e.actorId ? offerActors.get(e.actorId) : null;
      const pill = (label: string, note: string | null = null) => offerItems.push({ kind: "status", id: e.id, at: e.createdAt, label, note, event: true });
      switch (e.type) {
        case "SENT": {
          sent.add(e.version);
          const snap = (e.snapshot ?? {}) as Partial<OfferTerms>;
          const latest = e.id === latestSent?.id && e.version === offer.version;
          offerItems.push({
            kind: "offer", id: e.id, at: e.createdAt, mine: mine(true), author: authorOf(true, e.actorId, by), offerId: offer.id, version: e.version,
            terms: {
              title: snap.title ?? offer.title, salary: snap.salary ?? offer.salary, currency: snap.currency ?? offer.currency, bonus: snap.bonus ?? null,
              joiningDate: snap.joiningDate ?? offer.joiningDate.toISOString(), location: snap.location ?? null, notes: snap.notes ?? null, expiresAt: snap.expiresAt ?? null,
            },
            perMonth: app.job.employmentType === "INTERNSHIP",
            letterKey: latest ? offer.letterKey : null,
            respond: latest && offer.status === "SENT" && !expired,
            expired: latest && offer.status === "SENT" && expired,
          });
          break;
        }
        case "CLARIFICATION_REQUESTED":
        case "CLARIFICATION_RESPONDED": {
          const fromCompany = e.type === "CLARIFICATION_RESPONDED";
          offerItems.push({
            kind: "message", id: e.id, at: e.createdAt, mine: mine(fromCompany), author: authorOf(fromCompany, e.actorId, by), body: e.message ?? "", attachments: [],
            tag: fromCompany ? "Answer about the offer" : "Question about the offer",
          });
          break;
        }
        case "ACCEPTED": pill(s.side === "student" ? "You accepted the offer" : "Offer accepted"); break;
        case "DECLINED": pill(s.side === "student" ? "You declined the offer" : "Offer declined", e.message); break;
        // A withdrawn draft was never shown to the student.
        case "WITHDRAWN": if (sent.has(e.version)) pill(s.side === "student" ? `${orgName} withdrew the offer` : "Offer withdrawn"); break;
      }
    }
  }
  // Interviews: one card each, then a note in the conversation when it is moved, cancelled or the
  // candidate asks for another time. Attendance, feedback and decisions stay with the recruiters.
  const interviewItems: ThreadItem[] = [];
  const now = Date.now();
  for (const iv of interviews) {
    const round = ROUND_LABEL[iv.round];
    const tz = (d: Date) => formatInTz(d, iv.timezone);
    const upcoming = iv.status === "SCHEDULED" && iv.scheduledAt.getTime() >= now;
    const scheduled = iv.events.find((e) => e.action === "SCHEDULED");
    const author = iv.createdById ? offerActors.get(iv.createdById) : null;
    interviewItems.push({
      kind: "interview", id: iv.id, at: scheduled?.createdAt ?? iv.createdAt, mine: mine(true), author: authorOf(true, iv.createdById, author), interviewId: iv.id, round,
      when: tz(iv.scheduledAt), durationMinutes: iv.durationMinutes, mode: iv.mode, meetingLink: iv.meetingLink, venue: iv.venue, instructions: iv.instructions,
      status: iv.status, rescheduled: iv.rescheduleCount > 0, confirmed: iv.candidateConfirmed,
      requestedTimes: iv.status === "SCHEDULED" && iv.rescheduleRequestedAt ? (iv.rescheduleRequestTimes ?? []).map(tz) : [],
      canConfirm: s.side === "student" && upcoming && !iv.candidateConfirmed && !iv.rescheduleRequestedAt,
      canRequestReschedule: s.side === "student" && upcoming && iv.scheduledAt.getTime() - now >= RESCHEDULE_REQUEST_CUTOFF_HOURS * 3600_000,
    });
    for (const e of iv.events) {
      const pill = (label: string, note: string | null = null) => interviewItems.push({ kind: "status", id: e.id, at: e.createdAt, label, note, event: true });
      switch (e.action) {
        case "RESCHEDULED": pill(`${round} moved to ${e.toTime ? tz(e.toTime) : "a new time"}`, e.reason); break;
        case "RESCHEDULE_REQUESTED": {
          const asked = s.side === "student" ? `You asked to reschedule ${round}` : `${app.student.user.name} asked to reschedule ${round}`;
          pill(asked, e.reason); break;
        }
        case "RESCHEDULE_DECLINED": pill(`Reschedule request declined · ${round} stays on ${e.fromTime ? tz(e.fromTime) : "its current time"}`, e.reason); break;
        case "CANCELLED": pill(`${round} cancelled`, e.reason); break;
        case "NO_SHOW": if (s.side === "company") pill(`${round} marked no-show`, e.reason); break;
      }
    }
  }
  const items = [...statuses, ...messages, ...offerItems, ...interviewItems].sort((a, b) => a.at.getTime() - b.at.getTime());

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
      statusLabel: s.side === "student" ? undefined : stageName(names, app),
      items,
    },
  };
}

type StoredDocument = { name: string; key: string; mimeType: string; size: number };

/**
 * A message from the student or a recruiter, with up to MAX_ATTACHMENTS documents. Recruiters can
 * also add a link (shown as a button) and documents already stored, e.g. from a stage message template.
 */
export async function sendMessage(
  actor: Actor | null, applicationId: string, body: string, files: File[] = [],
  opts: { link?: { url: string; label: string } | null; documents?: StoredDocument[]; title?: string } = {},
) {
  const s = inboxSide(actor);
  const app = await db.application.findFirst({
    where: { AND: [{ id: applicationId }, s.where] },
    include: { job: { select: { title: true, orgId: true, org: { select: { name: true } } } }, student: { select: { userId: true, user: { select: { name: true } } } } },
  });
  if (!app) throw new NotFoundError("Conversation");
  const text = body.trim();
  const uploads = files.filter((f) => f && typeof f !== "string" && f.size > 0);
  const stored = s.side === "company" ? opts.documents ?? [] : [];
  const link = s.side === "company" ? opts.link ?? null : null;
  if (!text && uploads.length === 0 && stored.length === 0 && !link) throw new AppError("Write a message or attach a document");
  if (text.length > MAX_MESSAGE_LENGTH) throw new AppError(`A message can be up to ${MAX_MESSAGE_LENGTH} characters`);
  if (uploads.length + stored.length > MAX_ATTACHMENTS) throw new AppError(`Attach up to ${MAX_ATTACHMENTS} documents to a message`);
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
  const attachments = [...stored, ...saved.map((f) => ({ name: f.name.slice(0, 120), key: f.key, mimeType: f.contentType, size: f.size }))];
  const preview = (text || (attachments.length === 1 ? `Document: ${attachments[0]!.name}` : attachments.length ? `${attachments.length} documents` : link!.label)).replace(/\s+/g, " ").slice(0, 140);
  const studentName = app.student.user.name;
  const message = await db.$transaction(async (tx) => {
    const m = await tx.applicationMessage.create({
      data: {
        applicationId: app.id, authorId: s.actor.id, fromCompany, body: text, attachments,
        ...(link ? { linkUrl: link.url, linkLabel: link.label } : {}),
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
    await notify({ userIds: [app.student.userId], type: "application.message", title: opts.title ?? `New message from ${app.job.org.name}`, body: opts.title ? `${app.job.org.name}: ${preview}` : `${app.job.title}: ${preview}`, link: `/student/applications/${app.id}#messages` });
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
