import type { Job, StudentProfile } from "@prisma/client";

/** The Job Preferences a student saves; Find Jobs recommends jobs from them. */
export type JobPreferences = Pick<
  StudentProfile,
  "preferredRoles" | "preferredLocations" | "skills" | "totalExperienceYears" | "expectedSalaryMin" | "preferredWorkModes" | "preferredJobTypes"
>;

export type MatchJob = Pick<Job, "title" | "skills" | "location" | "workMode" | "employmentType" | "experienceMin" | "experienceMax" | "salaryMin" | "salaryMax" | "salaryPeriod">;

/** One criterion of the match and how far the job meets it (job detail page). */
export type MatchPart = { label: string; percent: number };

/** How much each criterion counts towards the match. */
const WEIGHT: Record<string, number> = { Role: 3, Skills: 3, Location: 2, "Job type": 1, "Work mode": 1, Salary: 1, Experience: 1 };

export const isRemote = (location: string) => /^remote$/i.test(location.trim());

/** True when the student has set anything to recommend on (experience alone is not enough). */
export function hasPreferences(p: JobPreferences) {
  return [p.preferredRoles, p.preferredLocations, p.skills, p.preferredWorkModes, p.preferredJobTypes ?? []].some((l) => l.length > 0) || p.expectedSalaryMin != null;
}

/** Says how senior or what kind of position, not which role. */
const LEVEL = new Set(["senior", "sr", "junior", "jr", "lead", "principal", "associate", "intern", "internship", "trainee", "graduate", "fresher", "entry", "level", "summer", "winter", "program", "programme", "i", "ii", "iii"]);
/** Work around software that isn't building it: only matches a role that names it too. */
const OTHER_WORK = new Set(["test", "testing", "tester", "qa", "quality", "support", "sales", "business"]);
/** Words that make an engineer a software engineer ("Design Engineer" is not one). */
const SOFTWARE = new Set(["software", "frontend", "backend", "fullstack", "web", "mobile", "android", "ios", "app", "application", "applications", "mern", "mean", "react", "angular", "vue", "node", "java", "javascript", "python", "php", "net", "golang", "ruby", "cloud", "devops", "platform", "api"]);

function roleWords(text: string) {
  return text.toLowerCase()
    .replace(/\bfront[\s-]?end\b/g, "frontend").replace(/\bback[\s-]?end\b/g, "backend").replace(/\bfull[\s-]?stack\b/g, "fullstack").replace(/\.js\b/g, "")
    .split(/[^a-z0-9+#]+/).filter((w) => w && !LEVEL.has(w))
    .map((w) => (/^(engineer|engineering|engineers|programmer|programming|developers|development)$/.test(w) ? (w.startsWith("eng") ? "engineer" : "developer") : w));
}

/**
 * True when a job title is the role a student wants: the words of one are all in the other, whatever
 * the level ("Frontend Developer" and "Senior Front-end Engineer"). "Software Engineer / Developer"
 * covers the software roles ("MERN Stack Developer"), but not "Software Tester" or "Design Engineer".
 */
export function roleMatches(role: string, title: string) {
  if (role.trim() && title.toLowerCase().includes(role.trim().toLowerCase())) return true;
  const r = roleWords(role), t = roleWords(title);
  if (!r.length || !t.length) return !t.length; // "Graduate Trainee" and "Summer Intern" name no role to disagree with
  const other = (w: string[]) => w.some((x) => OTHER_WORK.has(x));
  if (other(r) !== other(t)) return false;
  const builds = (w: string[]) => w.includes("engineer") || w.includes("developer");
  const general = (w: string[]) => w.length === 2 && w.includes("software") && builds(w);
  const isSoftware = (w: string[]) => w.includes("developer") || (w.includes("engineer") && w.some((x) => SOFTWARE.has(x)));
  if ((general(r) && isSoftware(t)) || (general(t) && isSoftware(r))) return true;
  const same = (w: string) => (w === "engineer" ? "developer" : w);
  const a = new Set(r.map(same)), b = new Set(t.map(same));
  return [...a].every((w) => b.has(w)) || [...b].every((w) => a.has(w));
}

/** One spelling per skill: "React", "react.js" and "ReactJS" are the same. */
export function skillKey(skill: string) {
  const s = skill.toLowerCase().replace(/[\s._-]+/g, "");
  return s.length > 4 && s.endsWith("js") ? s.slice(0, -2) : s;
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
  const add = (part: string, share: number, label?: string | string[]) => {
    const weight = WEIGHT[part]!;
    possible += weight;
    score += weight * share;
    parts.push({ label: part, percent: Math.round(share * 100) });
    if (share > 0 && label) matched.push(...(Array.isArray(label) ? label : [label]));
  };
  if (p.preferredRoles.length) {
    const role = p.preferredRoles.find((r) => roleMatches(r, job.title));
    add("Role", role ? 1 : 0, role);
  }
  if (p.skills.length && job.skills.length) {
    const mine = new Set(p.skills.map(skillKey));
    const hits = job.skills.filter((s) => mine.has(skillKey(s)));
    add("Skills", hits.length / job.skills.length, hits);
  }
  if (p.preferredLocations.length) {
    const place = p.preferredLocations.find((l) => !isRemote(l) && job.location.toLowerCase().includes(l.toLowerCase()));
    add("Location", place || job.workMode === "REMOTE" ? 1 : 0, place ?? "Remote");
  }
  if (p.preferredJobTypes?.length) add("Job type", p.preferredJobTypes.includes(job.employmentType) ? 1 : 0);
  if (p.preferredWorkModes.length) add("Work mode", p.preferredWorkModes.includes(job.workMode) ? 1 : 0);
  const top = job.salaryMax ?? job.salaryMin;
  if (p.expectedSalaryMin != null && top != null && job.salaryPeriod === "YEAR") add("Salary", top >= p.expectedSalaryMin ? 1 : 0);
  const years = Number(p.totalExperienceYears ?? 0);
  add("Experience", job.experienceMin <= years && (job.experienceMax == null || job.experienceMax >= Math.floor(years)) ? 1 : 0);
  return { percent: Math.round((score / possible) * 100), matched, parts };
}

/**
 * The match as points out of 100 (job detail page): what each criterion earned, the most it could, and so what
 * it costs. Rounded so that the points earned add up to the match rate and the most to 100.
 */
export function matchPoints({ percent, parts }: { percent: number; parts: MatchPart[] }) {
  const possible = parts.reduce((n, p) => n + WEIGHT[p.label]!, 0);
  const split = (total: number, share: (p: MatchPart) => number) => {
    const exact = parts.map((p) => (100 * WEIGHT[p.label]! * share(p)) / possible);
    const points = exact.map(Math.floor);
    // The points lost to rounding down go to the largest remainders.
    const order = exact.map((v, i) => i).filter((i) => exact[i]! > 0).sort((a, b) => exact[b]! - points[b]! - (exact[a]! - points[a]!));
    for (let left = total - points.reduce((a, b) => a + b, 0), i = 0; left > 0 && i < order.length; left--, i++) points[order[i]!]!++;
    return points;
  };
  const earned = split(percent, (p) => p.percent / 100), lost = split(100 - percent, (p) => 1 - p.percent / 100);
  return parts.map((p, i) => ({ ...p, earned: earned[i]!, lost: lost[i]!, max: earned[i]! + lost[i]! }));
}
