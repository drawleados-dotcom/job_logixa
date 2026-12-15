import type { Job, JobStatus, Prisma, StudentProfile } from "@prisma/client";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { audit, activity } from "../audit";
import { notify } from "../notify";
import { requireOrg, requireStudent, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { jobSchema, jobSearchSchema, type JobInput, type JobSearch } from "../validation/job";
import { getSetting } from "./settings";
import { assertRequisitionAvailable, reserveRequisitionId } from "./requisition";
import { findJobPage } from "./job-sort";
import { hasPreferences, isRemote, preferenceMatch, preferencesWhere } from "./job-match";
import { PERIOD_FACTOR } from "./placement-policy";

export const JOB_PAGE_SIZE = 12;
/** "Best match" ranks this many of the newest matching jobs (scores are computed here, not in the database). */
const MATCH_POOL = 500;

async function assertDriveAccess(companyId: string, driveId?: string | null) {
  if (!driveId) return null;
  const dc = await db.driveCompany.findFirst({ where: { driveId, companyId, status: "ACCEPTED" }, include: { drive: true } });
  if (!dc) throw new ForbiddenError("Your company has not accepted this placement drive");
  if (dc.drive.status === "CANCELLED" || dc.drive.status === "COMPLETED") throw new AppError("This drive is no longer active");
  return dc.drive;
}

function jobData(v: ReturnType<typeof jobSchema.parse>) {
  const { allowedCollegeIds: _a, questions: _q, driveId: _d, requisitionAuto: _r, ...rest } = v;
  return rest;
}

export async function createJob(actor: Actor | null, input: JobInput, opts: { publish?: boolean } = {}) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = jobSchema.parse(input);
  const drive = await assertDriveAccess(orgId, v.driveId);
  // Auto Requisition ID (e.g. DO-2026-001): reserved here so two recruiters never get the same number
  if (v.requisitionAuto || !v.requisitionId) v.requisitionId = await reserveRequisitionId(orgId);
  else await assertRequisitionAvailable(orgId, v.requisitionId);
  const job = await db.$transaction(async (tx) => {
    const j = await tx.job.create({
      data: {
        ...jobData(v),
        orgId,
        createdById: actor!.id,
        driveId: drive?.id ?? null,
        collegeRestriction: drive ? "SELECTED_COLLEGES" : v.collegeRestriction,
        questions: { create: v.questions.map((q, i) => ({ ...q, sortOrder: i })) },
        allowedColleges: { create: (drive ? [drive.collegeId] : v.collegeRestriction === "SELECTED_COLLEGES" ? v.allowedCollegeIds : []).map((collegeId) => ({ collegeId })) },
      },
    });
    await activity({ orgId, actorId: actor!.id, entityType: "Job", entityId: j.id, action: "job.created", summary: `Created job "${j.title}"` }, tx);
    return j;
  });
  if (opts.publish) await setJobStatus(actor, job.id, "PUBLISHED");
  return job;
}

export async function updateJob(actor: Actor | null, jobId: string, input: JobInput) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const job = await db.job.findFirst({ where: { id: jobId, orgId } });
  if (!job) throw new NotFoundError("Job");
  if (job.status === "CLOSED" || job.status === "ARCHIVED") throw new AppError("Closed jobs cannot be edited. Duplicate it instead.");
  const v = jobSchema.parse(input);
  // Only an ID that is being changed is checked, so older jobs that already share an ID can still be edited
  if ((v.requisitionId ?? "").trim().toUpperCase() !== (job.requisitionId ?? "").trim().toUpperCase()) await assertRequisitionAvailable(orgId, v.requisitionId, jobId);
  const drive = await assertDriveAccess(orgId, v.driveId);
  const hasApplicants = await db.application.count({ where: { jobId } });
  await db.$transaction(async (tx) => {
    await tx.job.update({ where: { id: jobId }, data: { ...jobData(v), driveId: drive?.id ?? null, collegeRestriction: drive ? "SELECTED_COLLEGES" : v.collegeRestriction } });
    // Screening questions are frozen once candidates have answered them
    if (!hasApplicants) {
      await tx.screeningQuestion.deleteMany({ where: { jobId } });
      await tx.screeningQuestion.createMany({ data: v.questions.map((q, i) => ({ ...q, jobId, sortOrder: i })) });
    }
    await tx.jobCollege.deleteMany({ where: { jobId } });
    const colleges = drive ? [drive.collegeId] : v.collegeRestriction === "SELECTED_COLLEGES" ? v.allowedCollegeIds : [];
    if (colleges.length) await tx.jobCollege.createMany({ data: colleges.map((collegeId) => ({ jobId, collegeId })) });
    await activity({ orgId, actorId: actor!.id, entityType: "Job", entityId: jobId, action: "job.updated", summary: `Updated job "${v.title}"` }, tx);
  });
  return { questionsLocked: hasApplicants > 0 };
}

