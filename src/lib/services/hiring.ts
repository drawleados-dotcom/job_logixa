import type { InterviewStatus } from "@prisma/client";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { requireOrg, requireStudent, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { PIPELINE, ROUND_LABEL, ROUND_TO_STAGE } from "../constants";
import { formatDateTime, formatMoney } from "../utils";
import { feedbackSchema, interviewSchema, offerSchema, rescheduleSchema, type InterviewInput, type OfferInput } from "../validation/hiring";
import { loadCompanyApplication, transition } from "./applications";
import { storage } from "../storage";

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

function describe(iv: { round: keyof typeof ROUND_LABEL; scheduledAt: Date; mode: string; meetingLink?: string | null; venue?: string | null; durationMinutes: number }) {
  return `${ROUND_LABEL[iv.round]} on ${formatDateTime(iv.scheduledAt)} (${iv.durationMinutes} min, ${iv.mode.toLowerCase()})${iv.meetingLink ? ` – ${iv.meetingLink}` : ""}${iv.venue ? ` – ${iv.venue}` : ""}`;
}

export async function scheduleInterview(actor: Actor | null, input: InterviewInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = interviewSchema.parse(input);
  const app = await loadCompanyApplication(orgId, v.applicationId);
  if (CLOSED.includes(app.stage) || app.stage === "OFFER_RELEASED") throw new AppError("Interviews can't be scheduled at this stage");
  const panel = v.panelistIds.length ? await db.orgMember.findMany({ where: { orgId, userId: { in: v.panelistIds } } }) : [];
  if (panel.length !== v.panelistIds.length) throw new AppError("All interviewers must be members of your team");

  const target = ROUND_TO_STAGE[v.round];
  const advance = app.stage === "ON_HOLD" || PIPELINE.indexOf(app.stage) < PIPELINE.indexOf(target);
  const iv = await db.$transaction(async (tx) => {
    const created = await tx.interview.create({
      data: {
        applicationId: app.id, round: v.round, scheduledAt: v.scheduledAt, durationMinutes: v.durationMinutes, mode: v.mode,
        meetingLink: v.meetingLink, venue: v.venue, instructions: v.instructions, createdById: actor!.id,
        panel: { create: v.panelistIds.map((userId) => ({ userId })) },
      },
    });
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
  const updated = await db.interview.update({
    where: { id: iv.id },
    data: { scheduledAt: v.scheduledAt, durationMinutes: v.durationMinutes ?? iv.durationMinutes, meetingLink: v.meetingLink ?? iv.meetingLink, venue: v.venue ?? iv.venue, rescheduleCount: { increment: 1 }, candidateConfirmed: false, reminderSentAt: null },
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
  await db.interview.update({ where: { id: iv.id }, data: { status } });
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
  await db.$transaction(async (tx) => {
    await tx.interviewFeedback.upsert({ where: { interviewId_authorId: { interviewId, authorId: actor!.id } }, update: v, create: { ...v, interviewId, authorId: actor!.id } });
    if (iv.status === "SCHEDULED") await tx.interview.update({ where: { id: iv.id }, data: { status: "COMPLETED" } });
    await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: iv.applicationId, action: "interview.feedback", summary: `${actor!.name} submitted ${ROUND_LABEL[iv.round]} feedback (${v.score}/10, ${v.recommendation.replace("_", " ").toLowerCase()})` }, tx);
  });
  if (v.sharedWithCandidate) await notify({ userIds: [iv.application.student.userId], type: "interview.feedback", title: `Interview feedback shared`, body: `${actor!.org!.name} shared feedback from your ${ROUND_LABEL[iv.round]}.`, link: `/student/applications/${iv.applicationId}` });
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

export async function createOffer(actor: Actor | null, input: OfferInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = offerSchema.parse(input);
  const app = await loadCompanyApplication(orgId, v.applicationId);
  if (app.stage !== "SELECTED") throw new AppError("Move the candidate to Selected before creating an offer");
  if (app.offer && !["DECLINED", "WITHDRAWN", "DRAFT"].includes(app.offer.status)) throw new AppError("This candidate already has an active offer");
  const { applicationId: _a, ...data } = v;
  const offer = app.offer
    ? await db.offer.update({ where: { id: app.offer.id }, data: { ...data, status: "DRAFT", sentAt: null, respondedAt: null, declineReason: null } })
    : await db.offer.create({ data: { ...data, applicationId: app.id } });
  await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: app.id, action: "offer.drafted", summary: `Drafted offer for ${app.student.user.name} (${formatMoney(v.salary, v.currency)})` });
  return offer;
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
  await db.$transaction(async (tx) => {
    await tx.offer.update({ where: { id: offer.id }, data: { status: "SENT", sentAt: new Date() } });
    await transition(tx, offer.applicationId, "SELECTED", "OFFER_RELEASED", actor!.id, "Offer sent");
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
    if (offer.status === "SENT" && offer.application.stage === "OFFER_RELEASED") await transition(tx, offer.applicationId, "OFFER_RELEASED", "SELECTED", actor!.id, "Offer withdrawn by company");
    await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: offer.applicationId, action: "offer.withdrawn", summary: `Withdrew offer for ${offer.application.student.user.name}` }, tx);
  });
  if (offer.status === "SENT") await notify({ userIds: [offer.application.student.userId], type: "offer.withdrawn", title: `Offer withdrawn: ${offer.title}`, body: `${actor!.org!.name} has withdrawn their offer.`, link: "/student/offers" });
}

export async function respondToOffer(actor: Actor | null, offerId: string, accept: boolean, reason?: string) {
  const { actor: a, studentId } = requireStudent(actor);
  const offer = await db.offer.findFirst({ where: { id: offerId, application: { studentId } }, include: { application: { include: { job: true } } } });
  if (!offer) throw new NotFoundError("Offer");
  if (offer.status !== "SENT") throw new AppError("This offer is not awaiting a response");
  if (offer.expiresAt && offer.expiresAt < new Date()) throw new AppError("This offer has expired");
  await db.$transaction(async (tx) => {
    await tx.offer.update({ where: { id: offer.id }, data: { status: accept ? "ACCEPTED" : "DECLINED", respondedAt: new Date(), declineReason: accept ? null : reason?.slice(0, 1000) } });
    if (!accept) {
      await transition(tx, offer.applicationId, offer.application.stage, "WITHDRAWN", a.id, "Offer declined by candidate");
      await tx.application.update({ where: { id: offer.applicationId }, data: { withdrawnAt: new Date() } });
    }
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

export async function hireCandidate(actor: Actor | null, applicationId: string) {
  const { moveStage } = await import("./applications");
  await moveStage(actor, applicationId, "HIRED", "Marked as hired");
}
