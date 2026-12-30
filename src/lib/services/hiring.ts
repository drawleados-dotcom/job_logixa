import type { InterviewOutcome, InterviewStatus, OfferEventType, Prisma } from "@prisma/client";
import { db, type Tx } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireOrg, requireStudent, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { PIPELINE, RESCHEDULE_REQUEST_CUTOFF_HOURS, ROUND_LABEL, ROUND_TO_STAGE } from "../constants";
import { getStageSettings } from "./pipeline";
import { formatDate, formatDateTime, formatInTz, formatMoney } from "../utils";
import { dayKey } from "../calendar-days";
import { feedbackSchema, interviewSchema, offerSchema, offerTemplateSchema, outcomeSchema, rescheduleRequestSchema, rescheduleSchema, type InterviewInput, type OfferInput, type OfferTemplateInput } from "../validation/hiring";
import { HR_APPROVER_ROLES, ORG_ADMIN_ROLES } from "../permissions";
import { assertPolicyAllowsOfferAcceptance } from "./placement-policy";
import { generateOfferLetterPdf } from "../pdf";
import { randomToken } from "../crypto";
import { loadCompanyApplication, transition, type StageMessageInput } from "./applications";
import { storage } from "../storage";
import { noteInInbox } from "./inbox";
import { deadlinePassed } from "../job-status";

const CLOSED = ["HIRED", "WITHDRAWN", "REJECTED"];

// ───────── Interviews ─────────

async function loadCompanyInterview(orgId: string, interviewId: string) {
  const iv = await db.interview.findFirst({
    where: { id: interviewId, application: { job: { orgId } } },
    include: { application: { include: { job: true, student: { include: { user: true } } } }, panel: true },
  });
  if (!iv) throw new NotFoundError("Interview");
  return iv;
}

export { formatInTz };

function describe(iv: { round: keyof typeof ROUND_LABEL; scheduledAt: Date; mode: string; meetingLink?: string | null; venue?: string | null; durationMinutes: number; timezone?: string | null }) {
  return `${ROUND_LABEL[iv.round]} on ${formatInTz(iv.scheduledAt, iv.timezone ?? undefined)} (${iv.durationMinutes} min, ${iv.mode.toLowerCase()})${iv.meetingLink ? ` – ${iv.meetingLink}` : ""}${iv.venue ? ` – ${iv.venue}` : ""}`;
}

/**
 * Prevents double-booking: the candidate (across all their applications) and every panelist
 * must be free for the whole slot. Returns a human-readable reason, or null.
 */
async function findScheduleConflict(o: { studentId: string; panelistIds: string[]; start: Date; minutes: number; ignoreId?: string }) {
  const end = new Date(o.start.getTime() + o.minutes * 60_000);
  const nearby = await db.interview.findMany({
    where: {
      status: "SCHEDULED",
      ...(o.ignoreId ? { id: { not: o.ignoreId } } : {}),
      scheduledAt: { gte: new Date(o.start.getTime() - 8 * 3600_000), lt: end },
      OR: [{ application: { studentId: o.studentId } }, ...(o.panelistIds.length ? [{ panel: { some: { userId: { in: o.panelistIds } } } }] : [])],
    },
    include: { panel: { include: { user: { select: { name: true } } } }, application: { select: { studentId: true } } },
  });
  for (const iv of nearby) {
    const ivEnd = new Date(iv.scheduledAt.getTime() + iv.durationMinutes * 60_000);
    if (!(iv.scheduledAt < end && o.start < ivEnd)) continue;
    if (iv.application.studentId === o.studentId) return `The candidate already has an interview at ${formatDateTime(iv.scheduledAt)}`;
    const busy = iv.panel.find((p) => o.panelistIds.includes(p.userId));
    if (busy) return `${busy.user.name} already has an interview at ${formatDateTime(iv.scheduledAt)}`;
  }
  return null;
}

async function interviewEvent(tx: Tx, e: { interviewId: string; action: string; actorId?: string | null; fromTime?: Date | null; toTime?: Date | null; reason?: string | null }) {
  await tx.interviewEvent.create({ data: e });
}

