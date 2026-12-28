import type { Prisma } from "@prisma/client";
import { db } from "../db";
import type { Actor } from "../auth/actor";
import { RECRUITER_ROLES, requireOrg } from "../auth/guards";
import { AppError, NotFoundError } from "../errors";
import { activity } from "../audit";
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

/** The open jobs candidates are matched to. */
export async function matchableJobs(orgId: string): Promise<TalentJob[]> {
  return db.job.findMany({
    where: { orgId, status: { in: ["PUBLISHED", "PAUSED"] } }, orderBy: { createdAt: "desc" },
    select: { id: true, title: true, skills: true, preferredSkills: true, eligibleDegrees: true, graduationYears: true, minCgpa: true },
  });
}

export async function searchTalent(actor: Actor | null, f: TalentFilter) {
  const { orgId } = requireOrg(actor, "COMPANY", { roles: RECRUITER_ROLES });
  const [visible, jobs, saved] = await Promise.all([
    visibleWhere(orgId),
    matchableJobs(orgId),
    db.savedCandidate.findMany({ where: { orgId }, select: { studentId: true } }),
  ]);
  const savedIds = new Set(saved.map((s) => s.studentId));
  const year = Number(f.graduationYear);
  const where: Prisma.StudentProfileWhereInput = {
    AND: [
      visible,
      ...(Number.isInteger(year) && year > 1900 ? [{ graduationYear: year }] : []),
      ...(f.degree?.trim() ? [{ degree: { contains: f.degree.trim(), mode: "insensitive" as const } }] : []),
      ...(f.availability ? [{ availability: f.availability }] : []),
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
    savedCount: savedIds.size,
  };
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
