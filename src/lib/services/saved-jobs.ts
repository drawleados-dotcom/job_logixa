import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { assetUrl } from "../storage";
import { getSetting } from "./settings";
import { ELIGIBILITY_SELECT, jobEligibility, marketplaceWhere, recommendOn } from "./jobs";
import { skillsMatch } from "@/lib/ats/resume-skills";

/** Saved jobs per page on the Saved Opportunities page. */
export const SAVED_JOBS_PAGE_SIZE = 20;

/** What can be saved. Trainings and live projects aren't on the platform yet, so there are never any of them. */
export const SAVED_KINDS = ["job", "internship", "training", "live-project"] as const;
export type SavedKind = (typeof SAVED_KINDS)[number];
export type SavedSort = "recent" | "deadline";

type Row = { savedAt: Date; deadline: Date | null; open: boolean };
const newest = (a: Row, b: Row) => +b.savedAt - +a.savedAt;
/** What closes first, then the open ones without a deadline, then the ones that have closed. */
const closingFirst = (a: Row, b: Row) => Number(b.open) - Number(a.open)
  || (a.open ? (a.deadline ? +a.deadline : Infinity) - (b.deadline ? +b.deadline : Infinity) || 0 : 0)
  || newest(a, b);

const countKinds = (rows: { kind: SavedKind }[]) =>
  Object.fromEntries(SAVED_KINDS.map((k) => [k, rows.filter((r) => r.kind === k).length])) as Record<SavedKind, number>;

/**
 * The student's saved jobs and internships, most recently saved first unless `sort` says otherwise.
 * `open` is false once the student can no longer open the job (closed, taken down or past its deadline);
 * those stay listed so the student can see what happened to them and remove them.
 * `collection` counts everything saved, by kind; `found` counts what `q` matches, and `total` those of `kind`.
 */
export async function listSavedJobs(actor: Actor | null, opts: { page?: number; kind?: SavedKind; q?: string; sort?: SavedSort } = {}) {
  const { studentId } = requireStudent(actor);
  const [student, matching, saved] = await Promise.all([
    db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true } }),
    getSetting("aiMatching"),
    db.savedJob.findMany({
      where: { studentId },
      include: { job: { select: {
        ...ELIGIBILITY_SELECT, deadline: true,
        org: { select: { name: true, logoKey: true } },
        applications: { where: { studentId, stage: { notIn: ["WITHDRAWN", "REJECTED"] } }, select: { id: true }, take: 1 },
      } satisfies Prisma.JobSelect } },
    }),
  ]);
  const visible = new Set((await db.job.findMany({ where: { AND: [{ id: { in: saved.map((s) => s.jobId) } }, marketplaceWhere(student)] }, select: { id: true } })).map((j) => j.id));
  const all = saved.map(({ jobId, createdAt, job }) => ({
    jobId, job, savedAt: createdAt, deadline: job.deadline, open: visible.has(jobId),
    kind: (job.employmentType === "INTERNSHIP" ? "internship" : "job") as SavedKind,
  }));
  const words = (opts.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const found = all.filter(({ job }) => {
    const text = [job.title, job.org.name, job.location, ...job.skills].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const rows = (opts.kind ? found.filter((r) => r.kind === opts.kind) : found).sort(opts.sort === "deadline" ? closingFirst : newest);
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / SAVED_JOBS_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(opts.page ?? 1) || 1), pages);
  const shown = rows.slice((page - 1) * SAVED_JOBS_PAGE_SIZE, page * SAVED_JOBS_PAGE_SIZE);
  const skills = matching && shown.length ? (await recommendOn(studentId, student.skills)).skills : [];
  const items = await Promise.all(shown.map(async ({ job, ...row }) => {
    const { eligible, match, mismatch } = jobEligibility(job, student, matching);
    const bySkills = matching ? skillsMatch(job.skills, skills)?.percent : null;
    // The same rate as on the item's own page: internships go by skills first, jobs by preferences first.
    const rate = (row.kind === "internship" ? bySkills ?? match?.percent : match?.percent ?? bySkills) ?? null;
    return {
      ...row,
      title: job.title,
      company: job.org.name,
      logoUrl: await assetUrl(job.org.logoKey),
      location: job.location,
      eligible,
      /** Percent, or null when there is nothing to match on. */
      fit: rate != null && mismatch ? 0 : rate,
      /** The student's application, unless it was withdrawn or turned down. */
      applicationId: job.applications[0]?.id ?? null,
    };
  }));
  return { total, page, items, collection: countKinds(all), found: { all: found.length, ...countKinds(found) } };
}