export async function scheduleInterview(actor: Actor | null, input: InterviewInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = interviewSchema.parse(input);
  const app = await loadCompanyApplication(orgId, v.applicationId);
  if (CLOSED.includes(app.stage) || app.stage === "OFFER_RELEASED") throw new AppError("Interviews can't be scheduled at this stage");
  const panel = v.panelistIds.length ? await db.orgMember.findMany({ where: { orgId, userId: { in: v.panelistIds } } }) : [];
  if (panel.length !== v.panelistIds.length) throw new AppError("All interviewers must be members of your team");

  const conflict = await findScheduleConflict({ studentId: app.studentId, panelistIds: v.panelistIds, start: v.scheduledAt, minutes: v.durationMinutes });
  if (conflict) throw new AppError(`Scheduling conflict: ${conflict}. Pick another time.`);

  const target = ROUND_TO_STAGE[v.round];
  // Moves the candidate to the round's stage, unless the company has turned that stage off.
  const advance = (await getStageSettings(orgId)).enabled.includes(target) && (app.stage === "ON_HOLD" || PIPELINE.indexOf(app.stage) < PIPELINE.indexOf(target));
  const iv = await db.$transaction(async (tx) => {
    const created = await tx.interview.create({
      data: {
        applicationId: app.id, round: v.round, scheduledAt: v.scheduledAt, timezone: v.timezone, durationMinutes: v.durationMinutes, mode: v.mode,
        meetingLink: v.meetingLink, venue: v.venue, instructions: v.instructions, createdById: actor!.id,
        panel: { create: v.panelistIds.map((userId) => ({ userId })) },
      },
    });
    await interviewEvent(tx, { interviewId: created.id, action: "SCHEDULED", actorId: actor!.id, toTime: v.scheduledAt });
    await noteInInbox(tx, app.id, `${ROUND_LABEL[v.round]} scheduled for ${formatInTz(v.scheduledAt, v.timezone)}`, true);
    if (advance) await transition(tx, app.id, app.stage, target, actor!.id, `${ROUND_LABEL[v.round]} scheduled`);
    await activity({ orgId, actorId: actor!.id, subjectUserId: app.student.userId, entityType: "Application", entityId: app.id, action: "interview.scheduled", summary: `Scheduled ${ROUND_LABEL[v.round]} with ${app.student.user.name} for ${formatDateTime(v.scheduledAt)}` }, tx);
    return created;
  });

  await notify({ userIds: [app.student.userId], type: "interview.scheduled", title: `Interview scheduled: ${app.job.title}`, body: `${actor!.org!.name} scheduled your ${describe(iv)}. Please confirm your attendance.`, link: `/student/interviews` });
  if (v.panelistIds.length) await notify({ userIds: v.panelistIds.filter((id) => id !== actor!.id), type: "interview.panel", title: `You're on an interview panel`, body: `${app.student.user.name} – ${app.job.title}: ${describe(iv)}`, link: `/company/candidates/${app.id}` });
  return iv;
}

export async function rescheduleInterview(actor: Actor | null, interviewId: string, input: unknown) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = rescheduleSchema.parse(input);
  const iv = await loadCompanyInterview(orgId, interviewId);
  if (iv.status !== "SCHEDULED") throw new AppError("Only scheduled interviews can be rescheduled");
  const minutes = v.durationMinutes ?? iv.durationMinutes;
  const conflict = await findScheduleConflict({ studentId: iv.application.studentId, panelistIds: iv.panel.map((p) => p.userId), start: v.scheduledAt, minutes, ignoreId: iv.id });
  if (conflict) throw new AppError(`Scheduling conflict: ${conflict}. Pick another time.`);
  const updated = await db.$transaction(async (tx) => {
    const u = await tx.interview.update({
      where: { id: iv.id },
      data: { scheduledAt: v.scheduledAt, durationMinutes: minutes, meetingLink: v.meetingLink ?? iv.meetingLink, venue: v.venue ?? iv.venue, rescheduleCount: { increment: 1 }, candidateConfirmed: false, reminderSentAt: null, ...CLEAR_REQUEST },
    });
    await interviewEvent(tx, { interviewId: iv.id, action: "RESCHEDULED", actorId: actor!.id, fromTime: iv.scheduledAt, toTime: v.scheduledAt, reason: v.reason });
    await noteInInbox(tx, iv.applicationId, `${ROUND_LABEL[iv.round]} moved to ${formatInTz(v.scheduledAt, iv.timezone)}`, true);
    return u;
  });
  await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: iv.applicationId, action: "interview.rescheduled", summary: `Rescheduled ${ROUND_LABEL[iv.round]} to ${formatDateTime(v.scheduledAt)}` });
  await notify({ userIds: [iv.application.student.userId, ...iv.panel.map((p) => p.userId)], type: "interview.rescheduled", title: `Interview rescheduled: ${iv.application.job.title}`, body: `New time: ${describe(updated)}${v.reason ? `. Reason: ${v.reason}` : ""}`, link: `/student/interviews` });
  return updated;
}