/** Status changes a company can make. Publishing a draft goes through PENDING_APPROVAL when job approval is required. */
const ALLOWED: Record<JobStatus, JobStatus[]> = {
  DRAFT: ["PUBLISHED"],
  PENDING_APPROVAL: ["DRAFT"], // withdraw the submission
  PUBLISHED: ["PAUSED", "CLOSED"],
  PAUSED: ["PUBLISHED", "CLOSED"],
  CLOSED: ["ARCHIVED"],
  ARCHIVED: [],
};
const VERB: Record<JobStatus, string> = { DRAFT: "Withdrew submission of", PENDING_APPROVAL: "Submitted for approval", PUBLISHED: "Published", PAUSED: "Paused", CLOSED: "Closed", ARCHIVED: "Archived" };

export async function setJobStatus(actor: Actor | null, jobId: string, requested: JobStatus) {
  const requireVerified = requested === "PUBLISHED" && (await getSetting("requireOrgVerification"));
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES, verified: !!requireVerified });
  const job = await db.job.findFirst({ where: { id: jobId, orgId } });
  if (!job) throw new NotFoundError("Job");
  if (!ALLOWED[job.status].includes(requested)) throw new AppError(`Cannot change a ${humanStatus(job.status)} job to ${humanStatus(requested)}`);
  if (requested === "PUBLISHED" && job.moderationStatus === "REMOVED") throw new ForbiddenError("This job was removed by moderation and cannot be published");
  if (requested === "PUBLISHED" && job.deadline && job.deadline < new Date()) throw new AppError("Set a future application deadline before publishing");
  // First publication needs platform approval when the setting is on (re-publishing a paused job does not)
  const status: JobStatus = requested === "PUBLISHED" && job.status === "DRAFT" && (await getSetting("requireJobApproval")) ? "PENDING_APPROVAL" : requested;
  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.job.update({
      where: { id: jobId },
      data: {
        status,
        publishedAt: status === "PUBLISHED" && !job.publishedAt ? now : undefined,
        closedAt: status === "CLOSED" ? now : undefined,
        archivedAt: status === "ARCHIVED" ? now : undefined,
        submittedAt: status === "PENDING_APPROVAL" ? now : undefined,
        approvalNote: status === "PENDING_APPROVAL" ? null : undefined,
      },
    });
    await activity({ orgId, actorId: actor!.id, entityType: "Job", entityId: jobId, action: `job.${status.toLowerCase()}`, summary: `${VERB[status]} job "${job.title}"` }, tx);
  });
  if (status === "PENDING_APPROVAL") {
    const admins = await db.user.findMany({ where: { role: { in: ["SUPER_ADMIN", "PLATFORM_ADMIN"] }, status: "ACTIVE" }, select: { id: true } });
    await notify({ userIds: admins.map((a) => a.id), type: "job.submitted", title: `Job awaiting approval: ${job.title}`, body: `${actor!.org!.name} submitted a job for review.`, link: "/admin/jobs?status=PENDING_APPROVAL", email: false });
  }
  if (status === "PUBLISHED" && !job.publishedAt) await announceDriveJob(jobId, actor!.org!.name);
  return { status };
}

