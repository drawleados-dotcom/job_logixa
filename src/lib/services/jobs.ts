import type { ApplicationStage, Job, JobStatus, Prisma, StudentProfile } from "@prisma/client";
import { db } from "../db";
import { AppError, ForbiddenError, NotFoundError } from "../errors";
import { audit, activity } from "../audit";
import { notify } from "../notify";
import { requireOrg, requireStudent, RECRUITER_ROLES } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { jobSchema, jobSearchSchema, type JobInput, type JobSearch } from "../validation/job";
import { getSetting } from "./settings";
import { noticeText } from "./notices";
import { jobApprovalRequired } from "./org-approval";
import { assertRequisitionAvailable, reserveRequisitionId } from "./requisition";
import { findJobPage } from "./job-sort";
import { resumeSkills } from "./resume-ats";
import { skillsMatch } from "@/lib/ats/resume-skills";
import { profileSkillScore } from "./career";
import { hasPreferences, isRemote, preferenceMatch, skillKey, type JobPreferences, type MatchJob } from "./job-match";
import { PERIOD_FACTOR } from "./placement-policy";
import { beforeDeadlineWhere, deadlinePassed } from "../job-status";
import { startOfDay } from "../dates";

export const JOB_PAGE_SIZE = 12;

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
  if (requested === "PUBLISHED" && deadlinePassed(job.deadline)) throw new AppError("Set a future application deadline before publishing");
  // First publication needs platform approval when this employer's setting, or else the platform's, says so (re-publishing a paused job does not)
  const status: JobStatus = requested === "PUBLISHED" && job.status === "DRAFT" && (await jobApprovalRequired(orgId)) ? "PENDING_APPROVAL" : requested;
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
    await notify({ userIds: admins.map((a) => a.id), type: "job.submitted", title: `Job awaiting approval: ${job.title}`, body: `${actor!.org!.name} submitted a job for review.`, link: "/admin/jobs/all?status=PENDING_APPROVAL", email: false });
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
    ...(await noticeText("job", { drive: job.drive.title, company: companyName, job: job.title })),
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
    ...beforeDeadlineWhere(),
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

/** The employer's own rules. `reasons`: why the student can't apply, in full; `brief`: the same reasons, in the same order, in a few words for job tiles. */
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

/** A job must match the student by more than this (percent) to be one they are eligible for. */
export const MIN_MATCH = 50;

/** What jobEligibility reads of a job. */
const ELIGIBILITY_SELECT = {
  id: true, minCgpa: true, graduationYears: true, eligibleDepartments: true, maxBacklogs: true, experienceMin: true, experienceMax: true, eligibleDegrees: true,
  title: true, skills: true, location: true, workMode: true, employmentType: true, salaryMin: true, salaryMax: true, salaryPeriod: true,
} satisfies Prisma.JobSelect;

/**
 * Whether a student can apply to a marketplace job: the role is one they want, they meet the
 * employer's rules (checkEligibility), and the match rate is above MIN_MATCH. A student who hasn't
 * said which roles or skills they have is held to the employer's rules only. Jobs of a campus drive
 * use checkEligibility: there the college decides who takes part. `mismatch`: the role or the match rate
 * rules it out, not just one of the employer's rules. `matching`: the aiMatching setting.
 */
export function jobEligibility(job: MatchJob & Parameters<typeof checkEligibility>[0], s: EligibilityStudent & JobPreferences, matching = true) {
  const rules = checkEligibility(job, s);
  // Student–Job Matching switched off (AI Control Center): the employer's rules only, as for a student without preferences.
  const match = matching && hasPreferences(s) ? preferenceMatch(job, s) : null;
  if (!match || (!s.preferredRoles.length && !s.skills.length)) return { ...rules, match, mismatch: false };
  const reasons = [...rules.reasons], brief = [...rules.brief];
  const part = (label: string) => match.parts.find((p) => p.label === label)?.percent;
  const wrongRole = part("Role") === 0;
  if (wrongRole) { reasons.unshift(`This role isn't one of your preferred roles (${s.preferredRoles.join(", ")})`); brief.unshift("Role mismatch"); }
  if (match.percent <= MIN_MATCH) {
    const skills = part("Skills");
    if (skills != null && skills <= 50) {
      const mine = new Set(s.skills.map(skillKey));
      const missing = job.skills.filter((k) => !mine.has(skillKey(k)));
      reasons.push(`Skills you don't have yet: ${missing.join(", ")}`); brief.push(`Missing skills: ${shortList(missing)}`);
    } else if (!wrongRole && rules.eligible) {
      const off = match.parts.filter((p) => p.percent === 0).map((p) => p.label.toLowerCase());
      const why = off.length ? `Outside your preferred ${off.join(", ")}` : "Too few matches with your profile";
      reasons.push(why); brief.push(why);
    }
  }
  return { eligible: reasons.length === 0, reasons, brief, match, mismatch: wrongRole || match.percent <= MIN_MATCH };
}

