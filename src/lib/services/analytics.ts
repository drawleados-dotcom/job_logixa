import type { ApplicationStage, Prisma } from "@prisma/client";
import { db } from "../db";
import { requireAdmin, requireOrg, requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { ACTIVE_STAGES, STAGE_LABEL, toStudentStage, type StudentStage } from "../constants";
import { getStageSettings } from "./pipeline";
import { NotFoundError } from "../errors";
import { pct } from "../utils";
import { format, subDays, startOfDay, startOfWeek, startOfMonth, eachDayOfInterval, eachWeekOfInterval, eachMonthOfInterval, differenceInCalendarDays } from "date-fns";
import { profileCompletion } from "./student";
import { searchJobs } from "./jobs";
import { resumeSkills } from "./resume-ats";
import { listDrivesForStudent } from "./drives";
import { listSavedJobs } from "./saved-jobs";

export type Range = { from?: Date; to?: Date };
export function parseRange(sp: { from?: string; to?: string }, defaultDays = 30): Required<Range> {
  const to = sp.to ? new Date(sp.to + "T23:59:59") : new Date();
  const from = sp.from ? new Date(sp.from + "T00:00:00") : startOfDay(subDays(to, defaultDays - 1));
  return { from: isNaN(+from) ? startOfDay(subDays(new Date(), defaultDays - 1)) : from, to: isNaN(+to) ? new Date() : to };
}

function dailySeries<T extends { date: Date }>(rows: T[], range: Required<Range>, keyFn: (r: T) => string = () => "count") {
  const days = differenceInCalendarDays(range.to, range.from) > 366 ? [] : eachDayOfInterval({ start: range.from, end: range.to });
  const map = new Map(days.map((d) => [format(d, "yyyy-MM-dd"), {} as Record<string, number>]));
  for (const r of rows) {
    const k = format(r.date, "yyyy-MM-dd");
    const bucket = map.get(k);
    if (bucket) bucket[keyFn(r)] = (bucket[keyFn(r)] ?? 0) + 1;
  }
  return [...map.entries()].map(([d, v]) => ({ date: format(new Date(d), "dd MMM"), ...v }));
}

/** Periods offered by the dashboard trend filter. */
export const TREND_RANGES = [
  { key: "7d", label: "7 days", days: 7 },
  { key: "1m", label: "1 month", days: 30 },
  { key: "3m", label: "3 months", days: 90 },
  { key: "6m", label: "6 months", days: 182 },
  { key: "12m", label: "12 months", days: 365 },
  { key: "all", label: "All", days: null },
] as const;
export type TrendRangeKey = (typeof TREND_RANGES)[number]["key"];
export function toTrendRange(v?: string): TrendRangeKey {
  return (TREND_RANGES.find((r) => r.key === v)?.key ?? "1m") as TrendRangeKey;
}

/**
 * Counts dates per bucket between from and to. Short spans are drawn per day, up to about four
 * months per week, and anything longer per month, so the chart never has hundreds of points.
 */
function bucketSeries(seriesRows: Record<string, Date[]>, from: Date, to: Date) {
  const span = differenceInCalendarDays(to, from);
  const unit = span <= 31 ? "day" : span <= 120 ? "week" : "month";
  const startOf = (d: Date) => (unit === "day" ? startOfDay(d) : unit === "week" ? startOfWeek(d, { weekStartsOn: 1 }) : startOfMonth(d));
  const starts =
    unit === "day" ? eachDayOfInterval({ start: from, end: to })
    : unit === "week" ? eachWeekOfInterval({ start: from, end: to }, { weekStartsOn: 1 })
    : eachMonthOfInterval({ start: from, end: to });
  const key = (d: Date) => format(startOf(d), "yyyy-MM-dd");
  const map = new Map(starts.map((d) => [key(d), Object.fromEntries(Object.keys(seriesRows).map((s) => [s, 0])) as Record<string, number>]));
  for (const [s, dates] of Object.entries(seriesRows)) {
    for (const d of dates) {
      const bucket = map.get(key(d));
      if (bucket) bucket[s]! += 1;
    }
  }
  const label = unit === "month" ? "MMM yy" : "dd MMM";
  return [...map.entries()].map(([d, v]) => ({ date: format(new Date(d + "T00:00:00"), label), ...v }));
}

// ───────── Student ─────────

const SIGN_INS = ["user.login", "user.demo_login", "user.invite_accepted"];
const FIRST_VISIT_MS = 12 * 60 * 60_000;

/** True from sign-up (or accepting an invite) until they sign in again, or for 12 hours if they stay signed in. */
export async function isFirstVisit(userId: string) {
  const signIns = await db.auditLog.findMany({ where: { actorId: userId, action: { in: SIGN_INS } }, orderBy: { createdAt: "asc" }, take: 2, select: { createdAt: true } });
  return signIns.length === 1 && Date.now() - signIns[0]!.createdAt.getTime() < FIRST_VISIT_MS;
}

/** "Opportunities Closing Soon" on the dashboard looks this far ahead. */
export const CLOSING_SOON_DAYS = 14;

/** Everything on the student dashboard. Each tile shows the first few; the page behind it has the rest. */
export async function studentDashboard(actor: Actor | null) {
  const { actor: a, studentId } = requireStudent(actor);
  const now = new Date();
  // The lists below all match jobs to the default resume: a new one is read once here, not by each of them.
  await resumeSkills(studentId);
  const [apps, upcoming, completion, jobs, eligible, internships, closingSoon, { drives }, saved, resumes, recent, student, firstVisit] = await Promise.all([
    db.application.findMany({
      where: { studentId },
      orderBy: { stageChangedAt: "desc" },
      select: {
        id: true, stage: true, stageChangedAt: true,
        job: { select: { title: true, org: { select: { name: true, logoKey: true } } } },
        interviews: { where: { status: "SCHEDULED", scheduledAt: { gte: now } }, select: { id: true, scheduledAt: true, timezone: true }, orderBy: { scheduledAt: "asc" } },
      },
    }),
    db.interview.findMany({ where: { application: { studentId }, status: "SCHEDULED", scheduledAt: { gte: now } }, include: { application: { include: { job: { select: { title: true, org: { select: { name: true } } } } } } }, orderBy: { scheduledAt: "asc" } }),
    profileCompletion(studentId),
    // The same lists as Find Jobs → Recommended for You and Eligible Jobs, so the counts and the order match them.
    searchJobs(actor, { view: "recommended" }),
    searchJobs(actor, { view: "eligible" }),
    searchJobs(actor, { view: "eligible", type: "INTERNSHIP" }),
    searchJobs(actor, { view: "eligible", closingWithin: CLOSING_SOON_DAYS, sort: "deadline" }),
    listDrivesForStudent(actor),
    listSavedJobs(actor),
    db.resume.findMany({ where: { studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, fileKey: true, isDefault: true, atsScore: true, createdAt: true } }),
    db.notification.findMany({ where: { userId: a.id }, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, title: true, body: true, link: true, readAt: true, createdAt: true } }),
    db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: {
      placementStatus: true, skills: true, skillDetails: true, collegeLinkStatus: true, collegeName: true, college: { select: { name: true } },
      certifications: { orderBy: { issuedOn: "desc" }, select: { id: true, name: true, issuer: true, issuedOn: true } },
      achievements: { orderBy: { date: "desc" }, select: { id: true, title: true, date: true } },
      eventRegs: { where: { certificateIssuedAt: { not: null } }, orderBy: { certificateIssuedAt: "desc" }, select: { id: true, certificateIssuedAt: true, event: { select: { title: true, org: { select: { name: true } } } } } },
      internships: { where: { status: "COMPLETED" }, orderBy: { completedAt: "desc" }, select: { id: true, title: true, companyName: true } },
    } }),
    isFirstVisit(a.id),
  ]);
  const applications = apps.map((x) => ({ ...x, studentStage: toStudentStage(x.stage, x.interviews.length > 0) }));
  // Where each application is now, in one part only, so the parts add up to the total.
  const split = { review: 0, shortlisted: 0, assessment: 0, interview: 0, interviewed: 0, selected: 0, rejected: 0, withdrawn: 0 };
  for (const x of applications) split[SPLIT[x.studentStage]]++;
  return {
    /** Greets a new student with "Welcome", everyone else with "Welcome back". */
    firstVisit,
    completion,
    total: apps.length,
    split,
    active: apps.filter((x) => ACTIVE_STAGES.includes(x.stage)).length,
    shortlisted: applications.filter((x) => ["SHORTLISTED", "ASSESSMENT", "INTERVIEW_SCHEDULED", "INTERVIEW_COMPLETED", "SELECTED", "OFFER_RECEIVED", "HIRED"].includes(x.studentStage)).length,
    applications,
    /** Applications waiting on an assessment; the employer's link is in the Inbox conversation. */
    assessments: applications.filter((x) => x.stage === "ASSESSMENT"),
    upcomingInterviews: upcoming,
    jobs,
    eligible,
    /** Internships the student can apply to, the best match first. */
    internships,
    /** Jobs and internships the student can apply to that close within CLOSING_SOON_DAYS, the first to close first. */
    closingSoon,
    /** Their college's drives that are running or still to come, the next one first. */
    drives: drives.filter((x) => x.status === "ONGOING" || (x.status === "PUBLISHED" && x.driveDate >= subDays(now, 1))).sort((x, y) => +x.driveDate - +y.driveDate),
    collegeVerified: student.collegeLinkStatus === "VERIFIED",
    saved,
    resumes,
    skills: student.skillDetails.length ? student.skillDetails : student.skills.map((name) => ({ name, level: null })),
    recent,
    /** Added by the student, or issued for an event on Logixa. */
    certificates: [
      ...student.certifications.map((c) => ({ id: c.id, title: c.name, by: c.issuer, on: c.issuedOn })),
      ...student.eventRegs.map((e) => ({ id: e.id, title: e.event.title, by: e.event.org.name as string | null, on: e.certificateIssuedAt })),
    ].sort((x, y) => +(y.on ?? 0) - +(x.on ?? 0)),
    achievements: student.achievements,
    /** Earned on Logixa: each one is a fact the platform has checked. */
    badges: [
      ...(student.placementStatus === "PLACED" ? [{ id: "placed", title: "Placed", note: "Hired through Logixa or your college" }] : []),
      ...student.internships.map((i) => ({ id: i.id, title: "Internship completed", note: `${i.title} at ${i.companyName}` })),
      ...(student.collegeLinkStatus === "VERIFIED" ? [{ id: "college", title: "College verified", note: student.college?.name ?? student.collegeName ?? "Verified by your college" }] : []),
      ...(completion.percent === 100 ? [{ id: "profile", title: "Profile complete", note: "Every section is filled in" }] : []),
    ],
  };
}