export async function setInterviewStatus(actor: Actor | null, interviewId: string, status: Extract<InterviewStatus, "CANCELLED" | "COMPLETED" | "NO_SHOW">, reason?: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const iv = await loadCompanyInterview(orgId, interviewId);
  if (iv.status !== "SCHEDULED") throw new AppError(`Interview is already ${iv.status.toLowerCase()}`);
  if (status !== "CANCELLED" && iv.scheduledAt > new Date()) throw new AppError("This interview hasn't happened yet");
  await db.$transaction(async (tx) => {
    await tx.interview.update({ where: { id: iv.id }, data: { status, ...CLEAR_REQUEST } });
    await interviewEvent(tx, { interviewId: iv.id, action: status, actorId: actor!.id, fromTime: iv.scheduledAt, reason });
    if (status === "CANCELLED") await noteInInbox(tx, iv.applicationId, `${ROUND_LABEL[iv.round]} cancelled`, true);
  });
  await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: iv.applicationId, action: `interview.${status.toLowerCase()}`, summary: `${ROUND_LABEL[iv.round]} marked ${status.toLowerCase().replace("_", " ")}` });
  if (status === "CANCELLED") await notify({ userIds: [iv.application.student.userId], type: "interview.cancelled", title: `Interview cancelled: ${iv.application.job.title}`, body: `Your ${ROUND_LABEL[iv.round]} on ${formatDateTime(iv.scheduledAt)} was cancelled.${reason ? ` ${reason}` : ""}`, link: `/student/interviews` });
}

export async function submitFeedback(actor: Actor | null, interviewId: string, input: unknown) {
  const { orgId, memberRole } = requireOrg(actor, "COMPANY");
  const v = feedbackSchema.parse(input);
  const iv = await loadCompanyInterview(orgId, interviewId);
  const isPanelist = iv.panel.some((p) => p.userId === actor!.id);
  if (!isPanelist && !RECRUITER_ROLES.includes(memberRole)) throw new ForbiddenError("Only panel members or recruiters can submit feedback");
  if (iv.status === "CANCELLED") throw new AppError("Cannot give feedback on a cancelled interview");
  if (iv.scheduledAt > new Date()) throw new AppError("Feedback can be submitted after the interview starts");
  const key = { interviewId_authorId: { interviewId, authorId: actor!.id } };
  const before = await db.interviewFeedback.findUnique({ where: key, select: { sharedWithCandidate: true } });
  await db.$transaction(async (tx) => {
    // An emptied box, or one left out, clears what was there: an update would skip undefined.
    await tx.interviewFeedback.upsert({ where: key, update: { ...v, strengths: v.strengths || null, weaknesses: v.weaknesses || null, comments: v.comments || null }, create: { ...v, interviewId, authorId: actor!.id } });
    if (iv.status === "SCHEDULED") {
      await tx.interview.update({ where: { id: iv.id }, data: { status: "COMPLETED" } });
      await interviewEvent(tx, { interviewId: iv.id, action: "COMPLETED", actorId: actor!.id, reason: "Feedback submitted" });
    }
    await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: iv.applicationId, action: "interview.feedback", summary: `${actor!.name} ${before ? "updated" : "submitted"} ${ROUND_LABEL[iv.round]} feedback (${v.score}/10, ${v.recommendation.replace("_", " ").toLowerCase()})` }, tx);
  });
  // Told once: saving a change to feedback they can already see doesn't notify them again.
  if (v.sharedWithCandidate && !before?.sharedWithCandidate) await notify({ userIds: [iv.application.student.userId], type: "interview.feedback", title: `Interview feedback shared`, body: `${actor!.org!.name} shared feedback from your ${ROUND_LABEL[iv.round]}.`, link: `/student/applications/${iv.applicationId}` });
}