const humanStatus = (s: JobStatus) => s.toLowerCase().replace("_", " ");

/** Tells a drive's registered students about a newly published role. */
export async function announceDriveJob(jobId: string, companyName: string) {
  const job = await db.job.findUniqueOrThrow({ where: { id: jobId }, include: { drive: { include: { registrations: { select: { student: { select: { userId: true } } } } } } } });
  if (!job.drive) return;
  await notify({
    userIds: job.drive.registrations.map((r) => r.student.userId),
    type: "drive.job_added",
    title: `New role in ${job.drive.title}`,
    body: `${companyName} posted "${job.title}". Apply from the drive page.`,
    link: `/student/drives/${job.drive.id}`,
  });
}

export async function duplicateJob(actor: Actor | null, jobId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const job = await db.job.findFirst({ where: { id: jobId, orgId }, include: { questions: true, allowedColleges: true } });
  if (!job) throw new NotFoundError("Job");
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, closedAt: _cl, status: _s, moderationStatus: _m, moderationNote: _mn, minCgpa, orgId: _o, createdById: _cb,
    approvalNote: _an, submittedAt: _sa, archivedAt: _aa, ...rest } = job;
  const copy = await db.job.create({
    data: {
      ...rest,
      minCgpa: minCgpa ?? undefined,
      title: `${job.title} (Copy)`,
      orgId,
      createdById: actor!.id,
      status: "DRAFT",
      deadline: null,
      questions: { create: job.questions.map((q) => ({ question: q.question, required: q.required, sortOrder: q.sortOrder })) },
      allowedColleges: { create: job.allowedColleges.map((c) => ({ collegeId: c.collegeId })) },
    },
  });
  return copy;
}

export async function deleteDraftJob(actor: Actor | null, jobId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const job = await db.job.findFirst({ where: { id: jobId, orgId } });
  if (!job) throw new NotFoundError("Job");
  if (job.status !== "DRAFT") throw new AppError("Only draft jobs can be deleted. Close published jobs instead.");
  await db.job.delete({ where: { id: jobId } });
  await audit({ actorId: actor!.id, orgId, action: "job.deleted", entityType: "Job", entityId: jobId, meta: { title: job.title } });
}

// ───────── Student marketplace ─────────

/** Jobs a given student is allowed to see in the open marketplace. */
export function marketplaceWhere(student: Pick<StudentProfile, "collegeId" | "collegeLinkStatus">): Prisma.JobWhereInput {
  const verifiedCollege = student.collegeLinkStatus === "VERIFIED" ? student.collegeId : null;
  return {
    status: "PUBLISHED",
    moderationStatus: { not: "REMOVED" },
    driveId: null,
    org: { status: "VERIFIED" },
    OR: [{ deadline: null }, { deadline: { gte: new Date() } }],
    AND: [
      {
        OR: [
          { collegeRestriction: "OPEN_TO_ALL" },
          ...(verifiedCollege ? [{ collegeRestriction: "SELECTED_COLLEGES" as const, allowedColleges: { some: { collegeId: verifiedCollege } } }] : []),
          ...(!verifiedCollege ? [{ collegeRestriction: "NO_COLLEGE_APPLICANTS" as const }] : []),
          // Internships a student's college explicitly shared with them
          ...(verifiedCollege ? [{ employmentType: "INTERNSHIP" as const, shares: { some: { collegeId: verifiedCollege } } }] : []),
        ],
      },
    ],
  };
}

export type EligibilityStudent = Pick<StudentProfile, "cgpa" | "graduationYear" | "activeBacklogs" | "departmentId" | "collegeId" | "collegeLinkStatus" | "placementEligible" | "totalExperienceYears" | "degree" | "branch"> & { department?: { name: string; code: string } | null };

/** "CSE, ECE +2": the first two names, so a long list stays short on a job tile. */
const shortList = (names: string[]) => names.slice(0, 2).join(", ") + (names.length > 2 ? ` +${names.length - 2}` : "");

