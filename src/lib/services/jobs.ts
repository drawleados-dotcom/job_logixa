import type { Job, JobStatus, Prisma, StudentProfile } from "@prisma/client";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { audit, activity } from "../audit";
import { notify } from "../notify";
import { requireOrg, requireStudent, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { jobSchema, jobSearchSchema, type JobInput } from "../validation/job";
import { getSetting } from "./settings";

export const JOB_PAGE_SIZE = 12;

async function assertDriveAccess(companyId: string, driveId?: string | null) {
  if (!driveId) return null;
  const dc = await db.driveCompany.findFirst({ where: { driveId, companyId, status: "ACCEPTED" }, include: { drive: true } });
  if (!dc) throw new ForbiddenError("Your company has not accepted this placement drive");
  if (dc.drive.status === "CANCELLED" || dc.drive.status === "COMPLETED") throw new AppError("This drive is no longer active");
  return dc.drive;
}

function jobData(v: ReturnType<typeof jobSchema.parse>) {
  const { allowedCollegeIds: _a, questions: _q, driveId: _d, ...rest } = v;
  return rest;
}

export async function createJob(actor: Actor | null, input: JobInput, opts: { publish?: boolean } = {}) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const v = jobSchema.parse(input);
  const drive = await assertDriveAccess(orgId, v.driveId);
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
  if (job.status === "CLOSED") throw new AppError("Closed jobs cannot be edited. Duplicate it instead.");
  const v = jobSchema.parse(input);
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

const ALLOWED: Record<JobStatus, JobStatus[]> = {
  DRAFT: ["PUBLISHED"],
  PUBLISHED: ["PAUSED", "CLOSED"],
  PAUSED: ["PUBLISHED", "CLOSED"],
  CLOSED: [],
};

export async function setJobStatus(actor: Actor | null, jobId: string, status: JobStatus) {
  const requireVerified = status === "PUBLISHED" && (await getSetting("requireOrgVerification"));
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES, verified: !!requireVerified });
  const job = await db.job.findFirst({ where: { id: jobId, orgId }, include: { drive: { include: { registrations: { select: { student: { select: { userId: true } } } } } } } });
  if (!job) throw new NotFoundError("Job");
  if (!ALLOWED[job.status].includes(status)) throw new AppError(`Cannot change a ${job.status.toLowerCase()} job to ${status.toLowerCase()}`);
  if (status === "PUBLISHED" && job.moderationStatus === "REMOVED") throw new ForbiddenError("This job was removed by moderation and cannot be published");
  if (status === "PUBLISHED" && job.deadline && job.deadline < new Date()) throw new AppError("Set a future application deadline before publishing");
  await db.$transaction(async (tx) => {
    await tx.job.update({
      where: { id: jobId },
      data: { status, publishedAt: status === "PUBLISHED" && !job.publishedAt ? new Date() : undefined, closedAt: status === "CLOSED" ? new Date() : undefined },
    });
    await activity({ orgId, actorId: actor!.id, entityType: "Job", entityId: jobId, action: `job.${status.toLowerCase()}`, summary: `${status === "PUBLISHED" ? "Published" : status === "PAUSED" ? "Paused" : "Closed"} job "${job.title}"` }, tx);
  });
  if (status === "PUBLISHED" && !job.publishedAt && job.drive) {
    await notify({
      userIds: job.drive.registrations.map((r) => r.student.userId),
      type: "drive.job_added",
      title: `New role in ${job.drive.title}`,
      body: `${actor!.org!.name} posted "${job.title}". Apply from the drive page.`,
      link: `/student/drives/${job.drive.id}`,
    });
  }
}

export async function duplicateJob(actor: Actor | null, jobId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const job = await db.job.findFirst({ where: { id: jobId, orgId }, include: { questions: true, allowedColleges: true } });
  if (!job) throw new NotFoundError("Job");
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, closedAt: _cl, status: _s, moderationStatus: _m, moderationNote: _mn, minCgpa, orgId: _o, createdById: _cb, ...rest } = job;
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