/** Records the final decision for an interview round (pass / hold / fail). */
export async function setInterviewOutcome(actor: Actor | null, interviewId: string, input: { outcome: InterviewOutcome; note?: string }) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = outcomeSchema.parse(input);
  const iv = await loadCompanyInterview(orgId, interviewId);
  if (iv.status === "CANCELLED" || iv.status === "NO_SHOW") throw new AppError(`This interview was ${iv.status.toLowerCase().replace("_", " ")}`);
  if (iv.scheduledAt > new Date()) throw new AppError("Record the decision after the interview");
  await db.$transaction(async (tx) => {
    await tx.interview.update({ where: { id: iv.id }, data: { outcome: v.outcome, ...(iv.status === "SCHEDULED" ? { status: "COMPLETED" } : {}) } });
    await interviewEvent(tx, { interviewId: iv.id, action: "OUTCOME", actorId: actor!.id, reason: `${v.outcome}${v.note ? `: ${v.note}` : ""}` });
    await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: iv.applicationId, action: "interview.outcome", summary: `${ROUND_LABEL[iv.round]} decision: ${v.outcome.toLowerCase()}` }, tx);
  });
}

const CLEAR_REQUEST = { rescheduleRequestedAt: null, rescheduleRequestTimes: [], rescheduleRequestReason: null } satisfies Prisma.InterviewUpdateInput;

export { RESCHEDULE_REQUEST_CUTOFF_HOURS };

/**
 * A candidate asks to move an upcoming interview. The time doesn't change until HR accepts one of
 * the suggested times (or picks another) with rescheduleInterview, or declines the request.
 */
export async function requestInterviewReschedule(actor: Actor | null, interviewId: string, input: unknown) {
  const { actor: a, studentId } = requireStudent(actor);
  const v = rescheduleRequestSchema.parse(input);
  const iv = await db.interview.findFirst({ where: { id: interviewId, application: { studentId } }, include: { application: { include: { job: true } } } });
  if (!iv) throw new NotFoundError("Interview");
  if (iv.status !== "SCHEDULED" || iv.scheduledAt < new Date()) throw new AppError("This interview can no longer be rescheduled");
  if (iv.scheduledAt.getTime() - Date.now() < RESCHEDULE_REQUEST_CUTOFF_HOURS * 3600_000) throw new AppError(`It's less than ${RESCHEDULE_REQUEST_CUTOFF_HOURS} hours to the interview. Contact the employer directly to change it.`);
  const times = [...new Map(v.times.map((t) => [t.getTime(), t])).values()].sort((x, y) => x.getTime() - y.getTime());
  await db.$transaction(async (tx) => {
    await tx.interview.update({ where: { id: iv.id }, data: { rescheduleRequestedAt: new Date(), rescheduleRequestTimes: times, rescheduleRequestReason: v.reason } });
    await interviewEvent(tx, { interviewId: iv.id, action: "RESCHEDULE_REQUESTED", actorId: a.id, fromTime: iv.scheduledAt, toTime: times[0], reason: v.reason });
    await noteInInbox(tx, iv.applicationId, `Asked to reschedule ${ROUND_LABEL[iv.round]}: ${v.reason}`, false);
    await activity({ orgId: iv.application.job.orgId, actorId: a.id, entityType: "Application", entityId: iv.applicationId, action: "interview.reschedule_requested", summary: `${a.name} asked to reschedule ${ROUND_LABEL[iv.round]}` }, tx);
  });
  const when = times.map((t) => formatInTz(t, iv.timezone)).join(" or ");
  await notify({ userIds: iv.createdById ? [iv.createdById] : await orgMemberIds(iv.application.job.orgId, RECRUITER_ROLES), type: "interview.reschedule_requested", title: `Reschedule requested: ${iv.application.job.title}`, body: `${a.name} can't make ${ROUND_LABEL[iv.round]} on ${formatInTz(iv.scheduledAt, iv.timezone)} and suggested ${when}. Reason: ${v.reason}`, link: `/company/candidates/${iv.applicationId}` });
}

/** HR turns down a candidate's reschedule request; the interview stays at its current time. */
export async function declineRescheduleRequest(actor: Actor | null, interviewId: string, reason?: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const iv = await loadCompanyInterview(orgId, interviewId);
  if (!iv.rescheduleRequestedAt) throw new AppError("There's no reschedule request to decline");
  const note = reason?.trim().slice(0, 500) || undefined;
  await db.$transaction(async (tx) => {
    await tx.interview.update({ where: { id: iv.id }, data: CLEAR_REQUEST });
    await interviewEvent(tx, { interviewId: iv.id, action: "RESCHEDULE_DECLINED", actorId: actor!.id, fromTime: iv.scheduledAt, reason: note });
    await noteInInbox(tx, iv.applicationId, `Reschedule request declined · ${ROUND_LABEL[iv.round]} stays on ${formatInTz(iv.scheduledAt, iv.timezone)}`, true);
  });
  await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: iv.applicationId, action: "interview.reschedule_declined", summary: `Declined the request to reschedule ${ROUND_LABEL[iv.round]}` });
  await notify({ userIds: [iv.application.student.userId], type: "interview.reschedule_declined", title: `Reschedule request declined: ${iv.application.job.title}`, body: `Your ${ROUND_LABEL[iv.round]} stays on ${formatInTz(iv.scheduledAt, iv.timezone)}.${note ? ` ${note}` : ""}`, link: `/student/interviews` });
}