// ───────── Company ─────────

export async function companyDashboard(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const { labels } = await getStageSettings(orgId);
  const where = { job: { orgId } };
  const now = new Date();
  const [jobsByStatus, expiredJobs, total, byStage, interviewsUpcoming, interviewsCompleted, offersByStatus, offersIssued, recent, appDates] = await Promise.all([
    db.job.groupBy({ by: ["status"], where: { orgId }, _count: true }),
    // MongoDB/Prisma: lt also matches null, so jobs without a deadline must be excluded explicitly
    db.job.count({ where: { orgId, status: "PUBLISHED", deadline: { lt: now, not: null } } }),
    db.application.count({ where }),
    db.application.groupBy({ by: ["stage"], where, _count: true }),
    db.interview.count({ where: { application: where, status: "SCHEDULED", scheduledAt: { gte: now } } }),
    db.interview.count({ where: { application: where, status: "COMPLETED" } }),
    db.offer.groupBy({ by: ["status"], where: { application: where }, _count: true }),
    db.offer.count({ where: { application: where, sentAt: { not: null } } }),
    db.activity.findMany({ where: { orgId }, orderBy: { createdAt: "desc" }, take: 10, include: { actor: { select: { name: true } } } }),
    db.application.findMany({ where, select: { appliedAt: true, hiredAt: true } }),
  ]);
  const count = (s: ApplicationStage) => byStage.find((b) => b.stage === s)?._count ?? 0;
  const jobs = (s: string) => jobsByStatus.find((b) => b.status === s)?._count ?? 0;
  const offers = (s: string) => offersByStatus.find((b) => b.status === s)?._count ?? 0;
  const hires = count("HIRED");
  const shortlistedPlus = ["SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "HIRED"].reduce((n, s) => n + count(s as ApplicationStage), 0);
  // Every period is worked out here, so the chart can switch period in the browser without a reload.
  const applied = appDates.map((a) => a.appliedAt);
  const hired = appDates.flatMap((a) => (a.hiredAt ? [a.hiredAt] : []));
  const monthBack = subDays(now, 29);
  const first = applied.reduce<Date | null>((m, d) => (!m || d < m ? d : m), null);
  const trends = Object.fromEntries(TREND_RANGES.map((r) => {
    // "All" starts at the company's first application (or a month back when there is none).
    const since = startOfDay(r.days ? subDays(now, r.days - 1) : first && first < monthBack ? first : monthBack);
    return [r.key, bucketSeries({ count: applied.filter((d) => d >= since), hires: hired.filter((d) => d >= since) }, since, now)];
  })) as Record<TrendRangeKey, ReturnType<typeof bucketSeries>>;
  return {
    activeJobs: jobs("PUBLISHED") - expiredJobs, draftJobs: jobs("DRAFT"), pendingJobs: jobs("PENDING_APPROVAL"), expiredJobs, pausedJobs: jobs("PAUSED"),
    total, newApps: count("NEW"), underReview: count("SCREENING") + count("ON_HOLD"), shortlisted: count("SHORTLISTED"),
    interviews: interviewsUpcoming, interviewsCompleted,
    offersReleased: offersIssued, offersAccepted: offers("ACCEPTED"), offersDeclined: offers("DECLINED"), offersPending: offers("SENT"),
    hires,
    conversion: pct(hires, total),
    shortlistRate: pct(shortlistedPlus, total),
    offerAcceptance: pct(offers("ACCEPTED"), offers("ACCEPTED") + offers("DECLINED")),
    // In pipeline order (New Application first), not whatever order the database returns.
    pipeline: [...byStage].sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage)).map((b) => ({ name: labels[b.stage], value: b._count })),
    trends,
    recent,
  };
}

