import type { Prisma } from "@prisma/client";
import { db } from "../db";

type FindArgs = { where: Prisma.JobWhereInput; orderBy: Prisma.JobOrderByWithRelationInput[]; skip: number; take: number };

/**
 * One page of jobs in the requested order. "deadline" (closing soon) lists jobs that have a deadline,
 * earliest first, followed by jobs without one. MongoDB sorts nulls first, so that order is
 * assembled from two queries.
 */
export async function findJobPage<T>(where: Prisma.JobWhereInput, sort: string | undefined, skip: number, take: number, find: (a: FindArgs) => Promise<T[]>): Promise<T[]> {
  if (sort !== "deadline") {
    const orderBy: Prisma.JobOrderByWithRelationInput[] = sort === "salary" ? [{ salaryMax: "desc" }, { publishedAt: "desc" }] : [{ publishedAt: "desc" }];
    return find({ where, orderBy, skip, take });
  }
  const dated: Prisma.JobWhereInput = { AND: [where, { deadline: { not: null } }] };
  const n = await db.job.count({ where: dated });
  const first = skip < n ? await find({ where: dated, orderBy: [{ deadline: "asc" }], skip, take }) : [];
  const rest = take - first.length;
  const second = rest > 0 ? await find({ where: { AND: [where, { deadline: null }] }, orderBy: [{ publishedAt: "desc" }], skip: Math.max(0, skip - n), take: rest }) : [];
  return [...first, ...second];
}