/** `reasons`: why the student can't apply, in full; `brief`: the same reasons, in the same order, in a few words for job tiles. */
export function checkEligibility(job: Pick<Job, "minCgpa" | "graduationYears" | "eligibleDepartments" | "maxBacklogs" | "experienceMin" | "eligibleDegrees">, s: EligibilityStudent) {
  const reasons: string[] = [];
  const brief: string[] = [];
  const add = (reason: string, short: string) => { reasons.push(reason); brief.push(short); };
  if (job.eligibleDegrees?.length && (!s.degree || !job.eligibleDegrees.some((d) => d.toLowerCase() === s.degree!.toLowerCase()))) add(`Degree must be ${job.eligibleDegrees.join(" / ")}`, `${shortList(job.eligibleDegrees)} only`);
  if (job.minCgpa != null && (s.cgpa == null || Number(s.cgpa) < Number(job.minCgpa))) add(`Minimum CGPA ${job.minCgpa}`, `Min CGPA ${job.minCgpa}`);
  if (job.graduationYears.length && (!s.graduationYear || !job.graduationYears.includes(s.graduationYear))) add(`Graduation year must be ${job.graduationYears.join("/")}`, `${shortList(job.graduationYears.map(String))} batch only`);
  if (job.maxBacklogs != null && s.activeBacklogs > job.maxBacklogs) add(`Max ${job.maxBacklogs} active backlogs`, job.maxBacklogs === 0 ? "No backlogs allowed" : `Max ${job.maxBacklogs} backlogs`);
  if (job.eligibleDepartments.length) {
    const dept = s.department;
    const names = [dept?.name, dept?.code, s.branch].filter(Boolean).map((x) => x!.toLowerCase());
    const match = names.length > 0 && job.eligibleDepartments.some((d) => names.includes(d.toLowerCase()));
    if (!match) add(`Open to ${job.eligibleDepartments.join(", ")} only`, `${shortList(job.eligibleDepartments)} only`);
  }
  if (job.experienceMin > Number(s.totalExperienceYears ?? 0)) add(`Requires ${job.experienceMin}+ years experience`, `${job.experienceMin}+ yrs experience`);
  return { eligible: reasons.length === 0, reasons, brief };
}

