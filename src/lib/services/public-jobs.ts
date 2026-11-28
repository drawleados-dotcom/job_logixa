import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { jobSearchSchema } from "../validation/job";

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
  OR: [{ deadline: null }, { deadline: { gte: new Date() } }],
});

// Only public company fields are ever selected for anonymous pages.
const orgPublic = { select: { name: true, slug: true, industry: true, companySize: true, city: true, website: true, description: true } } as const;

export async function searchPublicJobs(raw: Record<string, unknown>) {
  const f = jobSearchSchema.parse(raw);
  const and: Prisma.JobWhereInput[] = [publicJobWhere()];
  if (f.q) and.push({ OR: [{ title: { contains: f.q, mode: "insensitive" } }, { description: { contains: f.q, mode: "insensitive" } }, { org: { name: { contains: f.q, mode: "insensitive" } } }, { skills: { has: f.q } }] });
  if (f.location) and.push({ location: { contains: f.location, mode: "insensitive" } });
  if (f.company) and.push({ org: { name: { contains: f.company, mode: "insensitive" } } });
  if (f.type) and.push({ employmentType: f.type });
  if (f.mode) and.push({ workMode: f.mode });
  if (f.experience != null) and.push({ experienceMin: { lte: f.experience } });
  const where: Prisma.JobWhereInput = { AND: and };
  const orderBy: Prisma.JobOrderByWithRelationInput[] =
    f.sort === "salary" ? [{ salaryMax: { sort: "desc", nulls: "last" } }] : f.sort === "deadline" ? [{ deadline: { sort: "asc", nulls: "last" } }] : [{ publishedAt: "desc" }];
  const [items, total] = await Promise.all([
    db.job.findMany({ where, orderBy, skip: (f.page - 1) * PUBLIC_PAGE_SIZE, take: PUBLIC_PAGE_SIZE, include: { org: orgPublic } }),
    db.job.count({ where }),
  ]);
  return { items, total, page: f.page, filters: f };
}

export async function getPublicJob(id: string) {
  return db.job.findFirst({ where: { id, ...publicJobWhere() }, include: { org: orgPublic, questions: { select: { id: true } } } });
}

export async function publicHomeStats() {
  const where = publicJobWhere();
  const [jobs, companies, internships, latest, byType] = await Promise.all([
    db.job.count({ where }),
    db.organization.count({ where: { type: "COMPANY", status: "VERIFIED" } }),
    db.job.count({ where: { ...where, employmentType: "INTERNSHIP" } }),
    db.job.findMany({ where, orderBy: { publishedAt: "desc" }, take: 6, include: { org: orgPublic } }),
    db.job.groupBy({ by: ["workMode"], where, _count: true }),
  ]);
  return { jobs, companies, internships, latest, byMode: Object.fromEntries(byType.map((b) => [b.workMode, b._count])) as Record<string, number> };
}
