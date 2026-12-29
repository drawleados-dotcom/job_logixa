import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { jobSearchSchema } from "../validation/job";
import { findJobPage } from "./job-sort";
import { commonJobFilters } from "./jobs";
import { SECTORS, isSector } from "../sectors";
import { beforeDeadlineWhere } from "../job-status";

export const PUBLIC_PAGE_SIZE = 12;

/**
 * Jobs visible to anonymous visitors: published, not removed by moderation, from verified
 * companies, open to all candidates (no campus-only / college-restricted / drive roles),
 * and still accepting applications.
 */
export const publicJobWhere = (): Prisma.JobWhereInput => ({
  status: "PUBLISHED",
  moderationStatus: { not: "REMOVED" },
  driveId: null,
  collegeRestriction: "OPEN_TO_ALL",
  org: { status: "VERIFIED" },
  ...beforeDeadlineWhere(),
});

// Only public company fields are ever selected for anonymous pages.
const orgPublic = { select: { name: true, slug: true, industry: true, companySize: true, city: true, website: true, description: true } } as const;

export async function searchPublicJobs(raw: Record<string, unknown>) {
  const f = jobSearchSchema.parse(raw);
  const and: Prisma.JobWhereInput[] = [publicJobWhere()];
  if (f.q) and.push({ OR: [{ title: { contains: f.q, mode: "insensitive" } }, { description: { contains: f.q, mode: "insensitive" } }, { org: { name: { contains: f.q, mode: "insensitive" } } }, { skills: { has: f.q } }] });
  if (typeof raw.sector === "string" && isSector(raw.sector)) and.push({ org: { industry: { in: [...SECTORS[raw.sector].industries] } } });
  if (f.company) and.push({ org: { name: { contains: f.company, mode: "insensitive" } } });
  if (f.skills) {
    const skills = f.skills.split(",").map((s) => s.trim()).filter(Boolean);
    if (skills.length) and.push({ OR: skills.flatMap((s) => [{ skills: { has: s } }, { preferredSkills: { has: s } }]) });
  }
  and.push(...commonJobFilters(f));
  const where: Prisma.JobWhereInput = { AND: and };
  const [items, total] = await Promise.all([
    findJobPage(where, f.sort, (f.page - 1) * PUBLIC_PAGE_SIZE, PUBLIC_PAGE_SIZE, (a) => db.job.findMany({ ...a, include: { org: orgPublic } })),
    db.job.count({ where }),
  ]);
  return { items, total, page: f.page, filters: f };
}

/** Students hired through the platform so far. */
export const placedCount = () => db.application.count({ where: { stage: "HIRED" } });
