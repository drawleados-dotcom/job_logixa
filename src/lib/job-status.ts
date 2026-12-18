import type { JobStatus, Prisma } from "@prisma/client";

/** A live job whose deadline is this close is "Closing Soon" (Jobs page). */
export const CLOSING_SOON_DAYS = 7;
const until = (now: Date) => new Date(+now + CLOSING_SOON_DAYS * 86_400_000);

export const closingSoonWhere = (now: Date): Prisma.JobWhereInput => ({ status: "PUBLISHED", deadline: { gte: now, lte: until(now) } });

/** What an employer's job shows as: Active, Closing Soon, Deadline passed, or its own status. */
export function jobBadge(job: { status: JobStatus; deadline: Date | null }, now: Date): { status: string; label?: string; variant?: "success" | "warning" | "secondary" } {
  if (job.status === "PUBLISHED") {
    if (job.deadline && job.deadline < now) return { status: job.status, label: "Deadline Passed", variant: "warning" };
    if (job.deadline && job.deadline <= until(now)) return { status: job.status, label: "Closing Soon", variant: "warning" };
    return { status: job.status, label: "Active", variant: "success" };
  }
  return job.status === "DRAFT" ? { status: job.status, variant: "secondary" } : { status: job.status };
}
