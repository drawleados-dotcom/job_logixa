import type { AtsReport, KeywordResult } from "./types";

/** Goes up when the scoring changes: scores kept from an older version are worked out again (rescoreOutdated). */
export const ATS_VERSION = 2;
/** Checked, and found not to be a resume. */
export const isNotResume = (r: { atsScore: number | null; atsVersion: number | null }) => r.atsScore === null && r.atsVersion === ATS_VERSION;

/** Words and colours for an ATS score (0–100), shared by the report and the Resumes page. */
export function scoreLabel(score: number) {
  return score >= 80 ? "Excellent" : score >= 65 ? "Good" : score >= 50 ? "Needs work" : "Poor";
}
export function scoreTone(score: number): "success" | "default" | "warning" | "destructive" {
  return score >= 80 ? "success" : score >= 65 ? "default" : score >= 50 ? "warning" : "destructive";
}

export type SkillsMatch = { percent: number; required: KeywordResult[]; other: KeywordResult[]; matched: string[]; missing: string[] };

/** How well the resume covers the job's skills: required (and preferred) skills first, then skills read from the description. */
export function skillsMatch(report: AtsReport): SkillsMatch | null {
  const m = report.match;
  if (!m) return null;
  const skills = m.keywords.filter((k) => k.kind !== "keyword");
  const required = skills.filter((k) => k.kind === "required" || k.kind === "preferred");
  const other = skills.filter((k) => k.kind === "skill" || k.kind === "soft");
  const scored = required.length ? required : skills;
  const total = scored.reduce((n, k) => n + k.weight, 0);
  const percent = total ? Math.round((100 * scored.filter((k) => k.found).reduce((n, k) => n + k.weight, 0)) / total) : 0;
  return { percent, required, other, matched: scored.filter((k) => k.found).map((k) => k.name), missing: scored.filter((k) => !k.found).map((k) => k.name) };
}
