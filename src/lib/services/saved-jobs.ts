import { db } from "../db";
import { requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { assetUrl } from "../storage";
import { deadlinePassed } from "../job-status";

/** Saved jobs per page on the Saved Jobs page. */
export const SAVED_JOBS_PAGE_SIZE = 20;

/**
 * The student's saved jobs, most recently saved first, for the Saved Jobs page (sidebar, under My
 * Applications). `open` is false once a job is no longer published or its deadline has passed; those
 * stay listed so the student can see what happened to them and remove them.
 */
export async function listSavedJobs(actor: Actor | null, opts: { page?: number } = {}) {
  const { studentId } = requireStudent(actor);
  const total = await db.savedJob.count({ where: { studentId } });
  const pages = Math.max(1, Math.ceil(total / SAVED_JOBS_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(opts.page ?? 1) || 1), pages);
  const saved = await db.savedJob.findMany({
    where: { studentId },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * SAVED_JOBS_PAGE_SIZE,
    take: SAVED_JOBS_PAGE_SIZE,
    include: { job: { select: { title: true, location: true, status: true, deadline: true, org: { select: { name: true, logoKey: true } } } } },
  });
  const now = new Date();
  const items = await Promise.all(saved.map(async ({ jobId, createdAt, job }) => ({
    jobId,
    savedAt: createdAt,
    title: job.title,
    company: job.org.name,
    logoUrl: await assetUrl(job.org.logoKey),
    location: job.location,
    deadline: job.deadline,
    open: job.status === "PUBLISHED" && !deadlinePassed(job.deadline, now),
  })));
  return { total, page, items };
}
