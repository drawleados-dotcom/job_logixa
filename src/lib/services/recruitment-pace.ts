import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { ACTIVE_STAGES } from "../constants";
import { LIMITED_STAGES, STAGE_LIMIT_DAYS, stageDue, type HealthApplication } from "../recruitment-health";

/** Candidates who have been in their stage longer than its time limit, with how many days late they are. */
export async function delayedCandidates(orgId: string, now = new Date()) {
  const apps = await db.application.findMany({
    where: { job: { orgId }, stage: { in: LIMITED_STAGES } },
    select: { id: true, stage: true, customStage: true, stageChangedAt: true, interviews: { select: { round: true, status: true, scheduledAt: true } } },
  });
  return apps.flatMap((a) => {
    const late = +now - +stageDue(a.stage, a.stageChangedAt, a.interviews)!;
    return late > 0 ? [{ id: a.id, stage: a.stage, customStage: a.customStage, daysLate: Math.floor(late / 86_400_000), limitDays: STAGE_LIMIT_DAYS[a.stage]! }] : [];
  });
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