/** The Find Jobs tab an application's job is under. */
const listOf = (stage: ApplicationStage) => (stage === "WITHDRAWN" ? "withdrawn" : stage === "REJECTED" ? "rejected" : "applied");

/** An eligible job is recommended when the student has at least this share (percent) of the skills it asks for. */
export const MIN_SKILLS_MATCH = 50;

/**
 * What Recommended for You matches jobs on: the skills in the student's default resume, or the ones on
 * their profile when there is no resume or it has no readable text.
 */
async function recommendOn(studentId: string, profileSkills: string[]) {
  const resume = await resumeSkills(studentId);
  if (resume?.skills.length) return { from: "resume" as const, resume, skills: resume.skills };
  return { from: profileSkills.length ? ("profile" as const) : null, resume, skills: profileSkills };
}

export async function searchJobs(actor: Actor | null, raw: Record<string, unknown>) {
  const { studentId } = requireStudent(actor);
  const f = jobSearchSchema.parse(raw);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true } });
  // Student–Job Matching switched off: nothing is ranked or scored, so there is no Recommended for you either.
  const matching = await getSetting("aiMatching");
  const prefs = matching && hasPreferences(student);
  const basis = matching ? await recommendOn(studentId, student.skills) : { from: null, resume: null, skills: [] as string[] };
  // Without skills or preferences there is nothing to rank on, so "recommended" is every job they meet the rules of.
  const view = f.view === "recommended" && !prefs && !basis.from ? "all" : f.view ?? "all";
  const mine = view === "applied" || view === "rejected" || view === "withdrawn";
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
  const find = (a: { where: Prisma.JobWhereInput; orderBy: Prisma.JobOrderByWithRelationInput[]; skip: number; take: number }) => db.job.findMany({
    ...a,
    include: { org: { select: { name: true, logoKey: true, slug: true } }, savedBy: { where: { studentId }, select: { studentId: true } }, applications: { where: { studentId }, select: { id: true, stage: true } }, questions: { orderBy: { sortOrder: "asc" } } },
  });
  const skip = (f.page - 1) * JOB_PAGE_SIZE;
  const shape = (jobs: Awaited<ReturnType<typeof find>>) => jobs.map((j) => {
    const { match, mismatch, ...eligibility } = jobEligibility(j, student, matching);
    return { ...j, saved: j.savedBy.length > 0, applied: j.applications.some((a) => !["WITHDRAWN", "REJECTED"].includes(a.stage)), eligibility, application: j.applications.find((a) => !mine || listOf(a.stage) === view) ?? j.applications[0] ?? null, match, mismatch, skillsMatch: skillsMatch(j.skills, basis.skills), /** The rate to show. */ skillScore: matching ? profileSkillScore(j.skills, student) : null };
  });

  // Applied / Rejected / Withdrawn: the student's own applications, newest first, even once the job has closed.
  const applicationJobs = async (list: ReturnType<typeof listOf>) => {
    const apps = await db.application.findMany({
      where: { studentId, stage: list === "withdrawn" ? "WITHDRAWN" : list === "rejected" ? "REJECTED" : { notIn: ["WITHDRAWN", "REJECTED"] } },
      orderBy: list === "withdrawn" ? [{ withdrawnAt: "desc" }, { appliedAt: "desc" }] : list === "rejected" ? [{ stageChangedAt: "desc" }] : [{ appliedAt: "desc" }],
      select: { jobId: true },
    });
    const order = [...new Set(apps.map((a) => a.jobId))];
    const found = await db.job.findMany({ where: { AND: [{ id: { in: order } }, ...filters] }, select: ELIGIBILITY_SELECT });
    const ids = new Set(found.filter((j) => !f.eligibleOnly || jobEligibility(j, student, matching).eligible).map((j) => j.id));
    return order.filter((id) => ids.has(id));
  };
  // The other lists leave out every job the student has applied to: those are in the three above.
  const openJobs = async () => {
    const where: Prisma.JobWhereInput = { AND: [marketplaceWhere(student), { applications: { none: { studentId } } }, ...filters] };
    return (await db.job.findMany({ where, select: ELIGIBILITY_SELECT, orderBy: { publishedAt: "desc" } }))
      .map((r) => { const e = jobEligibility(r, student, matching); const skills = skillsMatch(r.skills, basis.skills)?.percent ?? 0;
        return { id: r.id, eligible: e.eligible, percent: e.match?.percent ?? 0, score: profileSkillScore(r.skills, student)?.percent ?? 0, skills, recommended: matching && e.eligible && (!basis.from || skills >= MIN_SKILLS_MATCH) }; });
  };
  const [scored, applied, rejected, withdrawn] = await Promise.all([openJobs(), applicationJobs("applied"), applicationJobs("rejected"), applicationJobs("withdrawn")]);
  const eligibleCount = scored.filter((r) => r.eligible).length;
  /** How many jobs each Find Jobs tab lists with the current search and filters. */
  const counts = {
    recommended: scored.filter((r) => r.recommended).length, eligible: eligibleCount, all: f.eligibleOnly ? eligibleCount : scored.length,
    applied: applied.length, rejected: rejected.length, withdrawn: withdrawn.length,
  };

  if (mine) {
    const ids = view === "withdrawn" ? withdrawn : view === "rejected" ? rejected : applied;
    const pageIds = ids.slice(skip, skip + JOB_PAGE_SIZE);
    const jobs = await find({ where: { id: { in: pageIds } }, orderBy: [], skip: 0, take: JOB_PAGE_SIZE });
    jobs.sort((a, b) => pageIds.indexOf(a.id) - pageIds.indexOf(b.id));
    return { total: ids.length, counts, basis, matching, page: f.page, filters: f, view, hasPreferences: prefs, sort: f.sort, items: shape(jobs) };
  }

  // Eligible jobs lists every job the student can apply to; Recommended for you, the ones of those that
  // match their resume's skills. The jobs they are not eligible for are under Open jobs (all), searches included,
  // marked "Not eligible", after the eligible ones.
  const rows = f.view === "recommended" ? scored.filter((r) => r.recommended) : f.view === "eligible" || f.eligibleOnly ? scored.filter((r) => r.eligible) : scored;
  const total = rows.length;
  // Both open on "Best match": the skills match rate on the tiles, then (Recommended for you) the share of the job's
  // skills in the resume, then the job preferences. It can also be picked on all jobs.
  const bySkills = view === "recommended";
  const byMatch = bySkills ? !f.sort || f.sort === "match" : prefs && (f.sort === "match" || (view === "eligible" && !f.sort));
  let page: Awaited<ReturnType<typeof find>>;
  if (byMatch) {
    const ids = rows.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score || (bySkills ? b.skills - a.skills : 0) || b.percent - a.percent).slice(skip, skip + JOB_PAGE_SIZE).map((r) => r.id);
    page = (await find({ where: { id: { in: ids } }, orderBy: [], skip: 0, take: JOB_PAGE_SIZE })).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  } else {
    const eligible = rows.filter((r) => r.eligible).map((r) => r.id), others = rows.filter((r) => !r.eligible).map((r) => r.id);
    const first = skip < eligible.length ? await findJobPage({ id: { in: eligible } }, f.sort, skip, JOB_PAGE_SIZE, find) : [];
    const rest = JOB_PAGE_SIZE - first.length;
    const second = rest > 0 && others.length ? await findJobPage({ id: { in: others } }, f.sort, Math.max(0, skip - eligible.length), rest, find) : [];
    page = [...first, ...second];
  }
  return { total, counts, basis, matching, page: f.page, filters: f, view, hasPreferences: prefs, sort: byMatch ? "match" : f.sort, items: shape(page) };
}

