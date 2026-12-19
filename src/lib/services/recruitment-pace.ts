import type { ApplicationStage, InterviewRound, Prisma } from "@prisma/client";
import type { Actor } from "../auth/actor";
import { db } from "../db";
import { ACTIVE_STAGES } from "../constants";
import { RECRUITER_ROLES } from "../permissions";
import { LIMITED_STAGES, stageDue, type HealthApplication } from "../recruitment-health";
import { businessDaysBetween, slaOf, stageSlaDays, type RecruitmentSla } from "../recruitment-sla";

/** The company's Recruitment SLAs (Settings → Recruitment SLAs), with the defaults for any it hasn't set. */
export async function getRecruitmentSla(orgId: string): Promise<RecruitmentSla> {
  const org = await db.organization.findUnique({ where: { id: orgId }, select: { recruitmentSla: true } });
  return slaOf(org?.recruitmentSla);
}

/** Candidates who have been in their stage longer than its SLA, with how many business days late they are. */
export async function delayedCandidates(orgId: string, now = new Date(), sla?: RecruitmentSla) {
  const [limits, apps] = await Promise.all([
    sla ?? getRecruitmentSla(orgId),
    db.application.findMany({
      where: { job: { orgId }, stage: { in: LIMITED_STAGES } },
      select: { id: true, stage: true, customStage: true, stageChangedAt: true, interviews: { select: { round: true, status: true, scheduledAt: true } } },
    }),
  ]);
  return apps.flatMap((a) => {
    const due = stageDue(a.stage, a.stageChangedAt, a.interviews, limits)!;
    return +now > +due ? [{ id: a.id, stage: a.stage, customStage: a.customStage, daysLate: businessDaysBetween(due, now), limitDays: stageSlaDays(a.stage, limits)! }] : [];
  });
}

/** The interview stages a candidate can be moved into, and the round each one stands for. */
const STAGE_ROUND = { INTERVIEW_1: "ROUND_1", INTERVIEW_2: "ROUND_2", HR_INTERVIEW: "HR" } as const satisfies Partial<Record<ApplicationStage, InterviewRound>>;
export const interviewRoundFor = (stage: ApplicationStage) => STAGE_ROUND[stage as keyof typeof STAGE_ROUND];

/**
 * Candidates moved to an interview stage whose interview has no time yet. One already held needs
 * a decision, not a time; after a cancelled one or a no-show the candidate needs a new time.
 */
export const needsInterviewTimeWhere = (orgId: string): Prisma.ApplicationWhereInput => ({
  job: { orgId },
  customStage: null,
  OR: Object.entries(STAGE_ROUND).map(([stage, round]) => ({ stage: stage as ApplicationStage, interviews: { none: { round, status: { in: ["SCHEDULED", "COMPLETED"] } } } })),
});

/** How many interviews the recruiter still has to schedule (the sidebar's Interviews); 0 for anyone who can't schedule them. */
export async function interviewsToScheduleCount(actor: Actor): Promise<number> {
  if (actor.role !== "COMPANY" || !actor.org || !actor.memberRole || !RECRUITER_ROLES.includes(actor.memberRole)) return 0;
  return db.application.count({ where: needsInterviewTimeWhere(actor.org.id) });
}

/** Interviews that have taken place, for candidates still in progress, with no feedback from anyone yet. */
export const scorecardsDueWhere = (orgId: string, now = new Date()): Prisma.InterviewWhereInput => ({
  application: { job: { orgId }, stage: { in: ACTIVE_STAGES } },
  scheduledAt: { lt: now },
  status: { in: ["SCHEDULED", "COMPLETED"] },
  feedback: { none: {} },
});

/** What the health score is worked out from: everyone in progress, and anyone who moved since `since` (null: everyone). */
export async function healthApplications(orgId: string, since: Date | null): Promise<HealthApplication[]> {
  return db.application.findMany({
    where: { job: { orgId }, ...(since ? { OR: [{ stage: { in: ACTIVE_STAGES } }, { stageChangedAt: { gte: since } }] } : {}) },
    select: {
      stage: true, stageChangedAt: true,
      history: { select: { toStage: true, createdAt: true }, orderBy: { createdAt: "asc" } },
      messages: { select: { fromCompany: true, createdAt: true }, orderBy: { createdAt: "asc" } },
      interviews: { select: { round: true, status: true, scheduledAt: true, durationMinutes: true, updatedAt: true, events: { where: { action: "COMPLETED" }, select: { action: true, createdAt: true }, orderBy: { createdAt: "asc" } } } },
      offer: { select: { status: true, sentAt: true, expiresAt: true, respondedAt: true } },
    },
  });
}