const STAGE_ORDER = Object.keys(STAGE_LABEL) as ApplicationStage[];

/** The part of the student dashboard's pie that an application is counted in. */
const SPLIT: Record<StudentStage, "review" | "shortlisted" | "assessment" | "interview" | "interviewed" | "selected" | "rejected" | "withdrawn"> = {
  SAVED: "review", APPLIED: "review", UNDER_REVIEW: "review", SHORTLISTED: "shortlisted", ASSESSMENT: "assessment",
  INTERVIEW_SCHEDULED: "interview", INTERVIEW_COMPLETED: "interviewed", SELECTED: "selected", OFFER_RECEIVED: "selected", HIRED: "selected",
  REJECTED: "rejected", WITHDRAWN: "withdrawn",
};

const REACHED: Record<string, ApplicationStage[]> = {
  screening: ["SCREENING", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "HIRED"],
  shortlisted: ["SHORTLISTED", "ASSESSMENT", "INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "HIRED"],
  interviewed: ["INTERVIEW_1", "INTERVIEW_2", "HR_INTERVIEW", "SELECTED", "OFFER_RELEASED", "HIRED"],
  selected: ["SELECTED", "OFFER_RELEASED", "HIRED"],
  offered: ["OFFER_RELEASED", "HIRED"],
  hired: ["HIRED"],
};

/** Funnel/conversion analytics for one job or the whole company, over applications submitted in `range`. */
export async function recruitmentAnalytics(actor: Actor | null, opts: { jobId?: string; range: Required<Range> }) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const { labels } = await getStageSettings(orgId);
  if (opts.jobId && !(await db.job.findFirst({ where: { id: opts.jobId, orgId } }))) throw new NotFoundError("Job");
  const where: Prisma.ApplicationWhereInput = { job: { orgId, ...(opts.jobId ? { id: opts.jobId } : {}) }, appliedAt: { gte: opts.range.from, lte: opts.range.to } };
  const apps = await db.application.findMany({
    where,
    select: { id: true, appliedAt: true, hiredAt: true, source: true, stage: true, history: { select: { toStage: true, changedById: true } }, interviews: { select: { createdById: true } } },
  });
  const reached = (k: keyof typeof REACHED) => apps.filter((a) => a.stage === "HIRED" || a.history.some((h) => REACHED[k]!.includes(h.toStage))).length;
  const total = apps.length;
  const funnel = {
    applied: total, screening: reached("screening"), shortlisted: reached("shortlisted"), interviewed: reached("interviewed"),
    selected: reached("selected"), offered: reached("offered"), hired: reached("hired"),
  };
  const hiredApps = apps.filter((a) => a.hiredAt);
  const avgTimeToHire = hiredApps.length ? Math.round(hiredApps.reduce((s, a) => s + differenceInCalendarDays(a.hiredAt!, a.appliedAt), 0) / hiredApps.length) : null;

  const actorIds = new Set<string>();
  apps.forEach((a) => { a.history.forEach((h) => h.changedById && actorIds.add(h.changedById)); a.interviews.forEach((i) => i.createdById && actorIds.add(i.createdById)); });
  const members = await db.orgMember.findMany({ where: { orgId, userId: { in: [...actorIds] } }, include: { user: { select: { id: true, name: true } } } });
  const recruiterPerformance = members.map((m) => ({
    name: m.user.name,
    actions: apps.reduce((s, a) => s + a.history.filter((h) => h.changedById === m.userId && h.toStage !== "NEW").length, 0),
    interviews: apps.reduce((s, a) => s + a.interviews.filter((i) => i.createdById === m.userId).length, 0),
    hires: apps.reduce((s, a) => s + a.history.filter((h) => h.changedById === m.userId && h.toStage === "HIRED").length, 0),
  })).sort((a, b) => b.actions - a.actions);

  return {
    total,
    funnel,
    funnelChart: [
      { name: "Applied", value: funnel.applied }, { name: "Screened", value: funnel.screening }, { name: "Shortlisted", value: funnel.shortlisted },
      { name: "Interviewed", value: funnel.interviewed }, { name: "Selected", value: funnel.selected }, { name: "Offered", value: funnel.offered }, { name: "Hired", value: funnel.hired },
    ],
    rates: {
      screening: pct(funnel.screening, total),
      shortlisting: pct(funnel.shortlisted, total),
      interview: pct(funnel.interviewed, funnel.shortlisted),
      offer: pct(funnel.offered, funnel.interviewed),
      hiring: pct(funnel.hired, funnel.offered),
      overall: pct(funnel.hired, total),
    },
    avgTimeToHire,
    byDate: dailySeries(apps.map((a) => ({ date: a.appliedAt })), opts.range),
    sources: Object.entries(apps.reduce<Record<string, number>>((m, a) => ((m[a.source] = (m[a.source] ?? 0) + 1), m), {})).map(([name, value]) => ({ name: name.replace("_", " ").toLowerCase(), value })),
    currentStages: Object.entries(apps.reduce<Record<string, number>>((m, a) => ((m[labels[a.stage]] = (m[labels[a.stage]] ?? 0) + 1), m), {})).map(([name, value]) => ({ name, value })),
    recruiterPerformance,
  };
}