/** My Profile → Job preferences: saved preferences, suggestions taken from open jobs, and how many jobs match (as Explore jobs lists them, so no internships). */
export async function getJobPreferences(actor: Actor | null) {
  const { studentId } = requireStudent(actor);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true } });
  const all = await db.job.findMany({ where: marketplaceWhere(student), select: ELIGIBILITY_SELECT, orderBy: { publishedAt: "desc" } });
  const open = all.slice(0, 300);
  const matchingOn = await getSetting("aiMatching");
  const matching = hasPreferences(student) ? all.filter((j) => j.employmentType !== "INTERNSHIP" && jobEligibility(j, student, matchingOn).eligible).length : null;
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
      org: { select: { name: true, logoKey: true, bannerKey: true, website: true, industry: true, companySize: true, description: true, city: true, mission: true, culture: true, employeeStories: true, internshipPrograms: true } },
      questions: { orderBy: { sortOrder: "asc" } },
      drive: { select: { id: true, title: true } },
      savedBy: { where: { studentId } },
      applications: { where: { studentId }, orderBy: { appliedAt: "desc" }, take: 1 },
    },
  });
  if (!job) throw new NotFoundError("Job");
  const matching = await getSetting("aiMatching");
  return { job, eligibility: job.driveId ? { ...checkEligibility(job, student), mismatch: false } : jobEligibility(job, student, matching), student, matching, skillScore: matching ? profileSkillScore(job.skills, student) : null };
}