export async function confirmInterview(actor: Actor | null, interviewId: string) {
  const { actor: a, studentId } = requireStudent(actor);
  const iv = await db.interview.findFirst({ where: { id: interviewId, application: { studentId } }, include: { application: { include: { job: true } } } });
  if (!iv) throw new NotFoundError("Interview");
  if (iv.status !== "SCHEDULED" || iv.scheduledAt < new Date()) throw new AppError("This interview can no longer be confirmed");
  await db.interview.update({ where: { id: iv.id }, data: { candidateConfirmed: true } });
  await activity({ orgId: iv.application.job.orgId, actorId: a.id, entityType: "Application", entityId: iv.applicationId, action: "interview.confirmed", summary: `${a.name} confirmed ${ROUND_LABEL[iv.round]}` });
  await notify({ userIds: iv.createdById ? [iv.createdById] : await orgMemberIds(iv.application.job.orgId, RECRUITER_ROLES), type: "interview.confirmed", title: "Candidate confirmed interview", body: `${a.name} confirmed ${ROUND_LABEL[iv.round]} on ${formatDateTime(iv.scheduledAt)}`, link: `/company/candidates/${iv.applicationId}`, email: false });
}

/** Called by /api/cron/reminders. Sends one reminder per interview starting in the next 24h. */
export async function sendInterviewReminders(now = new Date()) {
  const due = await db.interview.findMany({
    where: { status: "SCHEDULED", reminderSentAt: null, scheduledAt: { gt: now, lte: new Date(now.getTime() + 24 * 3600_000) } },
    include: { application: { include: { job: { include: { org: true } }, student: true } }, panel: true },
  });
  for (const iv of due) {
    await notify({ userIds: [iv.application.student.userId], type: "interview.reminder", title: `Reminder: interview with ${iv.application.job.org.name}`, body: describe(iv), link: "/student/interviews" });
    if (iv.panel.length) await notify({ userIds: iv.panel.map((p) => p.userId), type: "interview.reminder", title: `Reminder: upcoming interview`, body: `${iv.application.job.title}: ${describe(iv)}`, link: `/company/candidates/${iv.applicationId}`, email: false });
    await db.interview.update({ where: { id: iv.id }, data: { reminderSentAt: new Date() } });
  }
  return due.length;
}

// ───────── Offers ─────────

const offerSnapshot = (o: { title: string; salary: number; currency: string; bonus?: number | null; joiningDate: Date; location?: string | null; notes?: string | null; expiresAt?: Date | null; templateId?: string | null }) =>
  ({ title: o.title, salary: o.salary, currency: o.currency, bonus: o.bonus ?? null, joiningDate: o.joiningDate.toISOString(), location: o.location ?? null, notes: o.notes ?? null, expiresAt: o.expiresAt?.toISOString() ?? null, templateId: o.templateId ?? null }) as Prisma.InputJsonValue;

async function offerEvent(tx: Tx, offerId: string, type: OfferEventType, version: number, actorId: string | null, extra: { message?: string | null; snapshot?: Prisma.InputJsonValue } = {}) {
  await tx.offerEvent.create({ data: { offerId, type, version, actorId, message: extra.message ?? null, snapshot: extra.snapshot } });
}

