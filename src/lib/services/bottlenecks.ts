import { db } from "../db";
import type { Actor } from "../auth/actor";
import { HR_APPROVER_ROLES, RECRUITER_ROLES, requireOrg } from "../auth/guards";
import { AppError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { notify, orgMemberIds } from "../notify";
import { ACTIVE_STAGES, ROUND_LABEL } from "../constants";
import { stageName } from "../pipeline";
import { getStageSettings } from "./pipeline";
import { getRecruitmentSla } from "./recruitment-pace";
import { sendMessage } from "./inbox";
import { loadCompanyApplication } from "./applications";
import { detectBottlenecks, interviewerAvailability, screeningLoad, statusUpdateMessage, unansweredSince, type BottleneckApp } from "../bottlenecks";
import { businessDue } from "../recruitment-sla";
import { requireFeatureOn } from "./settings";

/** The active applications the detector looks at, in its shape. */
async function bottleneckApps(orgId: string, jobId?: string, since?: Date | null): Promise<BottleneckApp[]> {
  const [settings, apps] = await Promise.all([
    getStageSettings(orgId),
    db.application.findMany({
      where: { job: { orgId }, ...(jobId ? { jobId } : {}), ...(since ? { appliedAt: { gte: since } } : {}), stage: { in: ACTIVE_STAGES } },
      select: {
        id: true, stage: true, customStage: true, stageChangedAt: true, appliedAt: true,
        job: { select: { title: true } },
        student: { select: { user: { select: { name: true } } } },
        assignedTo: { select: { id: true, name: true } },
        interviews: { select: { id: true, round: true, status: true, scheduledAt: true, durationMinutes: true, _count: { select: { feedback: true } } } },
        offer: { select: { status: true, sentAt: true, expiresAt: true } },
        messages: { select: { fromCompany: true, createdAt: true }, orderBy: { createdAt: "asc" } },
      },
    }),
  ]);
  return apps.map((a) => ({
    id: a.id, name: a.student.user.name, jobTitle: a.job.title, stage: a.stage, stageLabel: stageName(settings, a),
    stageChangedAt: a.stageChangedAt, appliedAt: a.appliedAt, assignedTo: a.assignedTo,
    interviews: a.interviews.map(({ _count, ...i }) => ({ ...i, feedbackCount: _count.feedback })),
    offer: a.offer, messages: a.messages,
  }));
}

/** The five bottlenecks (dashboard summary and the full report), for the company or one of its jobs; `since`: only candidates who applied from then on. */
export async function bottlenecks(orgId: string, now = new Date(), jobId?: string, since?: Date | null) {
  const [sla, apps] = await Promise.all([getRecruitmentSla(orgId), bottleneckApps(orgId, jobId, since)]);
  return { sla, apps, list: detectBottlenecks(apps, sla, now) };
}

/**
 * The Hiring Bottleneck report (/company/bottlenecks): the five bottlenecks with their overdue
 * candidates, the screening queue per recruiter, who can interview in the next business days, and a
 * drafted status update for every candidate waiting to hear from the company.
 */
export async function bottleneckReport(actor: Actor | null, now = new Date(), since?: Date | null) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const [{ sla, apps, list }, members, booked] = await Promise.all([
    bottlenecks(orgId, now, undefined, since),
    db.orgMember.findMany({ where: { orgId, user: { status: "ACTIVE" } }, select: { userId: true, role: true, user: { select: { name: true } } } }),
    db.interview.findMany({
      where: { application: { job: { orgId } }, status: "SCHEDULED", scheduledAt: { gte: new Date(+now - 86_400_000), lte: new Date(+now + 14 * 86_400_000) } },
      select: { scheduledAt: true, durationMinutes: true, timezone: true, panel: { select: { userId: true } } },
    }),
  ]);
  const byId = new Map(apps.map((a) => [a.id, a]));
  const company = actor!.org!.name;
  const report = list.map((b) => ({
    ...b,
    rows: b.rows.map((r) => {
      const a = byId.get(r.id)!;
      return r.quick?.kind === "status-update"
        ? { ...r, draft: statusUpdateMessage({ candidateName: a.name, jobTitle: a.jobTitle, companyName: company, stage: a.stage, unanswered: !!unansweredSince(a.messages) }) }
        : { ...r, draft: null as string | null };
    }),
  }));
  const interviewers = members.map((m) => ({ id: m.userId, name: m.user.name }));
  const busy = booked.flatMap((i) => i.panel.map((p) => ({ userId: p.userId, start: i.scheduledAt, end: new Date(+i.scheduledAt + i.durationMinutes * 60_000) })));
  const timeZone = booked[0]?.timezone ?? "Asia/Kolkata";
  const screening = apps.filter((a) => a.stage === "NEW" || a.stage === "SCREENING");
  return {
    sla,
    bottlenecks: report,
    activeCandidates: apps.length,
    screeningLoad: screeningLoad(screening, (a) => businessDue(a.stageChangedAt, sla.screeningDays), now),
    availability: interviewerAvailability(interviewers, busy, now, { timeZone }),
    canAct: RECRUITER_ROLES.includes(actor!.memberRole!),
  };
}