export async function applicationsCsvRows(actor: Actor | null, opts: { jobId?: string; range: Required<Range> }) {
  const { orgId } = requireOrg(actor, "COMPANY");
  const { labels } = await getStageSettings(orgId);
  const apps = await db.application.findMany({
    where: { job: { orgId, ...(opts.jobId ? { id: opts.jobId } : {}) }, appliedAt: { gte: opts.range.from, lte: opts.range.to } },
    include: { job: { select: { title: true } }, student: { include: { user: { select: { name: true, email: true } }, college: { select: { name: true } } } }, assignedTo: { select: { name: true } }, offer: true },
    orderBy: { appliedAt: "asc" },
  });
  return apps.map((a) => ({
    applicationId: a.id, job: a.job.title, candidate: a.student.user.name, email: a.student.user.email, college: a.student.college?.name ?? "",
    graduationYear: a.student.graduationYear ?? "", cgpa: a.student.cgpa?.toString() ?? "", stage: labels[a.stage], source: a.source,
    rating: a.rating ?? "", tags: a.tags.join("; "), assignedTo: a.assignedTo?.name ?? "", appliedAt: a.appliedAt, hiredAt: a.hiredAt ?? "",
    offerStatus: a.offer?.status ?? "", offerSalary: a.offer?.salary ?? "",
  }));
}

