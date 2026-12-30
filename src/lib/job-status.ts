import type { JobStatus, Prisma } from "@prisma/client";
import { endOfDay, startOfDay } from "./dates";

/**
 * When a job is open. The deadline is a day, saved as its midnight in UTC, and candidates can apply until
 * 11:59 pm in India on it. Offers ("Respond by") and drive registration follow the same rule. Every label, count and check of a deadline uses these, so they always agree.
 */
export const deadlinePassed = (deadline: Date | null | undefined, now = new Date()) => !!deadline && endOfDay(deadline) < now;
/** No deadline, or one that hasn't passed. Has its own OR: put it in an AND beside another one. */
export const beforeDeadlineWhere = (now = new Date()) => ({ OR: [{ deadline: null }, { deadline: { isSet: false } }, { deadline: { gte: startOfDay(now) } }] }) satisfies Prisma.JobWhereInput;
/** Active: published, and the deadline hasn't passed. */
export const activeJobsWhere = (now = new Date()): Prisma.JobWhereInput => ({ status: "PUBLISHED", ...beforeDeadlineWhere(now) });
/** Published, but nobody can apply any more. (Prisma's lt also matches null on MongoDB, so jobs without a deadline are left out by name.) */
export const deadlinePassedWhere = (now = new Date()): Prisma.JobWhereInput => ({ status: "PUBLISHED", deadline: { lt: startOfDay(now), not: null } });

/** A live job whose deadline is this close is "Closing Soon" (Jobs page). */
export const CLOSING_SOON_DAYS = 7;
const until = (now: Date) => new Date(+now + CLOSING_SOON_DAYS * 86_400_000);

export const closingSoonWhere = (now: Date): Prisma.JobWhereInput => ({ status: "PUBLISHED", deadline: { gte: startOfDay(now), lte: until(now) } });

/** What an employer's job shows as: Active, Closing Soon, Deadline passed, or its own status. */
export function jobBadge(job: { status: JobStatus; deadline: Date | null }, now: Date): { status: string; label?: string; variant?: "success" | "warning" | "secondary" } {
  if (job.status === "PUBLISHED") {
    if (deadlinePassed(job.deadline, now)) return { status: job.status, label: "Deadline Passed", variant: "warning" };
    if (job.deadline && job.deadline <= until(now)) return { status: job.status, label: "Closing Soon", variant: "warning" };
    return { status: job.status, label: "Active", variant: "success" };
  }
  return job.status === "DRAFT" ? { status: job.status, variant: "secondary" } : { status: job.status };
}