// ───────── Quick actions ─────────

/** Messages the candidate about the assessment they haven't completed. */
export async function remindAssessment(actor: Actor | null, applicationId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  await requireFeatureOn("aiBottlenecks", "Hiring Bottleneck Detection");
  const app = await loadCompanyApplication(orgId, applicationId);
  if (app.stage !== "ASSESSMENT") throw new AppError("The candidate is no longer at the assessment stage");
  const first = app.student.user.name.split(/\s+/)[0];
  await sendMessage(actor, app.id, `Hi ${first},\n\nThis is a friendly reminder to complete the assessment for the ${app.job.title} role. The link and instructions are in our earlier message. Please let us know if you run into any problems.\n\n${actor!.org!.name} Recruitment Team`, [], { title: `${app.job.title}: assessment reminder` });
  await activity({ orgId, actorId: actor!.id, subjectUserId: app.student.userId, entityType: "Application", entityId: app.id, action: "sla.assessment_reminder", summary: `Reminded ${app.student.user.name} to complete the assessment` });
}

/** Reminds the evaluators of a held assessment that it is waiting for their review. */
export async function remindEvaluators(actor: Actor | null, interviewId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  await requireFeatureOn("aiBottlenecks", "Hiring Bottleneck Detection");
  const iv = await db.interview.findFirst({
    where: { id: interviewId, application: { job: { orgId } } },
    select: { id: true, round: true, applicationId: true, panel: { select: { userId: true } }, _count: { select: { feedback: true } }, application: { select: { job: { select: { title: true } }, student: { select: { user: { select: { name: true } } } } } } },
  });
  if (!iv) throw new NotFoundError("Interview");
  if (iv._count.feedback > 0) throw new AppError("This assessment has already been reviewed");
  const name = iv.application.student.user.name;
  const to = iv.panel.length ? iv.panel.map((p) => p.userId) : await orgMemberIds(orgId, RECRUITER_ROLES);
  await notify({ userIds: to.filter((id) => id !== actor!.id).length ? to.filter((id) => id !== actor!.id) : to, type: "sla.review_reminder", title: `Review pending: ${ROUND_LABEL[iv.round]} for ${name}`, body: `${name}'s ${ROUND_LABEL[iv.round].toLowerCase()} for ${iv.application.job.title} is past its SLA and waiting for your evaluation.`, link: `/company/interviews?when=feedback` });
  await activity({ orgId, actorId: actor!.id, entityType: "Application", entityId: iv.applicationId, action: "sla.review_reminder", summary: `Reminded evaluators to review ${name}'s ${ROUND_LABEL[iv.round].toLowerCase()}` });
  return to.length;
}

/** Escalates a candidate waiting for an offer approval to the company's HR managers and administrators. */
export async function escalateApproval(actor: Actor | null, applicationId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  await requireFeatureOn("aiBottlenecks", "Hiring Bottleneck Detection");
  const app = await loadCompanyApplication(orgId, applicationId);
  if (app.stage !== "SELECTED") throw new AppError("The candidate is no longer waiting for an offer approval");
  const approvers = (await orgMemberIds(orgId, HR_APPROVER_ROLES)).filter((id) => id !== actor!.id);
  if (!approvers.length) throw new AppError("There's no HR manager or administrator to escalate to besides you");
  const sla = await getRecruitmentSla(orgId);
  await notify({ userIds: approvers, type: "sla.escalation", title: `Approval overdue: ${app.student.user.name}`, body: `${actor!.name} escalated the offer approval for ${app.student.user.name} (${app.job.title}). Selected candidates should have an approved offer within ${sla.offerApprovalDays} business days.`, link: `/company/candidates/${app.id}` });
  await activity({ orgId, actorId: actor!.id, subjectUserId: app.student.userId, entityType: "Application", entityId: app.id, action: "sla.escalated", summary: `Escalated the offer approval for ${app.student.user.name}` });
  return approvers.length;
}
