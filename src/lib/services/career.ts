import type { SkillLevel } from "@prisma/client";
import { db } from "../db";
import { AppError } from "../errors";
import { requireStudent } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { keyOf } from "../ats/resume-skills";
import { roleMatches, skillKey } from "./job-match";
import { getSetting } from "./settings";
import { beforeDeadlineWhere, deadlinePassed } from "../job-status";

/** A skill's level as points out of 100. The target for every key skill is Advanced. */
export const SKILL_POINTS: Record<SkillLevel, number> = { BEGINNER: 25, INTERMEDIATE: 50, ADVANCED: 75, EXPERT: 100 };
export const SKILL_TARGET = SKILL_POINTS.ADVANCED;
/** How many of the role's most asked-for skills are its key skills. */
const KEY_SKILLS = 5;
/** How many the full list on Career Health has. */
const ALL_SKILLS = 20;
/** Interview readiness is the average of this many of the latest interviews with a score. */
const INTERVIEWS = 3;
/** The trend looks this many days back. */
const TREND_DAYS = 30;

export type KeySkill = { name: string; points: number; /** Share of the role's open jobs that ask for it, 0–100. */ demand: number };
type Skill = { name: string; level: SkillLevel | null };

/** The skills that the jobs for a role ask for most, with the student's points in each. */
export function keySkillsFor(role: string, jobs: { title: string; skills: string[] }[], mine: Skill[], limit = KEY_SKILLS): KeySkill[] {
  const forRole = jobs.filter((j) => j.skills.length && roleMatches(role, j.title));
  const asked = new Map<string, { name: string; count: number }>();
  for (const j of forRole) for (const [key, name] of new Map(j.skills.map((s) => [skillKey(s), s]))) {
    const seen = asked.get(key);
    if (seen) seen.count++;
    else asked.set(key, { name, count: 1 });
  }
  // A skill saved without a level counts as Intermediate, the level the profile gives new skills.
  const points = new Map(mine.map((s) => [skillKey(s.name), SKILL_POINTS[s.level ?? "INTERMEDIATE"]]));
  return [...asked].sort(([, a], [, b]) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit)
    .map(([key, s]) => ({ name: s.name, points: points.get(key) ?? 0, demand: Math.round((s.count / forRole.length) * 100) }));
}

export type SkillScore = { /** 0–100 */ percent: number; skills: { name: string; points: number; target: number; status: "strong" | "improve" | "missing" }[] };

/**
 * The one skills match rate students see for a job (tiles, details, dashboard): the job's skills against the levels on
 * their profile. Each skill counts for how close its level is to SKILL_TARGET; being above it doesn't make up for another.
 * Null when the job lists no skills.
 */
export function profileSkillScore(jobSkills: string[], student: { skills: string[]; skillDetails: Skill[] }): SkillScore | null {
  if (!jobSkills.length) return null;
  const mine = new Map<string, number>(student.skills.map((s) => [keyOf(s), SKILL_POINTS.INTERMEDIATE]));
  for (const s of student.skillDetails) mine.set(keyOf(s.name), SKILL_POINTS[s.level ?? "INTERMEDIATE"]);
  const skills = [...new Map(jobSkills.map((name) => [keyOf(name), name]))].map(([key, name]) => {
    const points = mine.get(key) ?? 0;
    return { name, points, target: SKILL_TARGET, status: points >= SKILL_TARGET ? "strong" as const : points ? "improve" as const : "missing" as const };
  });
  return { percent: Math.round((skills.reduce((n, s) => n + Math.min(1, s.points / SKILL_TARGET), 0) / skills.length) * 100), skills };
}

/** How close the key skills are to the target, 0–100. Being above it in one doesn't make up for another. */
export const skillsReadiness = (skills: KeySkill[]) => Math.round((skills.reduce((n, s) => n + Math.min(1, s.points / SKILL_TARGET), 0) / skills.length) * 100);

/** The average score of the latest interviews whose feedback the employer shared, 0–100. Null before the first. */
async function interviewReadiness(studentId: string) {
  const rows = await db.interview.findMany({
    where: { application: { studentId }, feedback: { some: { sharedWithCandidate: true } } },
    orderBy: { scheduledAt: "desc" }, take: INTERVIEWS,
    select: { feedback: { where: { sharedWithCandidate: true }, select: { score: true } } },
  });
  const scores = rows.map((r) => r.feedback.reduce((n, f) => n + f.score, 0) / r.feedback.length);
  return scores.length ? Math.round((scores.reduce((n, x) => n + x, 0) / scores.length) * 10) : null;
}

/** The day in India, yyyy-MM-dd. */
const dayOf = (d: Date) => new Date(+d + 5.5 * 3600_000).toISOString().slice(0, 10);

/**
 * Career Health, 0–100: the average of profile completion, the default resume's ATS score (0 until it has one) and how
 * close the student is to their target role's key skills, and the interview scores employers shared with them. The last
 * two are left out of it (percent null) while there is nothing to go by: no role or open jobs for it, no shared score.
 * The day's score is saved, so `change` and `trend` are real: they start with the second day the dashboard is opened.
 * No score while Career Readiness is switched off (AI Control Center).
 */
export async function careerHealth(studentId: string, input: { roles: string[]; skills: Skill[]; profile: number; resume: { atsScore: number | null } | null }) {
  const role = input.roles[0] ?? null;
  const [on, interviews, jobs] = await Promise.all([
    getSetting("aiReadiness"),
    interviewReadiness(studentId),
    role ? db.job.findMany({ where: { status: "PUBLISHED", moderationStatus: { not: "REMOVED" }, ...beforeDeadlineWhere() }, select: { title: true, skills: true }, orderBy: { publishedAt: "desc" }, take: 500 }) : [],
  ]);
  const allSkills = role ? keySkillsFor(role, jobs, input.skills, ALL_SKILLS) : [], keySkills = allSkills.slice(0, KEY_SKILLS);
  const base = { role, roles: input.roles, keySkills, /** The key skills, then the others the role's jobs ask for. */ allSkills };
  if (!on) return { ...base, health: null };

  const parts: { label: string; percent: number | null; href: string; /** Why there is no percentage. */ none?: string }[] = [
    { label: "Profile completeness", percent: input.profile, href: "/student/profile" },
    { label: "Technical skills", percent: keySkills.length ? skillsReadiness(keySkills) : null, href: role ? "/student/profile#skills" : "/student/profile#preferences", none: role ? `No open ${role} jobs to compare with` : "Set a target role" },
    { label: "Resume readiness", percent: input.resume?.atsScore ?? 0, href: "/student/resumes" },
    { label: "Interview readiness", percent: interviews, href: "/student/interviews", none: "No interview scores yet" },
  ];
  const counted = parts.flatMap((p) => p.percent ?? []);
  const score = Math.round(counted.reduce((n, p) => n + p, 0) / counted.length);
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

/** Offers waiting for the student's answer, the first to expire first. */
export async function openOffers(studentId: string) {
  const offers = await db.offer.findMany({
    where: { application: { studentId }, status: "SENT" },
    select: { id: true, title: true, expiresAt: true, application: { select: { job: { select: { org: { select: { name: true } } } } } } },
  });
  const now = new Date();
  return offers.filter((o) => !deadlinePassed(o.expiresAt, now)).sort((a, b) => +(a.expiresAt ?? Infinity) - +(b.expiresAt ?? Infinity));
}