/** The kinds of opportunities on the Saved jobs page. Trainings and live projects aren't on the platform yet, so nothing is one. */
export const SAVED_KINDS = ["jobs", "internships", "trainings", "projects"] as const;
export type SavedKind = (typeof SAVED_KINDS)[number];
const savedKind = (job: { employmentType: string }): SavedKind => (job.employmentType === "INTERNSHIP" ? "internships" : "jobs");

/**
 * The student's saved jobs as tiles for the Saved jobs page, most recently saved first. `closed`: the job is no longer
 * open to them, so it has no page to open; it stays listed until they remove it. `counts`: what each kind has with the
 * search and filters; `saved`: every saved job, whatever the filters.
 */
export async function listSavedJobTiles(actor: Actor | null, f: { kind?: SavedKind; q?: string; location?: string; type?: string; page?: number } = {}) {
  const { studentId } = requireStudent(actor);
  const student = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, include: { department: true } });
  const all = await db.savedJob.findMany({ where: { studentId }, orderBy: { createdAt: "desc" }, select: { jobId: true, job: { select: { title: true, location: true, employmentType: true, org: { select: { name: true } } } } } });
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const matching = all.filter(({ job }) => (!f.location || job.location === f.location) && (!f.type || job.employmentType === f.type)
    && words.every((w) => `${job.title} ${job.org.name}`.toLowerCase().includes(w)));
  const counts = Object.fromEntries(SAVED_KINDS.map((k) => [k, matching.filter((s) => savedKind(s.job) === k).length])) as Record<SavedKind, number>;
  const rows = f.kind ? matching.filter((s) => savedKind(s.job) === f.kind) : matching;
  const page = Math.min(Math.max(1, Math.floor(f.page ?? 1) || 1), Math.max(1, Math.ceil(rows.length / JOB_PAGE_SIZE)));
  const ids = rows.slice((page - 1) * JOB_PAGE_SIZE, page * JOB_PAGE_SIZE).map((s) => s.jobId);
  const [jobs, open, matchingOn] = await Promise.all([
    db.job.findMany({
      where: { id: { in: ids } },
      include: { org: { select: { name: true, logoKey: true, slug: true } }, applications: { where: { studentId }, orderBy: { appliedAt: "desc" }, take: 1, select: { id: true, stage: true } }, questions: { orderBy: { sortOrder: "asc" } } },
    }),
    db.job.findMany({ where: { AND: [{ id: { in: ids } }, marketplaceWhere(student)] }, select: { id: true } }),
    getSetting("aiMatching"),
  ]);
  const openIds = new Set(open.map((j) => j.id));
  const items = jobs.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)).map((j) => {
    const { eligible, reasons, brief } = jobEligibility(j, student, matchingOn);
    return { ...j, saved: true, closed: !openIds.has(j.id), eligibility: { eligible, reasons, brief }, application: j.applications[0] ?? null, skillScore: matchingOn ? profileSkillScore(j.skills, student) : null };
  });
  const distinct = (values: string[]) => [...new Set(values.filter(Boolean))].sort();
  return { saved: all.length, total: rows.length, page, counts, items, locations: distinct(all.map((s) => s.job.location)), types: distinct(all.map((s) => s.job.employmentType)) };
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

/** Filters shared by the student marketplace and the public job board. */
export function commonJobFilters(f: JobSearch): Prisma.JobWhereInput[] {
  const and: Prisma.JobWhereInput[] = [];
  if (f.location?.trim()) and.push(locationWhere(f.location));
  if (f.experience != null) and.push({ experienceMin: { lte: f.experience } });
  if (f.salaryMin != null) and.push(payAtLeastWhere(f.salaryMin));
  if (f.stipendMin != null) and.push({ stipend: { gte: f.stipendMin } });
  if (f.type) and.push({ employmentType: f.type });
  if (f.kind) and.push({ employmentType: f.kind === "internships" ? "INTERNSHIP" : { not: "INTERNSHIP" } });
  if (f.mode) and.push({ workMode: f.mode });
  if (f.closingWithin) and.push({ deadline: { gte: startOfDay(new Date()), lte: new Date(Date.now() + f.closingWithin * 86400_000) } });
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

export async function getJobStatus(jobId: string) {
  return (await db.job.findUniqueOrThrow({ where: { id: jobId }, select: { status: true } })).status;
}