// ───────── College ─────────

export async function collegeDashboard(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  const students = { collegeId: orgId, collegeLinkStatus: "VERIFIED" as const };
  const now = new Date();
  const [total, departments, eligible, placed, pending, activeDrives, internships, partners, upcomingEvents, recent] = await Promise.all([
    db.studentProfile.count({ where: students }),
    db.department.count({ where: { orgId } }),
    db.studentProfile.count({ where: { ...students, placementEligible: true } }),
    db.studentProfile.count({ where: { ...students, placementStatus: "PLACED" } }),
    db.studentProfile.count({ where: { collegeId: orgId, collegeLinkStatus: "PENDING" } }),
    db.placementDrive.count({ where: { collegeId: orgId, status: { in: ["PUBLISHED", "ONGOING"] } } }),
    db.job.count({ where: { employmentType: "INTERNSHIP", status: "PUBLISHED", org: { status: "VERIFIED" }, driveId: null, OR: [{ collegeRestriction: "OPEN_TO_ALL" }, { allowedColleges: { some: { collegeId: orgId } } }] } }),
    db.partnership.count({ where: { collegeId: orgId, stage: "ACTIVE_PARTNER" } }),
    db.event.findMany({ where: { orgId, status: "PUBLISHED", startsAt: { gte: now } }, orderBy: { startsAt: "asc" }, take: 5, include: { _count: { select: { registrations: true } } } }),
    db.activity.findMany({ where: { orgId }, orderBy: { createdAt: "desc" }, take: 8, include: { actor: { select: { name: true } } } }),
  ]);
  return { total, departments, eligible, placed, unplaced: total - placed, pending, activeDrives, internships, partners, upcomingEvents, placementPct: pct(placed, eligible), recent };
}