export type EligibilityStudent = Pick<StudentProfile, "cgpa" | "graduationYear" | "activeBacklogs" | "departmentId" | "collegeId" | "collegeLinkStatus" | "placementEligible" | "totalExperienceYears"> & { department?: { name: string; code: string } | null };

export function checkEligibility(job: Pick<Job, "minCgpa" | "graduationYears" | "eligibleDepartments" | "maxBacklogs" | "experienceMin">, s: EligibilityStudent) {
  const reasons: string[] = [];
  if (job.minCgpa != null && (s.cgpa == null || Number(s.cgpa) < Number(job.minCgpa))) reasons.push(`Minimum CGPA ${job.minCgpa}`);
  if (job.graduationYears.length && (!s.graduationYear || !job.graduationYears.includes(s.graduationYear))) reasons.push(`Graduation year must be ${job.graduationYears.join("/")}`);
  if (job.maxBacklogs != null && s.activeBacklogs > job.maxBacklogs) reasons.push(`Max ${job.maxBacklogs} active backlogs`);
  if (job.eligibleDepartments.length) {
    const dept = s.department;
    const match = dept && job.eligibleDepartments.some((d) => [dept.name.toLowerCase(), dept.code.toLowerCase()].includes(d.toLowerCase()));
    if (!match) reasons.push(`Open to ${job.eligibleDepartments.join(", ")} only`);
  }
  if (job.experienceMin > Number(s.totalExperienceYears ?? 0)) reasons.push(`Requires ${job.experienceMin}+ years experience`);
  return { eligible: reasons.length === 0, reasons };
}

export async function searchJobs(actor: Actor | null, raw: Record<string, unknown>) {
  const { studentId } = requireStudent(actor);
  const f = jobSearchSchema.parse(raw);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true } });
  const and: Prisma.JobWhereInput[] = [marketplaceWhere(student)];
  if (f.q) and.push({ OR: [{ title: { contains: f.q, mode: "insensitive" } }, { description: { contains: f.q, mode: "insensitive" } }, { org: { name: { contains: f.q, mode: "insensitive" } } }, { skills: { has: f.q } }] });
  if (f.company) and.push({ org: { name: { contains: f.company, mode: "insensitive" } } });
  if (f.location) and.push({ location: { contains: f.location, mode: "insensitive" } });
  if (f.department) and.push({ department: { contains: f.department, mode: "insensitive" } });
  if (f.skills) {
    const skills = f.skills.split(",").map((s) => s.trim()).filter(Boolean);
    if (skills.length) and.push({ OR: skills.map((s) => ({ skills: { has: s } })) });
  }
  if (f.experience != null) and.push({ experienceMin: { lte: f.experience } });
  if (f.salaryMin != null) and.push({ OR: [{ salaryMax: { gte: f.salaryMin } }, { stipend: { gte: f.salaryMin } }] });
  if (f.type) and.push({ employmentType: f.type });
  if (f.mode) and.push({ workMode: f.mode });
  if (f.saved) and.push({ savedBy: { some: { studentId } } });
  const where: Prisma.JobWhereInput = { AND: and };
  const orderBy: Prisma.JobOrderByWithRelationInput[] =
    f.sort === "salary" ? [{ salaryMax: { sort: "desc", nulls: "last" } }] : f.sort === "deadline" ? [{ deadline: { sort: "asc", nulls: "last" } }] : [{ publishedAt: "desc" }];
  const [items, total] = await Promise.all([
    db.job.findMany({
      where, orderBy, skip: (f.page - 1) * JOB_PAGE_SIZE, take: JOB_PAGE_SIZE,
      include: { org: { select: { name: true, logoKey: true, slug: true } }, savedBy: { where: { studentId }, select: { studentId: true } }, applications: { where: { studentId }, select: { stage: true } } },
    }),
    db.job.count({ where }),
  ]);
  return {
    total, page: f.page, filters: f,
    items: items.map((j) => ({ ...j, saved: j.savedBy.length > 0, applied: j.applications.some((a) => !["WITHDRAWN", "REJECTED"].includes(a.stage)), eligibility: checkEligibility(j, student) })),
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
    .sort((a, b) => b.match - a.match)
    .slice(0, take);
}
