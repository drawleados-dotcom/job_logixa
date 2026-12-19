import type { Prisma } from "@prisma/client";
import { subDays } from "date-fns";
import { db } from "../db";
import { requireAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { pct } from "../utils";
import type { Range } from "./analytics";

export type Segment = { college?: string; batch?: number; industry?: string };

/**
 * The analytics behind Platform Analytics: what started in `range`, and how far it has come since.
 * College and batch narrow the students, industry narrows the employers.
 */
export async function analyticsReport(actor: Actor | null, range: Required<Range>, seg: Segment) {
  requireAdmin(actor);
  const within = { gte: range.from, lte: range.to };
  const student: Prisma.StudentProfileWhereInput = { ...(seg.college ? { collegeId: seg.college } : {}), ...(seg.batch ? { graduationYear: seg.batch } : {}) };
  const job: Prisma.JobWhereInput = seg.industry ? { org: { industry: seg.industry } } : {};
  const application: Prisma.ApplicationWhereInput = { student, job };
  const cohort: Prisma.ApplicationWhereInput = { ...application, appliedAt: within };
  const jobs: Prisma.JobWhereInput = { ...job, publishedAt: { ...within, not: null } };
  const [registered, active, applicants, published, withApplicants, withInterviews, withOffers, offers, applied, interviewed, offered, accepted, verified, activeUsers] = await Promise.all([
    db.studentProfile.count({ where: { ...student, createdAt: within } }),
    db.studentProfile.count({ where: { ...student, createdAt: within, user: { onboardedAt: { not: null } } } }),
    db.studentProfile.count({ where: { ...student, createdAt: within, applications: { some: { job } } } }),
    db.job.count({ where: jobs }),
    db.job.count({ where: { ...jobs, applications: { some: { student } } } }),
    db.job.count({ where: { ...jobs, applications: { some: { student, interviews: { some: {} } } } } }),
    db.job.count({ where: { ...jobs, applications: { some: { student, offer: { is: { status: { not: "DRAFT" } } } } } } }),
    db.offer.count({ where: { status: { not: "DRAFT" }, sentAt: { ...within, not: null }, application } }),
    db.application.count({ where: cohort }),
    db.application.count({ where: { ...cohort, interviews: { some: {} } } }),
    db.application.count({ where: { ...cohort, offer: { is: { status: { not: "DRAFT" } } } } }),
    db.application.count({ where: { ...cohort, offer: { is: { status: "ACCEPTED" } } } }),
    db.application.count({ where: { ...cohort, placementVerifiedAt: { not: null } } }),
    db.user.count({ where: { lastLoginAt: { gte: subDays(new Date(), 30) } } }),
  ]);
  return {
    activeUsers,
    students: [{ name: "Registered", value: registered }, { name: "Profile completed", value: active }, { name: "Applied to a job", value: applicants }],
    employers: { jobs: published, offers, steps: [{ name: "Jobs published", value: published }, { name: "With applicants", value: withApplicants }, { name: "With interviews", value: withInterviews }, { name: "With offers", value: withOffers }] },
    funnel: [{ name: "Applications", value: applied }, { name: "Interviewed", value: interviewed }, { name: "Offered", value: offered }, { name: "Accepted", value: accepted }, { name: "Confirmed by college", value: verified }],
  };
}

/** Each verified college: its students, who registered for drives held in the range, and how many are placed. */
export async function collegePerformance(actor: Actor | null, range: Required<Range>, seg: Segment) {
  requireAdmin(actor);
  const batch: Prisma.StudentProfileWhereInput = seg.batch ? { graduationYear: seg.batch } : {};
  const colleges = await db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED", ...(seg.college ? { id: seg.college } : {}) }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const ids = colleges.map((c) => c.id);
  const own: Prisma.StudentProfileWhereInput = { ...batch, collegeId: { in: ids }, collegeLinkStatus: "VERIFIED" };
  const [students, placed, drives] = await Promise.all([
    db.studentProfile.groupBy({ by: ["collegeId"], where: own, _count: true }),
    db.studentProfile.groupBy({ by: ["collegeId"], where: { ...own, placementStatus: "PLACED" }, _count: true }),
    db.placementDrive.findMany({ where: { collegeId: { in: ids }, status: { in: ["PUBLISHED", "ONGOING", "COMPLETED"] }, driveDate: { gte: range.from, lte: range.to } }, select: { collegeId: true, _count: { select: { registrations: seg.batch ? { where: { student: batch } } : true } } } }),
  ]);
  return colleges.map((c) => {
    const n = students.find((r) => r.collegeId === c.id)?._count ?? 0, p = placed.find((r) => r.collegeId === c.id)?._count ?? 0;
    const own = drives.filter((d) => d.collegeId === c.id);
    return { id: c.id, name: c.name, students: n, drives: own.length, registrations: own.reduce((s, d) => s + d._count.registrations, 0), placed: p, rate: pct(p, n) };
  }).sort((a, b) => b.rate - a.rate || b.students - a.students);
}