/** Creates (or revises, as a new version) the draft offer for a selected candidate. */
export async function createOffer(actor: Actor | null, input: OfferInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = offerSchema.parse(input);
  const app = await loadCompanyApplication(orgId, v.applicationId);
  if (app.stage !== "SELECTED") throw new AppError("Move the candidate to Selected before creating an offer");
  if (app.offer && !["DECLINED", "WITHDRAWN", "DRAFT"].includes(app.offer.status)) throw new AppError("This candidate already has an active offer");
  if (v.templateId && !(await db.offerTemplate.findFirst({ where: { id: v.templateId, orgId, approved: true } }))) throw new AppError("Choose an approved offer template");
  const { applicationId: _a, ...data } = v;
  const offer = await db.$transaction(async (tx) => {
    const o = app.offer
      ? await tx.offer.update({ where: { id: app.offer.id }, data: { ...data, templateId: data.templateId ?? null, status: "DRAFT", sentAt: null, respondedAt: null, declineReason: null, version: { increment: 1 }, ...(data.templateId ? { letterKey: null } : {}) } })
      : await tx.offer.create({ data: { ...data, applicationId: app.id } });
    await offerEvent(tx, o.id, app.offer ? "UPDATED" : "CREATED", o.version, actor!.id, { snapshot: offerSnapshot(o) });
    return o;
  });
  if (app.offer?.letterKey && data.templateId) await storage().remove(app.offer.letterKey).catch(() => {});
  await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: app.id, action: "offer.drafted", summary: `Drafted offer v${offer.version} for ${app.student.user.name} (${formatMoney(v.salary, v.currency)})` });
  return offer;
}

/** Fills {{placeholders}} in a template body. Unknown placeholders are left visible. */
export function renderTemplate(body: string, vars: Record<string, string>) {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => vars[k] ?? m);
}

async function loadCompanyOffer(orgId: string, offerId: string) {
  const offer = await db.offer.findFirst({ where: { id: offerId, application: { job: { orgId } } }, include: { application: { include: { job: true, student: { include: { user: true } } } } } });
  if (!offer) throw new NotFoundError("Offer");
  return offer;
}

export async function setOfferLetter(actor: Actor | null, offerId: string, key: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const offer = await loadCompanyOffer(orgId, offerId);
  if (!["DRAFT", "SENT"].includes(offer.status)) throw new AppError("Offer letter can't be changed after the candidate responded");
  if (offer.letterKey) await storage().remove(offer.letterKey).catch(() => {});
  await db.offer.update({ where: { id: offer.id }, data: { letterKey: key } });
}

export async function sendOffer(actor: Actor | null, offerId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const offer = await loadCompanyOffer(orgId, offerId);
  if (offer.status !== "DRAFT") throw new AppError("Only draft offers can be sent");
  if (offer.application.stage !== "SELECTED") throw new AppError("Candidate must be in the Selected stage");
  // Offers created from a template get their letter generated automatically
  let letterKey = offer.letterKey;
  if (!letterKey && offer.templateId) {
    const t = await db.offerTemplate.findFirst({ where: { id: offer.templateId, orgId, approved: true } });
    if (!t) throw new AppError("The offer template is no longer approved. Pick another template or upload a letter.");
    const vars = {
      candidateName: offer.application.student.user.name, jobTitle: offer.title, companyName: actor!.org!.name,
      salary: formatMoney(offer.salary, offer.currency), bonus: offer.bonus ? formatMoney(offer.bonus, offer.currency) : "—",
      joiningDate: formatDateTime(offer.joiningDate).split(",")[0] ?? "", location: offer.location ?? offer.application.job.location,
    };
    const pdf = await generateOfferLetterPdf({ companyName: actor!.org!.name, title: renderTemplate(t.title, vars), body: renderTemplate(t.body, vars), date: formatDate(new Date(), "dd MMMM yyyy"), reference: `${offer.id.slice(-8).toUpperCase()}-v${offer.version}` });
    letterKey = `offers/${orgId}/${offer.id}-v${offer.version}-${randomToken(4)}.pdf`;
    await storage().put(letterKey, pdf, "application/pdf");
  }
  await db.$transaction(async (tx) => {
    await tx.offer.update({ where: { id: offer.id }, data: { status: "SENT", sentAt: new Date(), letterKey } });
    await offerEvent(tx, offer.id, "SENT", offer.version, actor!.id, { snapshot: offerSnapshot(offer) });
    await transition(tx, offer.applicationId, "SELECTED", "OFFER_RELEASED", actor!.id, "Offer sent");
    await noteInInbox(tx, offer.applicationId, `Offer sent: ${offer.title} · ${formatMoney(offer.salary, offer.currency)}`, true);
    await activity({ orgId, actorId: actor!.id, subjectUserId: offer.application.student.userId, entityType: "Application", entityId: offer.applicationId, action: "offer.sent", summary: `Sent offer to ${offer.application.student.user.name}` }, tx);
  });
  await notify({ userIds: [offer.application.student.userId], type: "offer.received", title: `🎉 Offer from ${actor!.org!.name}`, body: `You received an offer for ${offer.title}: ${formatMoney(offer.salary, offer.currency)}. Joining ${formatDateTime(offer.joiningDate)}.`, link: `/student/offers` });
}