export async function searchJobs(actor: Actor | null, raw: Record<string, unknown>) {
  const { studentId } = requireStudent(actor);
  const f = jobSearchSchema.parse(raw);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true } });
  const prefs = hasPreferences(student);
  // Without preferences there is nothing to recommend on, so "recommended" shows all jobs.
  const view = f.view === "recommended" && !prefs ? "all" : f.view ?? "all";
  const mine = view === "applied" || view === "withdrawn";
  const filters: Prisma.JobWhereInput[] = [];
  if (f.q) filters.push({ OR: [{ title: { contains: f.q, mode: "insensitive" } }, { description: { contains: f.q, mode: "insensitive" } }, { org: { name: { contains: f.q, mode: "insensitive" } } }, { skills: { has: f.q } }] });
  if (f.company) filters.push({ org: { name: { contains: f.company, mode: "insensitive" } } });
  if (f.department) filters.push({ department: { contains: f.department, mode: "insensitive" } });
  if (f.skills) {
    const skills = f.skills.split(",").map((s) => s.trim()).filter(Boolean);
    if (skills.length) filters.push({ OR: skills.map((s) => ({ skills: { has: s } })) });
  }
  filters.push(...commonJobFilters(f));
  if (f.saved) filters.push({ savedBy: { some: { studentId } } });
  if (f.eligibleOnly) filters.push(...eligibilityWhere(student));
  const find = (a: { where: Prisma.JobWhereInput; orderBy: Prisma.JobOrderByWithRelationInput[]; skip: number; take: number }) => db.job.findMany({
    ...a,
    include: { org: { select: { name: true, logoKey: true, slug: true } }, savedBy: { where: { studentId }, select: { studentId: true } }, applications: { where: { studentId }, select: { id: true, stage: true } } },
  });
  const skip = (f.page - 1) * JOB_PAGE_SIZE;
  const shape = (jobs: Awaited<ReturnType<typeof find>>) => jobs.map((j) => ({
    ...j, saved: j.savedBy.length > 0, applied: j.applications.some((a) => !["WITHDRAWN", "REJECTED"].includes(a.stage)), eligibility: checkEligibility(j, student),
    application: j.applications[0] ?? null, match: prefs ? preferenceMatch(j, student) : null,
  }));

  if (mine) {
    // Applied / Withdrawn: the student's own applications, newest first, even once the job has closed.
    const apps = await db.application.findMany({
      where: { studentId, stage: view === "withdrawn" ? "WITHDRAWN" : { not: "WITHDRAWN" } },
      orderBy: view === "withdrawn" ? [{ withdrawnAt: "desc" }, { appliedAt: "desc" }] : [{ appliedAt: "desc" }],
      select: { jobId: true },
    });
    const order = apps.map((a) => a.jobId);
    const ids = new Set((await db.job.findMany({ where: { AND: [{ id: { in: order } }, ...filters] }, select: { id: true } })).map((j) => j.id));
    const pageIds = order.filter((id) => ids.has(id)).slice(skip, skip + JOB_PAGE_SIZE);
    const jobs = await find({ where: { id: { in: pageIds } }, orderBy: [], skip: 0, take: JOB_PAGE_SIZE });
    jobs.sort((a, b) => pageIds.indexOf(a.id) - pageIds.indexOf(b.id));
    return { total: ids.size, page: f.page, filters: f, view, hasPreferences: prefs, sort: f.sort, items: shape(jobs) };
  }

  // All jobs and Recommended leave out jobs the student has applied to or withdrawn from: those have their own lists.
  const and: Prisma.JobWhereInput[] = [marketplaceWhere(student), { applications: { none: { studentId } } }];
  if (view === "recommended") and.push(...preferencesWhere(student));
  let where: Prisma.JobWhereInput = { AND: [...and, ...filters] };
  // Recommended for you (also its fallback to all jobs before preferences are set) lists only jobs the
  // student is eligible for. A keyword search shows every job, the ineligible ones marked "Not eligible".
  if (f.view === "recommended" && !f.q) {
    const rows = await db.job.findMany({ where, select: { id: true, minCgpa: true, graduationYears: true, eligibleDepartments: true, maxBacklogs: true, experienceMin: true, eligibleDegrees: true } });
    where = { AND: [where, { id: { in: rows.filter((r) => checkEligibility(r, student).eligible).map((r) => r.id) } }] };
  }
  // Recommended jobs open on "Best match"; it can also be picked on all jobs.
  const byMatch = prefs && (f.sort === "match" || (view === "recommended" && !f.sort));
  // Jobs the student is eligible for come first, then the ones they are not, each part in the chosen order.
  const eligibleFirst = async () => {
    const rows = await db.job.findMany({ where, select: { id: true, minCgpa: true, graduationYears: true, eligibleDepartments: true, maxBacklogs: true, experienceMin: true, eligibleDegrees: true } });
    const eligibleIds = rows.filter((r) => checkEligibility(r, student).eligible).map((r) => r.id);
    const n = eligibleIds.length;
    const first = skip < n ? await findJobPage({ AND: [where, { id: { in: eligibleIds } }] }, f.sort, skip, JOB_PAGE_SIZE, find) : [];
    const rest = JOB_PAGE_SIZE - first.length;
    const second = rest > 0 ? await findJobPage({ AND: [where, { id: { notIn: eligibleIds } }] }, f.sort, Math.max(0, skip - n), rest, find) : [];
    return [...first, ...second];
  };
  const [page, total] = await Promise.all([
    byMatch
      ? find({ where, orderBy: [{ publishedAt: "desc" }], skip: 0, take: MATCH_POOL }).then((jobs) =>
        jobs.map((j) => ({ j, eligible: checkEligibility(j, student).eligible, score: preferenceMatch(j, student).percent }))
          .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score).slice(skip, skip + JOB_PAGE_SIZE).map((x) => x.j))
      : eligibleFirst(),
    db.job.count({ where }),
  ]);
  return { total, page: f.page, filters: f, view, hasPreferences: prefs, sort: byMatch ? "match" : f.sort, items: shape(page) };
}

