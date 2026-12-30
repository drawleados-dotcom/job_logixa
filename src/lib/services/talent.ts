import type { Prisma } from "@prisma/client";
import { db } from "../db";
import type { Actor } from "../auth/actor";
import { RECRUITER_ROLES, requireOrg } from "../auth/guards";
import { AppError, NotFoundError } from "../errors";
import { activity } from "../audit";
import { startOfMonth } from "../dates";
import { checkEligibility, jobEligibility } from "./jobs";
import { getSetting } from "./settings";
import { skillKey } from "./job-match";
import { bestMatch, talentMatch, verifiedSkills, type TalentCandidate, type TalentJob, type TalentMatch } from "../talent-match";
import { EMPLOYER_PROFILE, EMPLOYER_PROJECTS } from "./student";

/**
 * Talent Discovery (/company/talent). An employer can find students who said they are open to
 * recruiters (Settings → Privacy), and anyone who applied to one of its jobs.
 */

export const TALENT_PAGE_SIZE = 20;

export type TalentFilter = {
  q?: string; graduationYear?: string; degree?: string; location?: string; availability?: string;
  /** Only candidates with this skill verified. */
  skill?: string;
  jobId?: string; collegeId?: string; saved?: string; page?: number;
  /** Only students who joined Talentsphere this month. */
  joined?: string;
};

const CANDIDATE = {
  id: true, headline: true, city: true, state: true, degree: true, branch: true, graduationYear: true, cgpa: true,
  availability: true, availableFrom: true, skills: true, preferredLocations: true, collegeName: true, collegeLinkStatus: true, openToRecruiters: true,
  user: { select: { name: true, avatarKey: true } },
  college: { select: { id: true, name: true } },
  projects: { where: EMPLOYER_PROJECTS, select: { skills: true } },
  certifications: { select: { name: true } },
  resumes: { where: { isDefault: true }, select: { skills: true }, take: 1 },
} satisfies Prisma.StudentProfileSelect;
type Row = Prisma.StudentProfileGetPayload<{ select: typeof CANDIDATE }>;

const asCandidate = (s: Row): TalentCandidate => ({
  skills: s.skills, degree: s.degree, graduationYear: s.graduationYear, cgpa: s.cgpa,
  resumeSkills: s.resumes[0]?.skills ?? [], projectSkills: s.projects.flatMap((p) => p.skills), certifications: s.certifications.map((c) => c.name),
});

/** Students this company may look at: open to recruiters, or applied to one of its jobs. */
async function visibleWhere(orgId: string): Promise<Prisma.StudentProfileWhereInput> {
  const applied = await db.application.findMany({ where: { job: { orgId } }, select: { studentId: true }, distinct: ["studentId"] });
  return { user: { status: "ACTIVE" }, OR: [{ openToRecruiters: true }, { id: { in: applied.map((a) => a.studentId) } }] };
}

/** Can start now: said "immediately", or gave a date that has come. The Available Now card and the availability filter. */
const availableNowWhere = (now: Date) => ({ OR: [{ availability: "IMMEDIATE" }, { availability: "FROM_DATE", availableFrom: { lte: now, not: null } }] }) satisfies Prisma.StudentProfileWhereInput;

/** The open jobs candidates are matched to. */
export async function matchableJobs(orgId: string): Promise<TalentJob[]> {
  return db.job.findMany({
    where: { orgId, status: { in: ["PUBLISHED", "PAUSED"] } }, orderBy: { createdAt: "desc" },
    select: { id: true, title: true, skills: true, preferredSkills: true, eligibleDegrees: true, graduationYears: true, minCgpa: true },
  });
}