export async function collegeAnalytics(actor: Actor | null, f: { year?: number } = {}) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  const students = await db.studentProfile.findMany({
    where: { collegeId: orgId, collegeLinkStatus: "VERIFIED", ...(f.year ? { graduationYear: f.year } : {}) },
    select: {
      id: true, placementStatus: true, placementEligible: true, graduationYear: true, cgpa: true, activeBacklogs: true,
      department: { select: { name: true, code: true } }, course: { select: { name: true } },
      applications: { where: { stage: "HIRED" }, select: { job: { select: { employmentType: true, org: { select: { name: true } } } }, offer: { select: { salary: true, status: true } } } },
      _count: { select: { internships: true } },
    },
  });
  const group = <K extends string>(keyFn: (s: (typeof students)[number]) => K) => {
    const m = new Map<K, { total: number; placed: number; eligible: number }>();
    for (const s of students) {
      const k = keyFn(s);
      const g = m.get(k) ?? { total: 0, placed: 0, eligible: 0 };
      g.total++; if (s.placementStatus === "PLACED") g.placed++; if (s.placementEligible) g.eligible++;
      m.set(k, g);
    }
    return [...m.entries()].map(([name, g]) => ({ name, ...g, unplaced: g.total - g.placed, pct: pct(g.placed, g.eligible || g.total) })).sort((a, b) => b.total - a.total);
  };
  const hires = students.flatMap((s) => s.applications.filter((a) => a.job.employmentType !== "INTERNSHIP"));
  const packages = hires.map((h) => h.offer?.salary).filter((x): x is number => typeof x === "number");
  const companies = Object.entries(hires.reduce<Record<string, number>>((m, h) => ((m[h.job.org.name] = (m[h.job.org.name] ?? 0) + 1), m), {})).map(([name, hires]) => ({ name, hires })).sort((a, b) => b.hires - a.hires);
  const total = students.length;
  const placed = students.filter((s) => s.placementStatus === "PLACED").length;
  const eligible = students.filter((s) => s.placementEligible).length;
  return {
    total, placed, eligible, placementPct: pct(placed, eligible),
    avgPackage: packages.length ? Math.round(packages.reduce((a, b) => a + b, 0) / packages.length) : null,
    highestPackage: packages.length ? Math.max(...packages) : null,
    medianPackage: packages.length ? [...packages].sort((a, b) => a - b)[Math.floor(packages.length / 2)]! : null,
    internshipParticipation: pct(students.filter((s) => s._count.internships > 0).length, total),
    internsCount: students.filter((s) => s._count.internships > 0).length,
    byDepartment: group((s) => s.department?.code ?? "Unassigned"),
    byCourse: group((s) => s.course?.name ?? "Unassigned"),
    byYear: group((s) => String(s.graduationYear ?? "Unknown")).sort((a, b) => a.name.localeCompare(b.name)),
    companies,
    eligibilityReport: students.map((s) => ({ dept: s.department?.code ?? "", year: s.graduationYear, eligible: s.placementEligible, cgpa: s.cgpa ? Number(s.cgpa) : null, backlogs: s.activeBacklogs })),
  };
}