export async function withdrawOffer(actor: Actor | null, offerId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const offer = await loadCompanyOffer(orgId, offerId);
  if (!["DRAFT", "SENT"].includes(offer.status)) throw new AppError("This offer can't be withdrawn");
  await db.$transaction(async (tx) => {
    await tx.offer.update({ where: { id: offer.id }, data: { status: "WITHDRAWN" } });
    await offerEvent(tx, offer.id, "WITHDRAWN", offer.version, actor!.id);
    if (offer.status === "SENT" && offer.application.stage === "OFFER_RELEASED") await transition(tx, offer.applicationId, "OFFER_RELEASED", "SELECTED", actor!.id, "Offer withdrawn by company");
    if (offer.status === "SENT") await noteInInbox(tx, offer.applicationId, "Offer withdrawn", true);
    await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: offer.applicationId, action: "offer.withdrawn", summary: `Withdrew offer for ${offer.application.student.user.name}` }, tx);
  });
  if (offer.status === "SENT") await notify({ userIds: [offer.application.student.userId], type: "offer.withdrawn", title: `Offer withdrawn: ${offer.title}`, body: `${actor!.org!.name} has withdrawn their offer.`, link: "/student/offers" });
}

export async function respondToOffer(actor: Actor | null, offerId: string, accept: boolean, reason?: string) {
  const { actor: a, studentId } = requireStudent(actor);
  const offer = await db.offer.findFirst({ where: { id: offerId, application: { studentId } }, include: { application: { include: { job: true, student: true } } } });
  if (!offer) throw new NotFoundError("Offer");
  if (offer.status !== "SENT") throw new AppError("This offer is not awaiting a response");
  if (deadlinePassed(offer.expiresAt)) throw new AppError("This offer has expired");
  if (accept) await assertPolicyAllowsOfferAcceptance(offer.application.student, offer.application.job);
  await db.$transaction(async (tx) => {
    await tx.offer.update({ where: { id: offer.id }, data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date(), declineReason: accept ? null : reason?.slice(0, 1000) } });
    await offerEvent(tx, offer.id, accept ? "ACCEPTED" : "DECLINED", offer.version, a.id, { message: accept ? null : reason?.slice(0, 1000) });
    if (!accept) {
      await transition(tx, offer.applicationId, offer.application.stage, "WITHDRAWN", a.id, "Offer declined by candidate");
      await tx.application.update({ where: { id: offer.applicationId }, data: { withdrawnAt: new Date() } });
    }
    await noteInInbox(tx, offer.applicationId, accept ? "Offer accepted" : `Offer declined${reason?.trim() ? `: ${reason.trim()}` : ""}`, false);
    await activity({ orgId: offer.application.job.orgId, actorId: a.id, subjectUserId: a.id, entityType: "Application", entityId: offer.applicationId, action: accept ? "offer.accepted" : "offer.declined", summary: `${a.name} ${accept ? "accepted" : "declined"} the offer for ${offer.title}` }, tx);
  });
  await notify({
    userIds: await orgMemberIds(offer.application.job.orgId, RECRUITER_ROLES),
    type: accept ? "offer.accepted" : "offer.declined",
    title: `Offer ${accept ? "accepted" : "declined"}: ${offer.title}`,
    body: accept ? `${a.name} accepted. Mark them as hired once onboarding is confirmed.` : `${a.name} declined.${reason ? ` Reason: ${reason}` : ""}`,
    link: `/company/candidates/${offer.applicationId}`,
  });
}

/** Joining confirmation: records the joining date, marks the candidate hired (joined) and sends the welcome `message`, if any. */
export async function hireCandidate(actor: Actor | null, applicationId: string, joinedAt?: Date, message?: StageMessageInput | null) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const app = await loadCompanyApplication(orgId, applicationId);
  if (app.offer?.status !== "ACCEPTED") throw new AppError("The candidate must accept the offer before joining is confirmed");
  const when = joinedAt ?? new Date();
  if (when.getTime() > Date.now() + 86400_000) throw new AppError("Joining date can't be in the future — confirm on or after the joining day");
  const { moveStage } = await import("./applications");
  await moveStage(actor, applicationId, "HIRED", `Joined on ${formatDateTime(when).split(",")[0]}`, message);
  await db.$transaction(async (tx) => {
    await tx.offer.update({ where: { id: app.offer!.id }, data: { joinedAt: when, joiningConfirmedById: actor!.id } });
    await offerEvent(tx, app.offer!.id, "JOINED", app.offer!.version, actor!.id, { message: `Joined on ${dayKey(when)}` });
  });
}

