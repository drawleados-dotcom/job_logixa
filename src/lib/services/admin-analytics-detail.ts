import type { ApplicationStage, Prisma } from "@prisma/client";
import { subDays } from "date-fns";
import { db } from "../db";
import { requireAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { PIPELINE, STAGE_LABEL } from "../constants";
import { humanize } from "../utils";
import { bucketSeries, type Range } from "./analytics";
import type { Segment } from "./admin-analytics";
import { skillKey } from "./job-match";

/*
 * What each page under Platform Analytics shows besides its steps (analyticsReport) and the college
 * figures (collegePerformance). The same segments apply: college and batch narrow the students,
 * industry narrows the employers.
 */

const TOP = 10;

function countBy<T>(rows: T[], name: (r: T) => string) {
  const map = new Map<string, number>();
  for (const r of rows) map.set(name(r), (map.get(name(r)) ?? 0) + 1);
  return [...map].map(([name, value]) => ({ name, value }));
}
const mostFirst = (a: { value: number }, b: { value: number }) => b.value - a.value;

/** The students who registered in the range, and the students who applied most in it. */
export async function studentAnalytics(actor: Actor | null, range: Required<Range>, seg: Segment) {
  requireAdmin(actor);
  const within = { gte: range.from, lte: range.to };
  const student: Prisma.StudentProfileWhereInput = { ...(seg.college ? { collegeId: seg.college } : {}), ...(seg.batch ? { graduationYear: seg.batch } : {}) };
  const applied: Prisma.ApplicationWhereInput = { appliedAt: within, student };
  const [active, registered, applications, top] = await Promise.all([
    db.studentProfile.count({ where: { ...student, user: { lastLoginAt: { gte: subDays(new Date(), 30) } } } }),
    db.studentProfile.findMany({ where: { ...student, createdAt: within }, select: { createdAt: true, graduationYear: true, placementStatus: true, skills: true } }),
    db.application.findMany({ where: applied, select: { appliedAt: true } }),
    db.application.groupBy({ by: ["studentId"], where: applied, _count: { studentId: true }, orderBy: { _count: { studentId: "desc" } }, take: TOP }),
  ]);
  const people = await db.studentProfile.findMany({
    where: { id: { in: top.map((t) => t.studentId) } },
    select: { id: true, graduationYear: true, collegeName: true, placementStatus: true, user: { select: { name: true, email: true } }, college: { select: { name: true } } },
  });
  // Spellings of one skill ("React", "react.js") count together, once per student, under the first spelling seen.
  const label = new Map<string, string>(), skills: string[] = [];
  for (const s of registered) {
    for (const [key, name] of new Map(s.skills.map((name) => [skillKey(name), name]))) {
      if (!label.has(key)) label.set(key, name);
      skills.push(key);
    }
  }
  return {
    active,
    applications: applications.length,
    trend: bucketSeries({ registrations: registered.map((s) => s.createdAt), applications: applications.map((a) => a.appliedAt) }, range.from, range.to),
    placement: countBy(registered, (s) => humanize(s.placementStatus)),
    batches: countBy(registered, (s) => (s.graduationYear ? String(s.graduationYear) : "Not set")).sort((a, b) => a.name.localeCompare(b.name)),
    skills: countBy(skills, (k) => label.get(k)!).sort(mostFirst).slice(0, TOP),
    topApplicants: top.flatMap((t) => {
      const p = people.find((x) => x.id === t.studentId);
      return p ? [{ id: p.id, name: p.user.name, email: p.user.email, college: p.college?.name ?? p.collegeName, batch: p.graduationYear, placed: p.placementStatus === "PLACED", applications: t._count.studentId }] : [];
    }),
  };
}

/** The jobs published in the range and what they led to since, for each employer. */
export async function employerAnalytics(actor: Actor | null, range: Required<Range>, seg: Segment) {
  requireAdmin(actor);
  const within = { gte: range.from, lte: range.to, not: null };
  const org: Prisma.OrganizationWhereInput = seg.industry ? { industry: seg.industry } : {};
  const [jobs, sent] = await Promise.all([
    db.job.findMany({ where: { publishedAt: within, org }, select: { id: true, publishedAt: true, employmentType: true, org: { select: { id: true, name: true, industry: true } } } }),
    db.offer.findMany({ where: { status: { not: "DRAFT" }, sentAt: within, application: { job: { org } } }, select: { sentAt: true, status: true } }),
  ]);
  const jobIds = jobs.map((j) => j.id);
  const perJob = async (where: Prisma.ApplicationWhereInput) =>
    new Map((await db.application.groupBy({ by: ["jobId"], where: { jobId: { in: jobIds }, ...where }, _count: true })).map((r) => [r.jobId, r._count]));
  const [applications, interviewed, offered, accepted] = await Promise.all([
    perJob({}),
    perJob({ interviews: { some: {} } }),
    perJob({ offer: { is: { status: { not: "DRAFT" } } } }),
    perJob({ offer: { is: { status: "ACCEPTED" } } }),
  ]);
  const employers = new Map<string, { id: string; name: string; industry: string | null; jobs: number; applications: number; interviewed: number; offered: number; accepted: number }>();
  for (const j of jobs) {
    const e = employers.get(j.org.id) ?? { ...j.org, jobs: 0, applications: 0, interviewed: 0, offered: 0, accepted: 0 };
    e.jobs += 1;
    e.applications += applications.get(j.id) ?? 0;
    e.interviewed += interviewed.get(j.id) ?? 0;
    e.offered += offered.get(j.id) ?? 0;
    e.accepted += accepted.get(j.id) ?? 0;
    employers.set(j.org.id, e);
  }
  return {
    trend: bucketSeries({ jobs: jobs.map((j) => j.publishedAt!), offers: sent.map((o) => o.sentAt!) }, range.from, range.to),
    jobTypes: countBy(jobs, (j) => humanize(j.employmentType)).sort(mostFirst),
    offerStatus: countBy(sent, (o) => (o.status === "SENT" ? "Awaiting reply" : humanize(o.status))).sort(mostFirst),
    employers: [...employers.values()].sort((a, b) => b.offered - a.offered || b.applications - a.applications || a.name.localeCompare(b.name)),
  };
}

/** The applications sent in the range: when, where from, and the stage each is in now. */
export async function funnelAnalytics(actor: Actor | null, range: Required<Range>, seg: Segment) {
  requireAdmin(actor);
  const applications = await db.application.findMany({
    where: {
      appliedAt: { gte: range.from, lte: range.to },
      student: { ...(seg.college ? { collegeId: seg.college } : {}), ...(seg.batch ? { graduationYear: seg.batch } : {}) },
      job: seg.industry ? { org: { industry: seg.industry } } : {},
    },
    select: { appliedAt: true, stage: true, source: true },
  });
  const order = [...new Set([...PIPELINE, ...(Object.keys(STAGE_LABEL) as ApplicationStage[])])];
  return {
    trend: bucketSeries({ applications: applications.map((a) => a.appliedAt) }, range.from, range.to),
    sources: countBy(applications, (a) => humanize(a.source)).sort(mostFirst),
    stages: order.map((s) => ({ name: STAGE_LABEL[s], value: applications.filter((a) => a.stage === s).length })).filter((s) => s.value > 0),
  };
}