export async function collegeStudentsCsvRows(actor: Actor | null) {
  const { orgId } = requireOrg(actor, "COLLEGE");
  const rows = await db.studentProfile.findMany({
    where: { collegeId: orgId, collegeLinkStatus: "VERIFIED" },
    include: { user: { select: { name: true, email: true } }, department: true, course: true, applications: { where: { stage: "HIRED" }, include: { job: { include: { org: true } }, offer: true } } },
    orderBy: [{ department: { code: "asc" } }, { user: { name: "asc" } }],
  });
  return rows.map((s) => ({
    name: s.user.name, email: s.user.email, rollNumber: s.rollNumber ?? "", department: s.department?.code ?? "", course: s.course?.name ?? "",
    graduationYear: s.graduationYear ?? "", cgpa: s.cgpa?.toString() ?? "", backlogs: s.activeBacklogs, eligible: s.placementEligible ? "yes" : "no",
    placementStatus: s.placementStatus, placedAt: s.applications.map((a) => a.job.org.name).join("; "), package: s.applications.map((a) => a.offer?.salary ?? "").join("; "),
  }));
}

// ───────── Admin ─────────

export async function platformAnalytics(actor: Actor | null, range: Required<Range>) {
  requireAdmin(actor);
  const [usersByRole, orgsByType, jobsByStatus, appsByStage, signups, applications, openTickets, hires] = await Promise.all([
    db.user.groupBy({ by: ["role", "status"], _count: true }),
    db.organization.groupBy({ by: ["type", "status"], _count: true }),
    db.job.groupBy({ by: ["status"], _count: true }),
    db.application.groupBy({ by: ["stage"], _count: true }),
    db.user.findMany({ where: { createdAt: { gte: range.from, lte: range.to } }, select: { createdAt: true, role: true } }),
    db.application.findMany({ where: { appliedAt: { gte: range.from, lte: range.to } }, select: { appliedAt: true } }),
    db.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    db.application.count({ where: { stage: "HIRED" } }),
  ]);
  const sum = (rows: { _count: number }[]) => rows.reduce((s, r) => s + r._count, 0);
  return {
    users: sum(usersByRole),
    students: sum(usersByRole.filter((r) => r.role === "STUDENT")),
    companies: sum(orgsByType.filter((r) => r.type === "COMPANY")),
    colleges: sum(orgsByType.filter((r) => r.type === "COLLEGE")),
    pendingOrgs: sum(orgsByType.filter((r) => r.status === "PENDING")),
    jobs: sum(jobsByStatus), liveJobs: jobsByStatus.find((j) => j.status === "PUBLISHED")?._count ?? 0,
    applications: sum(appsByStage), hires, openTickets,
    usersByRole: ["STUDENT", "COMPANY", "COLLEGE", "SUPER_ADMIN"].map((r) => ({ name: r.replace("_", " ").toLowerCase(), value: sum(usersByRole.filter((x) => x.role === r)) })),
    orgStatus: ["PENDING", "VERIFIED", "SUSPENDED", "REJECTED"].map((s) => ({ name: s.toLowerCase(), company: sum(orgsByType.filter((o) => o.type === "COMPANY" && o.status === s)), college: sum(orgsByType.filter((o) => o.type === "COLLEGE" && o.status === s)) })),
    appsByStage: appsByStage.map((a) => ({ name: STAGE_LABEL[a.stage], value: a._count })),
    signups: dailySeries(signups.map((s) => ({ date: s.createdAt, role: s.role })), range, (r) => r.role.toLowerCase()),
    applicationsTrend: dailySeries(applications.map((a) => ({ date: a.appliedAt })), range),
  };
}

