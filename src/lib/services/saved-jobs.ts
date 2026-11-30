import { db } from "../db";
import { requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { assetUrl } from "../storage";

/** How many saved jobs the header popup lists; the rest are on Find Jobs (?saved=1). */
export const SAVED_JOBS_PREVIEW = 20;

/**
 * The student's saved jobs, most recently saved first, for the saved-jobs popup in the header.
 * `open` is false once a job is no longer published or its deadline has passed.
 */
export async function listSavedJobs(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  const [saved, total] = await Promise.all([
    db.savedJob.findMany({
      where: { studentId },
      orderBy: { createdAt: "desc" },
      take: SAVED_JOBS_PREVIEW,
      include: { job: { select: { title: true, location: true, status: true, deadline: true, org: { select: { name: true, logoKey: true } } } } },
    }),
    db.savedJob.count({ where: { studentId } }),
  ]);
  const now = new Date();
  const items = await Promise.all(saved.map(async ({ jobId, createdAt, job }) => ({
    jobId,
    savedAt: createdAt,
    title: job.title,
    company: job.org.name,
    logoUrl: await assetUrl(job.org.logoKey),
    location: job.location,
    deadline: job.deadline,
    open: job.status === "PUBLISHED" && (!job.deadline || job.deadline >= now),
  })));
  return { total, items };
}