/** The Job Preferences page: saved preferences, suggestions taken from open jobs, and how many jobs match. */
export async function getJobPreferences(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
  const [open, matching] = await Promise.all([
    db.job.findMany({ where: marketplaceWhere(student), select: { title: true, location: true, skills: true }, orderBy: { publishedAt: "desc" }, take: 300 }),
    hasPreferences(student) ? db.job.count({ where: { AND: [marketplaceWhere(student), ...preferencesWhere(student)] } }) : null,
  ]);
  const top = (values: string[], n = 8) => {
    const counts = new Map<string, { name: string; n: number }>();
    for (const v of values.map((x) => x.trim()).filter(Boolean)) {
      const c = counts.get(v.toLowerCase());
      if (c) c.n++; else counts.set(v.toLowerCase(), { name: v, n: 1 });
    }
    return [...counts.values()].sort((a, b) => b.n - a.n).slice(0, n).map((c) => c.name);
  };
  return {
    student,
    matching,
    suggestions: {
      roles: top(open.map((j) => j.title)),
      // "Bengaluru, Karnataka / Chennai" → Bengaluru, Karnataka, Chennai
      locations: ["Remote", ...top(open.flatMap((j) => j.location.split(/[,/|;]/)), 7).filter((l) => l.toLowerCase() !== "remote")],
      skills: top(open.flatMap((j) => j.skills), 12),
    },
  };
}

/** A job a student can view: marketplace job, or a drive job for a drive they're registered for. */
export async function getJobForStudent(actor: Actor | null, jobId: string) {
  const { studentId } = requireStudent(actor);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true } });
  const job = await db.job.findFirst({
    where: { id: jobId, OR: [marketplaceWhere(student), { driveId: { not: null }, status: "PUBLISHED", drive: { registrations: { some: { studentId } } } }] },
    include: {
      org: { select: { name: true, logoKey: true, website: true, industry: true, companySize: true, description: true, city: true } },
      questions: { orderBy: { sortOrder: "asc" } },
      drive: { select: { id: true, title: true } },
      savedBy: { where: { studentId } },
      applications: { where: { studentId }, orderBy: { appliedAt: "desc" }, take: 1 },
    },
  });
  if (!job) throw new NotFoundError("Job");
  return { job, eligibility: checkEligibility(job, student), student };
}

export async function toggleSaveJob(actor: Actor | null, jobId: string) {
  const { studentId } = requireStudent(actor);
  const existing = await db.savedJob.findUnique({ where: { studentId_jobId: { studentId, jobId } } });
  if (existing) {
    await db.savedJob.delete({ where: { studentId_jobId: { studentId, jobId } } });
    return { saved: false };
  }
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId } });
  const visible = await db.job.count({ where: { id: jobId, ...marketplaceWhere(student) } });
  if (!visible) throw new NotFoundError("Job");
  await db.savedJob.create({ data: { studentId, jobId } });
  return { saved: true };
}