// ───────── Admin reports (CSV / Excel) ─────────

export const ADMIN_REPORTS = ["users", "organizations", "applications", "placements"] as const;

export async function adminReportRows(actor: Actor | null, report: (typeof ADMIN_REPORTS)[number], range: Required<Range>) {
  requireAdmin(actor);
  const created = { gte: range.from, lte: range.to };
  if (report === "users") {
    const users = await db.user.findMany({ where: { createdAt: created }, orderBy: { createdAt: "asc" }, include: { memberships: { include: { org: { select: { name: true } } } } } });
    return users.map((u) => ({ name: u.name, email: u.email, role: u.role, status: u.status, organization: u.memberships[0]?.org.name ?? "", emailVerified: u.emailVerifiedAt ? "yes" : "no", mobileVerified: u.phoneVerifiedAt ? "yes" : "no", twoFactor: u.mfaEnabledAt ? "on" : "off", registered: u.createdAt, lastLogin: u.lastLoginAt ?? "" }));
  }
  if (report === "organizations") {
    const orgs = await db.organization.findMany({ where: { createdAt: created }, orderBy: { createdAt: "asc" }, include: { _count: { select: { members: true, jobs: true, students: true, drives: true } } } });
    return orgs.map((o) => ({ name: o.name, type: o.type, status: o.status, city: o.city ?? "", state: o.state ?? "", registrationId: o.registrationId ?? "", members: o._count.members, jobs: o._count.jobs, students: o._count.students, drives: o._count.drives, registered: o.createdAt, verified: o.verifiedAt ?? "" }));
  }
  if (report === "applications") {
    const apps = await db.application.findMany({ where: { appliedAt: created }, orderBy: { appliedAt: "asc" }, include: { job: { select: { title: true, employmentType: true, org: { select: { name: true } } } }, student: { select: { graduationYear: true, user: { select: { name: true } }, college: { select: { name: true } } } }, offer: { select: { status: true } } } });
    return apps.map((a) => ({ applicationId: a.id, company: a.job.org.name, job: a.job.title, type: a.job.employmentType, candidate: a.student.user.name, college: a.student.college?.name ?? "", batch: a.student.graduationYear ?? "", stage: STAGE_LABEL[a.stage], source: a.source, offerStatus: a.offer?.status ?? "", applied: a.appliedAt, joined: a.hiredAt ?? "" }));
  }
  const offers = await db.offer.findMany({
    where: { sentAt: created },
    orderBy: { sentAt: "asc" },
    include: { application: { include: { job: { select: { title: true, employmentType: true, org: { select: { name: true } } } }, student: { select: { graduationYear: true, user: { select: { name: true } }, college: { select: { name: true } }, department: { select: { code: true } } } } } } },
  });
  return offers.map((o) => ({
    student: o.application.student.user.name, college: o.application.student.college?.name ?? "", department: o.application.student.department?.code ?? "", batch: o.application.student.graduationYear ?? "",
    company: o.application.job.org.name, role: o.application.job.title, type: o.application.job.employmentType, salary: o.salary, currency: o.currency,
    offerStatus: o.status, offered: o.sentAt ?? "", responded: o.respondedAt ?? "", joined: o.joinedAt ?? "", placementVerified: o.application.placementVerifiedAt ?? "",
  }));
}
