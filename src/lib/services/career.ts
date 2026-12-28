import type { SkillLevel } from "@prisma/client";
import { db } from "../db";
import { AppError } from "../errors";
import { requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { keyOf } from "../ats/resume-skills";
import { roleMatches, skillKey } from "./job-match";
import { getSetting } from "./settings";

/** A skill's level as points out of 100. The target for every key skill is Advanced. */
export const SKILL_POINTS: Record<SkillLevel, number> = { BEGINNER: 25, INTERMEDIATE: 50, ADVANCED: 75, EXPERT: 100 };
export const SKILL_TARGET = SKILL_POINTS.ADVANCED;
/** How many of the role's most asked-for skills are its key skills. */
const KEY_SKILLS = 5;
/** The trend looks this many days back. */
const TREND_DAYS = 30;

export type KeySkill = { name: string; points: number; /** Share of the role's open jobs that ask for it, 0–100. */ demand: number };
type Skill = { name: string; level: SkillLevel | null };

/** The skills that the jobs for a role ask for most, with the student's points in each. */
export function keySkillsFor(role: string, jobs: { title: string; skills: string[] }[], mine: Skill[]): KeySkill[] {
  const forRole = jobs.filter((j) => j.skills.length && roleMatches(role, j.title));
  const asked = new Map<string, { name: string; count: number }>();
  for (const j of forRole) for (const [key, name] of new Map(j.skills.map((s) => [skillKey(s), s]))) {
    const seen = asked.get(key);
    if (seen) seen.count++;
    else asked.set(key, { name, count: 1 });
  }
  // A skill saved without a level counts as Intermediate, the level the profile gives new skills.
  const points = new Map(mine.map((s) => [skillKey(s.name), SKILL_POINTS[s.level ?? "INTERMEDIATE"]]));
  return [...asked].sort(([, a], [, b]) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, KEY_SKILLS)
    .map(([key, s]) => ({ name: s.name, points: points.get(key) ?? 0, demand: Math.round((s.count / forRole.length) * 100) }));
}

/** A job's skill against the student's: the points of their level, or null when it isn't on their profile. */
export type JobSkill = { name: string; points: number | null; /** Points short of the target. */ gap: number; status: "strong" | "improve" | "resume" };

/**
 * Each skill a job asks for, scored as on the dashboard (SKILL_POINTS against SKILL_TARGET). A skill that isn't on the
 * profile has 0 points, or none to show ("resume") when it is among `onResume`: a resume doesn't say how well they know it.
 */
export function jobSkillsFor(jobSkills: string[], mine: Skill[], onResume: string[] = []): JobSkill[] {
  const levels = new Map(mine.map((s) => [keyOf(s.name), SKILL_POINTS[s.level ?? "INTERMEDIATE"]]));
  const resume = new Set(onResume.map(keyOf));
  return jobSkills.map((name) => {
    const key = keyOf(name), level = levels.get(key);
    if (level == null && resume.has(key)) return { name, points: null, gap: 0, status: "resume" };
    const points = level ?? 0, gap = Math.max(0, SKILL_TARGET - points);
    return { name, points, gap, status: gap ? "improve" : "strong" };
  });
}

/** How close the key skills are to the target, 0–100. Being above it in one doesn't make up for another. */
export const skillsReadiness = (skills: KeySkill[]) => Math.round((skills.reduce((n, s) => n + Math.min(1, s.points / SKILL_TARGET), 0) / skills.length) * 100);

/** The day in India, yyyy-MM-dd. */
const dayOf = (d: Date) => new Date(+d + 5.5 * 3600_000).toISOString().slice(0, 10);

/**
 * Career Health, 0–100: the average of profile completion, the default resume's ATS score (0 until it has one) and how
 * close the student is to their target role's key skills (left out without a role, or open jobs to compare with).
 * The day's score is saved, so `change` and `trend` are real: they start with the second day the dashboard is opened.
 * No score while Career Readiness is switched off (AI Control Center).
 */
export async function careerHealth(studentId: string, input: { roles: string[]; skills: Skill[]; profile: number; resume: { atsScore: number | null } | null }) {
  const role = input.roles[0] ?? null;
  const [on, jobs] = await Promise.all([
    getSetting("aiReadiness"),
    role ? db.job.findMany({ where: { status: "PUBLISHED", moderationStatus: { not: "REMOVED" }, OR: [{ deadline: null }, { deadline: { gte: new Date() } }] }, select: { title: true, skills: true }, orderBy: { publishedAt: "desc" }, take: 500 }) : [],
  ]);
  const keySkills = role ? keySkillsFor(role, jobs, input.skills) : [];
  const base = { role, roles: input.roles, keySkills };
  if (!on) return { ...base, health: null };

  const parts = [
    { label: "Profile completion", percent: input.profile, href: "/student/profile" },
    { label: "Resume (ATS score)", percent: input.resume?.atsScore ?? 0, href: "/student/resumes" },
    ...(keySkills.length ? [{ label: `Key skills for ${role}`, percent: skillsReadiness(keySkills), href: "/student/profile#skills" }] : []),
  ];
  const score = Math.round(parts.reduce((n, p) => n + p.percent, 0) / parts.length);
  const now = new Date(), day = dayOf(now);
  let days: { day: string; score: number }[] = [];
  try {
    const where = { studentId_day: { studentId, day } };
    const saved = await db.careerHealthDay.findUnique({ where });
    if (!saved || saved.score !== score || saved.role !== role) await db.careerHealthDay.upsert({ where, create: { studentId, day, role, score }, update: { role, score } });
    days = await db.careerHealthDay.findMany({ where: { studentId, role, day: { gte: dayOf(new Date(+now - TREND_DAYS * 86400_000)) } }, orderBy: { day: "asc" }, select: { day: true, score: true } });
  } catch (e) {
    // Two tabs opened at once can both create the day. The trend is an extra; the dashboard opens without it.
    console.error("[career-health] could not save the day's score", e);
  }
  return { ...base, health: { score, parts, trend: days.map((d) => d.score), change: days.length > 1 ? score - days[0]!.score : null } };
}

/** The target role is the first preferred role; choosing another moves it to the front. */
export async function setTargetRole(actor: Actor | null, role: string) {
  const { studentId } = requireStudent(actor);
  const { preferredRoles } = await db.studentProfile.findUniqueOrThrow({ where: { id: studentId }, select: { preferredRoles: true } });
  if (!preferredRoles.includes(role)) throw new AppError("Add this role to your job preferences first");
  await db.studentProfile.update({ where: { id: studentId }, data: { preferredRoles: { set: [role, ...preferredRoles.filter((r) => r !== role)] } } });
}

export async function openOffers(studentId: string) {
  const offers = await db.offer.findMany({
    where: { application: { studentId }, status: "SENT" },
    select: { id: true, title: true, expiresAt: true, application: { select: { job: { select: { org: { select: { name: true } } } } } } },
  });
  const now = new Date();
  return offers.filter((o) => !o.expiresAt || o.expiresAt >= now).sort((a, b) => +(a.expiresAt ?? Infinity) - +(b.expiresAt ?? Infinity));
}

export async function learningNow(studentId: string) {
  const [internship, event] = await Promise.all([
    db.internshipPlacement.findFirst({ where: { studentId, status: { in: ["APPROVED", "ONGOING"] } }, orderBy: { updatedAt: "desc" }, select: { title: true, companyName: true, progress: true } }),
    db.eventRegistration.findFirst({ where: { studentId, event: { status: "PUBLISHED", startsAt: { gte: new Date() } } }, orderBy: { event: { startsAt: "asc" } }, select: { event: { select: { title: true, type: true, startsAt: true, org: { select: { name: true } } } } } }),
  ]);
  return { internship, event: event?.event ?? null };
}

/** The last two interviews with feedback the employer shared, newest first, each with its average score as a percentage. */
export async function interviewFeedback(studentId: string) {
  const rows = await db.interview.findMany({
    where: { application: { studentId }, feedback: { some: { sharedWithCandidate: true } } },
    orderBy: { scheduledAt: "desc" }, take: 2,
    select: { applicationId: true, round: true, application: { select: { job: { select: { title: true } } } }, feedback: { where: { sharedWithCandidate: true }, select: { score: true } } },
  });
  return rows.map((iv) => ({ applicationId: iv.applicationId, round: iv.round, title: iv.application.job.title, percent: Math.round((iv.feedback.reduce((n, f) => n + f.score, 0) / iv.feedback.length) * 10) }));
}