export async function recommendedJobs(studentId: string, take = 5) {
  const s = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true } });
  const skillTerms = s.skills.slice(0, 10);
  const roleTerms = s.preferredRoles.slice(0, 5);
  const jobs = await db.job.findMany({
    where: {
      AND: [
        marketplaceWhere(s),
        { applications: { none: { studentId } } },
        ...(skillTerms.length || roleTerms.length ? [{ OR: [...skillTerms.map((k) => ({ skills: { has: k } })), ...roleTerms.map((r) => ({ title: { contains: r, mode: "insensitive" as const } }))] }] : []),
      ],
    },
    include: { org: { select: { name: true, logoKey: true } } },
    orderBy: { publishedAt: "desc" },
    take: 30,
  });
  const lower = new Set(s.skills.map((k) => k.toLowerCase()));
  return jobs
    .map((j) => ({ ...j, match: j.skills.length ? Math.round((j.skills.filter((k) => lower.has(k.toLowerCase())).length / j.skills.length) * 100) : 0, eligibility: checkEligibility(j, s) }))
    // Eligible jobs first, then by skill match.
    .sort((a, b) => Number(b.eligibility.eligible) - Number(a.eligibility.eligible) || b.match - a.match)
    .slice(0, take);
}

/** Filters shared by the student marketplace and the public job board. */
export function commonJobFilters(f: JobSearch): Prisma.JobWhereInput[] {
  const and: Prisma.JobWhereInput[] = [];
  if (f.location?.trim()) and.push(locationWhere(f.location));
  if (f.experience != null) and.push({ experienceMin: { lte: f.experience } });
  if (f.salaryMin != null) and.push(payAtLeastWhere(f.salaryMin));
  if (f.stipendMin != null) and.push({ stipend: { gte: f.stipendMin } });
  if (f.type) and.push({ employmentType: f.type });
  if (f.mode) and.push({ workMode: f.mode });
  if (f.closingWithin) and.push({ deadline: { gte: new Date(), lte: new Date(Date.now() + f.closingWithin * 86400_000) } });
  if (f.degree) and.push({ OR: [{ eligibleDegrees: { isEmpty: true } }, { eligibleDegrees: { has: f.degree } }] });
  return and;
}

/** "Remote" means remote jobs; any other place matches the job's location text. */
function locationWhere(location: string): Prisma.JobWhereInput {
  const place = location.trim();
  if (isRemote(place)) return { OR: [{ workMode: "REMOTE" }, { location: { contains: "remote", mode: "insensitive" } }] };
  return { location: { contains: place, mode: "insensitive" } };
}

/**
 * Jobs that pay at least `perYear` a year: a salary counts for its period (a ₹30,000 / month job pays
 * ₹3,60,000 a year), an internship by its monthly stipend. Jobs that don't state pay are left out.
 */
function payAtLeastWhere(perYear: number): Prisma.JobWhereInput {
  const salaries = (Object.keys(PERIOD_FACTOR) as (keyof typeof PERIOD_FACTOR)[]).map((period): Prisma.JobWhereInput => {
    const min = Math.ceil(perYear / PERIOD_FACTOR[period]);
    return { employmentType: { not: "INTERNSHIP" }, salaryPeriod: period, OR: [{ salaryMax: { gte: min } }, { salaryMin: { gte: min } }] };
  });
  return { OR: [...salaries, { employmentType: "INTERNSHIP", stipend: { gte: Math.ceil(perYear / 12) } }] };
}

/** Database-side version of checkEligibility (department matching is still checked per job). */
function eligibilityWhere(s: EligibilityStudent): Prisma.JobWhereInput[] {
  const w: Prisma.JobWhereInput[] = [
    { OR: [{ maxBacklogs: null }, { maxBacklogs: { gte: s.activeBacklogs } }] },
    { experienceMin: { lte: Number(s.totalExperienceYears ?? 0) } },
    { OR: [{ minCgpa: null }, ...(s.cgpa != null ? [{ minCgpa: { lte: s.cgpa } }] : [])] },
    { OR: [{ graduationYears: { isEmpty: true } }, ...(s.graduationYear ? [{ graduationYears: { has: s.graduationYear } }] : [])] },
    { OR: [{ eligibleDegrees: { isEmpty: true } }, ...(s.degree ? [{ eligibleDegrees: { has: s.degree } }] : [])] },
  ];
  return w;
}

export async function getJobStatus(jobId: string) {
  return (await db.job.findUniqueOrThrow({ where: { id: jobId }, select: { status: true } })).status;
}
