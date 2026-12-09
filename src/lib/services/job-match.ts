import type { Job, Prisma, StudentProfile } from "@prisma/client";

/** The Job Preferences a student saves; Find Jobs recommends jobs from them. */
export type JobPreferences = Pick<
  StudentProfile,
  "preferredRoles" | "preferredLocations" | "skills" | "totalExperienceYears" | "expectedSalaryMin" | "preferredWorkModes" | "preferredJobTypes"
>;

type MatchJob = Pick<Job, "title" | "skills" | "location" | "workMode" | "employmentType" | "experienceMin" | "experienceMax" | "salaryMin" | "salaryMax" | "salaryPeriod">;

/** One criterion of the match and how far the job meets it (job detail page). */
export type MatchPart = { label: string; percent: number };

export const isRemote = (location: string) => /^remote$/i.test(location.trim());

/** True when the student has set anything to recommend on (experience alone is not enough). */
export function hasPreferences(p: JobPreferences) {
  return [p.preferredRoles, p.preferredLocations, p.skills, p.preferredWorkModes, p.preferredJobTypes ?? []].some((l) => l.length > 0) || p.expectedSalaryMin != null;
}

/** Spellings to look for: MongoDB matches array items case-sensitively ("react" would miss "React"). */
function spellings(names: string[]) {
  return [...new Set(names.flatMap((n) => [n, n.toLowerCase(), n.toUpperCase(), n.charAt(0).toUpperCase() + n.slice(1).toLowerCase()]))];
}

/**
 * Jobs that fit the preferences. A preference left empty matches every job.
 * - role or skills: the title names a preferred role, or the job asks for one of the student's skills
 * - location: the job is in a preferred location, or remote ("Remote" as a location means remote jobs)
 * - work mode and job type: one of the chosen ones
 * - experience: the student has the minimum, and not more than the maximum
 * - salary: a yearly salary that reaches the expected minimum; jobs that don't state one stay in
 */
export function preferencesWhere(p: JobPreferences): Prisma.JobWhereInput[] {
  const and: Prisma.JobWhereInput[] = [];
  const years = Number(p.totalExperienceYears ?? 0);
  const roleOrSkill: Prisma.JobWhereInput[] = [
    ...p.preferredRoles.map((r) => ({ title: { contains: r, mode: "insensitive" as const } })),
    ...(p.skills.length ? [{ skills: { hasSome: spellings(p.skills) } }] : []),
  ];
  if (roleOrSkill.length) and.push({ OR: roleOrSkill });
  if (p.preferredLocations.length) {
    const places = p.preferredLocations.filter((l) => !isRemote(l));
    and.push({ OR: [{ workMode: "REMOTE" }, ...places.map((l) => ({ location: { contains: l, mode: "insensitive" as const } }))] });
  }
  if (p.preferredWorkModes.length) and.push({ workMode: { in: p.preferredWorkModes } });
  if (p.preferredJobTypes?.length) and.push({ employmentType: { in: p.preferredJobTypes } });
  and.push({ experienceMin: { lte: years } }, { OR: [{ experienceMax: null }, { experienceMax: { gte: Math.floor(years) } }] });
  if (p.expectedSalaryMin != null) {
    const min = p.expectedSalaryMin;
    and.push({
      OR: [
        { salaryPeriod: { not: "YEAR" } },
        { salaryMin: null, salaryMax: null },
        { salaryMax: { gte: min } },
        { salaryMax: null, salaryMin: { gte: min } },
      ],
    });
  }
  return and;
}

/**
 * How well a job fits the preferences, 0–100, and what matched (shown on the job card).
 * Weights: role 3, skills 3 (share of the job's skills the student has), location 2, job type, work mode,
 * salary and experience 1 each. Only preferences the student set, and that the job states, count;
 * experience always does.
 */
export function preferenceMatch(job: MatchJob, p: JobPreferences): { percent: number; matched: string[]; parts: MatchPart[] } {
  let score = 0, possible = 0;
  const matched: string[] = [];
  const parts: MatchPart[] = [];
  const add = (weight: number, share: number, label?: string | string[], part?: string) => {
    possible += weight;
    score += weight * share;
    if (part) parts.push({ label: part, percent: Math.round(share * 100) });
    if (share > 0 && label) matched.push(...(Array.isArray(label) ? label : [label]));
  };
  if (p.preferredRoles.length) {
    const role = p.preferredRoles.find((r) => job.title.toLowerCase().includes(r.toLowerCase()));
    add(3, role ? 1 : 0, role, "Role");
  }
  if (p.skills.length && job.skills.length) {
    const mine = new Set(p.skills.map((s) => s.toLowerCase()));
    const hits = job.skills.filter((s) => mine.has(s.toLowerCase()));
    add(3, hits.length / job.skills.length, hits, "Skills");
  }
  if (p.preferredLocations.length) {
    const place = p.preferredLocations.find((l) => !isRemote(l) && job.location.toLowerCase().includes(l.toLowerCase()));
    add(2, place || job.workMode === "REMOTE" ? 1 : 0, place ?? "Remote", "Location");
  }
  if (p.preferredJobTypes?.length) add(1, p.preferredJobTypes.includes(job.employmentType) ? 1 : 0, undefined, "Job type");
  if (p.preferredWorkModes.length) add(1, p.preferredWorkModes.includes(job.workMode) ? 1 : 0, undefined, "Work mode");
  const top = job.salaryMax ?? job.salaryMin;
  if (p.expectedSalaryMin != null && top != null && job.salaryPeriod === "YEAR") add(1, top >= p.expectedSalaryMin ? 1 : 0, undefined, "Salary");
  const years = Number(p.totalExperienceYears ?? 0);
  add(1, job.experienceMin <= years && (job.experienceMax == null || job.experienceMax >= Math.floor(years)) ? 1 : 0, undefined, "Experience");
  return { percent: Math.round((score / possible) * 100), matched, parts };
}