export async function searchTalent(actor: Actor | null, f: TalentFilter) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const now = new Date();
  const [visible, jobs, saved] = await Promise.all([
    visibleWhere(orgId),
    matchableJobs(orgId),
    db.savedCandidate.findMany({ where: { orgId }, select: { studentId: true } }),
  ]);
  const savedIds = new Set(saved.map((s) => s.studentId));
  const year = Number(f.graduationYear);
  const joined = { createdAt: { gte: startOfMonth(now) } };
  // The cards and the choices in the filters are for everyone the company can see, whatever is filtered below.
  const [pool, savedCount, newCount, availableCount] = await Promise.all([
    db.studentProfile.findMany({ where: visible, select: { degree: true, graduationYear: true } }),
    db.studentProfile.count({ where: { AND: [visible, { id: { in: [...savedIds] } }] } }),
    db.studentProfile.count({ where: { AND: [visible, joined] } }),
    db.studentProfile.count({ where: { AND: [visible, availableNowWhere(now)] } }),
  ]);
  const degrees = new Map(pool.flatMap((s) => (s.degree?.trim() ? [[s.degree.trim().toLowerCase(), s.degree.trim()] as const] : [])));
  const where: Prisma.StudentProfileWhereInput = {
    AND: [
      visible,
      ...(f.joined ? [joined] : []),
      ...(Number.isInteger(year) && year > 1900 ? [{ graduationYear: year }] : []),
      ...(f.degree?.trim() ? [{ degree: { contains: f.degree.trim(), mode: "insensitive" as const } }] : []),
      ...(f.availability === "IMMEDIATE" ? [availableNowWhere(now)] : f.availability ? [{ availability: f.availability }] : []),
      ...(f.collegeId ? [{ collegeId: f.collegeId, collegeLinkStatus: "VERIFIED" as const }] : []),
      ...(f.saved ? [{ id: { in: [...savedIds] } }] : []),
    ],
  };
  const rows = await db.studentProfile.findMany({ where, select: CANDIDATE, take: 1000, orderBy: { updatedAt: "desc" } });

  // Name, headline, skills and place are matched here: Prisma on MongoDB can't search them in one OR.
  const q = f.q?.trim().toLowerCase();
  const place = f.location?.trim().toLowerCase();
  const skill = f.skill?.trim() ? skillKey(f.skill.trim()) : null;
  const job = f.jobId ? jobs.find((j) => j.id === f.jobId) ?? null : null;
  const items = rows.flatMap((s) => {
    if (q && ![s.user.name, s.headline ?? "", ...s.skills].some((v) => v.toLowerCase().includes(q))) return [];
    if (place && ![s.city, s.state, ...s.preferredLocations].some((v) => v?.toLowerCase().includes(place))) return [];
    const c = asCandidate(s);
    const verified = verifiedSkills(c);
    if (skill && !verified.some((v) => skillKey(v) === skill)) return [];
    const match: TalentMatch | null = job ? talentMatch(job, c, verified) : bestMatch(jobs, c, verified);
    return [{
      id: s.id, name: s.user.name, avatarKey: s.user.avatarKey, headline: s.headline,
      college: s.college?.name ?? s.collegeName, collegeVerified: s.collegeLinkStatus === "VERIFIED",
      degree: [s.degree, s.branch].filter(Boolean).join(" · ") || null, graduationYear: s.graduationYear, cgpa: s.cgpa,
      location: [s.city, s.state].filter(Boolean).join(", ") || null, availability: s.availability,
      skills: s.skills, verified, match, saved: savedIds.has(s.id),
    }];
  }).sort((a, b) => (b.match?.percent ?? -1) - (a.match?.percent ?? -1) || a.name.localeCompare(b.name));

  const page = Math.max(1, f.page ?? 1);
  return {
    items: items.slice((page - 1) * TALENT_PAGE_SIZE, page * TALENT_PAGE_SIZE),
    total: items.length, page, jobs, job,
    savedCount, newCount, availableCount,
    degrees: [...degrees.values()].sort((a, b) => a.localeCompare(b)),
    graduationYears: [...new Set(pool.flatMap((s) => s.graduationYear ?? []))].sort((a, b) => b - a),
  };
}

/** A recommended student matches at least this much of the job. */
const RECOMMENDED_FROM = 50;

/**
 * Recommended students on a job's page: open to recruiters, able to apply for it (its colleges, eligibility rules and their preferred roles)
 * and not among its applicants yet, the best match first.
 */