// ───────── Offer clarifications ─────────

/** A candidate asks the employer a question about a sent offer. */
export async function requestOfferClarification(actor: Actor | null, offerId: string, message: string) {
  const { actor: a, studentId } = requireStudent(actor);
  const text = message.trim();
  if (text.length < 5 || text.length > 2000) throw new AppError("Write your question in 5–2000 characters");
  const offer = await db.offer.findFirst({ where: { id: offerId, application: { studentId } }, include: { application: { include: { job: true } } } });
  if (!offer) throw new NotFoundError("Offer");
  if (offer.status !== "SENT") throw new AppError("You can ask questions while the offer is awaiting your response");
  await db.$transaction(async (tx) => {
    await offerEvent(tx, offer.id, "CLARIFICATION_REQUESTED", offer.version, a.id, { message: text });
    await noteInInbox(tx, offer.applicationId, `Question about the offer: ${text}`, false);
    await activity({ orgId: offer.application.job.orgId, actorId: a.id, entityType: "Application", entityId: offer.applicationId, action: "offer.clarification_requested", summary: `${a.name} asked about the offer` }, tx);
  });
  await notify({ userIds: await orgMemberIds(offer.application.job.orgId, RECRUITER_ROLES), type: "offer.clarification", title: `Question about offer: ${offer.title}`, body: `${a.name}: "${text.slice(0, 200)}"`, link: `/company/candidates/${offer.applicationId}` });
}

/** The employer answers a candidate's question about an offer. */
export async function respondOfferClarification(actor: Actor | null, offerId: string, message: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const text = message.trim();
  if (text.length < 2 || text.length > 4000) throw new AppError("Write a reply (up to 4000 characters)");
  const offer = await loadCompanyOffer(orgId, offerId);
  await db.$transaction(async (tx) => {
    await offerEvent(tx, offer.id, "CLARIFICATION_RESPONDED", offer.version, actor!.id, { message: text });
    await noteInInbox(tx, offer.applicationId, text, true);
    await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: offer.applicationId, action: "offer.clarification_responded", summary: `${actor!.name} answered the candidate's offer question` }, tx);
  });
  await notify({ userIds: [offer.application.student.userId], type: "offer.clarification_reply", title: `${actor!.org!.name} replied about your offer`, body: text.slice(0, 300), link: "/student/offers" });
}

// ───────── Offer templates ─────────

export async function listOfferTemplates(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COMPANY");
  return db.offerTemplate.findMany({ where: { orgId }, orderBy: [{ approved: "desc" }, { name: "asc" }] });
}

export async function upsertOfferTemplate(actor: Actor | null, id: string | null, input: OfferTemplateInput) {
  const { orgId, memberRole } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = offerTemplateSchema.parse(input);
  const approver = HR_APPROVER_ROLES.includes(memberRole);
  // Templates created or edited by an org admin or HR manager are approved; a recruiter's edits need re-approval.
  const approval = approver ? { approved: true, approvedById: actor!.id, approvedAt: new Date() } : { approved: false, approvedById: null, approvedAt: null };
  if (id) {
    const r = await db.offerTemplate.updateMany({ where: { id, orgId }, data: { ...v, ...approval } });
    if (!r.count) throw new NotFoundError("Template");
  } else {
    id = (await db.offerTemplate.create({ data: { ...v, ...approval, orgId, createdById: actor!.id } })).id;
  }
  await activity({ orgId, actorId: actor!.id, entityType: "OfferTemplate", entityId: id, action: "offer_template.saved", summary: `Saved offer template "${v.name}"${approver ? "" : " (needs approval)"}` });
  return id;
}

export async function approveOfferTemplate(actor: Actor | null, id: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: HR_APPROVER_ROLES });
  const r = await db.offerTemplate.updateMany({ where: { id, orgId }, data: { approved: true, approvedById: actor!.id, approvedAt: new Date() } });
  if (!r.count) throw new NotFoundError("Template");
}

export async function deleteOfferTemplate(actor: Actor | null, id: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: ORG_ADMIN_ROLES });
  const r = await db.offerTemplate.deleteMany({ where: { id, orgId } });
  if (!r.count) throw new NotFoundError("Template");
}
