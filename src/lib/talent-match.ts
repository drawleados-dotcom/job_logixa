import { skillKey } from "./services/job-match";

/**
 * Talent Discovery: how well a candidate fits a job's requirements, and which of their skills are
 * verified. No database here.
 *
 * A skill is verified when something besides the skills list backs it: the candidate's default
 * resume, one of their published projects, or a certification named after it.
 *
 * Match (0–100): required skills 60, preferred skills 15, eligibility 25 (degree, batch, CGPA).
 * A required or preferred skill counts in full when verified and 70% when only listed. Parts the
 * job doesn't state are left out and the rest scaled up.
 */

export const AVAILABILITY_LABEL: Record<string, string> = {
  IMMEDIATE: "Immediately", AFTER_GRADUATION: "After graduation", NOTICE_PERIOD: "After notice period", FROM_DATE: "From a date",
};

export type TalentCandidate = {
  skills: string[];
  degree: string | null;
  graduationYear: number | null;
  cgpa: number | null;
  /** Evidence: default resume skills, published project skills, certification names. */
  resumeSkills: string[];
  projectSkills: string[];
  certifications: string[];
};
export type TalentJob = { id: string; title: string; skills: string[]; preferredSkills: string[]; eligibleDegrees: string[]; graduationYears: number[]; minCgpa: number | null };

export function verifiedSkills(c: Pick<TalentCandidate, "skills" | "resumeSkills" | "projectSkills" | "certifications">): string[] {
  const evidence = new Set([...c.resumeSkills, ...c.projectSkills].map(skillKey));
  const certs = c.certifications.map((n) => n.toLowerCase());
  return c.skills.filter((s) => evidence.has(skillKey(s)) || certs.some((n) => n.includes(s.toLowerCase())));
}

export type TalentMatch = { jobId: string; jobTitle: string; percent: number; matched: string[]; missing: string[] };

export function talentMatch(job: TalentJob, c: TalentCandidate, verified = verifiedSkills(c)): TalentMatch {
  const listed = new Set(c.skills.map(skillKey));
  const checked = new Set(verified.map(skillKey));
  const credit = (s: string) => (checked.has(skillKey(s)) ? 1 : listed.has(skillKey(s)) ? 0.7 : 0);
  let score = 0, possible = 0;
  const add = (weight: number, share: number) => { possible += weight; score += weight * share; };
  if (job.skills.length) add(60, job.skills.reduce((n, s) => n + credit(s), 0) / job.skills.length);
  if (job.preferredSkills.length) add(15, job.preferredSkills.reduce((n, s) => n + credit(s), 0) / job.preferredSkills.length);
  const checks: boolean[] = [];
  if (job.eligibleDegrees.length) checks.push(!!c.degree && job.eligibleDegrees.some((d) => d.toLowerCase() === c.degree!.toLowerCase()));
  if (job.graduationYears.length) checks.push(c.graduationYear != null && job.graduationYears.includes(c.graduationYear));
  if (job.minCgpa != null) checks.push(c.cgpa != null && c.cgpa >= job.minCgpa);
  if (checks.length) add(25, checks.filter(Boolean).length / checks.length);
  const wanted = [...job.skills, ...job.preferredSkills];
  return {
    jobId: job.id, jobTitle: job.title,
    percent: possible ? Math.round((score / possible) * 100) : 0,
    matched: wanted.filter((s) => listed.has(skillKey(s))),
    missing: job.skills.filter((s) => !listed.has(skillKey(s))),
  };
}

/** The job the candidate fits best (ties: the first job given). */
export function bestMatch(jobs: TalentJob[], c: TalentCandidate, verified = verifiedSkills(c)): TalentMatch | null {
  let best: TalentMatch | null = null;
  for (const j of jobs) {
    const m = talentMatch(j, c, verified);
    if (!best || m.percent > best.percent) best = m;
  }
  return best;
}