export async function recommendedStudents(actor: Actor | null, jobId: string, take = 6) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const job = await db.job.findFirst({ where: { id: jobId, orgId }, include: { allowedColleges: { select: { collegeId: true } }, applications: { select: { studentId: true } } } });
  if (!job) throw new NotFoundError("Job");
  const rows = await db.studentProfile.findMany({
    where: { openToRecruiters: true, user: { status: "ACTIVE" }, id: { notIn: job.applications.map((a) => a.studentId) } },
    select: { ...CANDIDATE, activeBacklogs: true, departmentId: true, collegeId: true, placementEligible: true, totalExperienceYears: true, department: { select: { name: true, code: true } },
      preferredRoles: true, expectedSalaryMin: true, preferredWorkModes: true, preferredJobTypes: true,
    },
    take: 1000, orderBy: { updatedAt: "desc" },
  });
  const matching = await getSetting("aiMatching");
  const allowed = new Set(job.allowedColleges.map((c) => c.collegeId));
  const mayApply = (s: (typeof rows)[number]) => {
    const college = s.collegeLinkStatus === "VERIFIED" ? s.collegeId : null;
    return job.collegeRestriction === "SELECTED_COLLEGES" ? !!college && allowed.has(college) : job.collegeRestriction === "NO_COLLEGE_APPLICANTS" ? !college : true;
  };
  return rows.flatMap((s) => {
    // The same check as when a student applies; a drive's jobs go by the employer's rules only.
    if (!mayApply(s) || !(job.driveId ? checkEligibility(job, s) : jobEligibility(job, s, matching)).eligible) return [];
    const match = talentMatch(job, asCandidate(s));
    return match.percent < RECOMMENDED_FROM ? [] : [{
      id: s.id, name: s.user.name, avatarKey: s.user.avatarKey, percent: match.percent, matched: match.matched,
      study: [s.degree, s.graduationYear, s.college?.name ?? s.collegeName].filter(Boolean).join(" · "),
    }];
  }).sort((a, b) => b.percent - a.percent || a.name.localeCompare(b.name)).slice(0, take);
}

/** One candidate's profile for Talent Discovery, with how they match each open job. */
export async function getTalentProfile(actor: Actor | null, studentId: string) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const s = await db.studentProfile.findFirst({ where: { AND: [{ id: studentId }, await visibleWhere(orgId)] }, select: { ...CANDIDATE, userId: true } });
  if (!s) throw new NotFoundError("Candidate");
  const [profile, contact, educations, applications, saved, jobs] = await Promise.all([
    db.studentProfile.findUnique({ where: { id: studentId }, select: EMPLOYER_PROFILE }),
    db.user.findUnique({ where: { id: s.userId }, select: { email: true } }),
    db.education.findMany({ where: { studentId }, orderBy: { endYear: "desc" } }),
    db.application.findMany({ where: { studentId, job: { orgId } }, orderBy: { appliedAt: "desc" }, select: { id: true, stage: true, customStage: true, appliedAt: true, stageChangedAt: true, job: { select: { title: true } } } }),
    db.savedCandidate.findUnique({ where: { orgId_studentId: { orgId, studentId } } }),
    matchableJobs(orgId),
  ]);
  const c = asCandidate(s);
  const verified = verifiedSkills(c);
  return {
    student: s, profile: profile!, educations, applications, saved: !!saved, verified,
    // Students who are open to recruiters agreed to be contacted; applicants shared their details with the application.
    email: contact?.email ?? null,
    matches: jobs.map((j) => talentMatch(j, c, verified)).sort((a, b) => b.percent - a.percent),
  };
}

export async function saveCandidate(actor: Actor | null, studentId: string, save: boolean) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  if (!save) {
    await db.savedCandidate.deleteMany({ where: { orgId, studentId } });
    return false;
  }
  const s = await db.studentProfile.findFirst({ where: { AND: [{ id: studentId }, await visibleWhere(orgId)] }, select: { id: true, user: { select: { name: true } } } });
  if (!s) throw new AppError("This candidate isn't available to your company");
  await db.savedCandidate.upsert({ where: { orgId_studentId: { orgId, studentId } }, create: { orgId, studentId, savedById: actor!.id }, update: {} });
  await activity({ orgId, actorId: actor!.id, entityType: "StudentProfile", entityId: studentId, action: "talent.saved", summary: `Saved ${s.user.name} to the talent pool` });
  return true;
}
