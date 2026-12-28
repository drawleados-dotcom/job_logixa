import { hasMetric, rewriteBullet } from "./analyze";
import type { AtsReport } from "./types";

/**
 * Improve Resume and the score breakdown, worked out by rules from what the student already wrote.
 * Nothing here adds a fact: what is missing is asked for instead.
 */

const CREDIT = { pass: 1, warn: 0.5, fail: 0 } as const;
/** The checks behind each line of the breakdown. */
const BREAKDOWN: { label: string; checks: string[] }[] = [
  { label: "Contact", checks: ["name", "title-line", "email", "phone", "linkedin", "location", "portfolio"] },
  { label: "Summary", checks: ["summary"] },
  { label: "Skills", checks: ["skills", "skills-count", "skills-shown"] },
  { label: "Projects & experience", checks: ["experience", "description-quality", "bullets", "action-verbs", "metrics", "weak-phrases"] },
  { label: "Education", checks: ["education"] },
  { label: "Readability", checks: ["file-type", "readable", "scanned", "encoding", "columns", "tables", "text-boxes", "header-footer", "graphics", "symbols", "headings"] },
  { label: "Achievements", checks: ["extras"] },
];

/** How a resume does in each area, out of 100, from the checks of its report. */
export function resumeBreakdown(report: Pick<AtsReport, "checks">) {
  return BREAKDOWN.flatMap(({ label, checks }) => {
    const found = report.checks.filter((c) => checks.includes(c.id));
    const total = found.reduce((n, c) => n + c.weight, 0);
    if (!total) return [];
    return [{ label, score: Math.round((100 * found.reduce((n, c) => n + c.weight * (c.credit ?? CREDIT[c.status]), 0)) / total) }];
  });
}

/** The same text with weak openings replaced, or null when there is nothing to change. */
export function tidyWording(text: string): string | null {
  const out = text.split("\n").map((line) => {
    // The rules also ask for a result, in [brackets]: that is the student's to add, so it is left out here.
    const s = rewriteBullet(line)?.suggestion.replace(/\s+—\s+\[add[^\]]*\]$/i, "");
    return !s || s === line.trim().replace(/[.;]$/, "") ? line : /\.$/.test(line.trim()) ? `${s}.` : s;
  }).join("\n");
  return out === text ? null : out;
}

export type Suggestion = {
  /** "summary", or the project's or experience's id. */
  id: string;
  title: string;
  about?: string;
  current: string;
  /** The new wording, ready to use, or null when only the student can write it. */
  suggested: string | null;
  /** What to add. Shown with or without new wording. */
  tip?: string;
  ai?: boolean;
};
export type SuggestionSource = {
  summary: string; skills: string[]; role: string | null; branch: string | null; graduationYear: number | null;
  items: { id: string; kind: "project" | "experience"; title: string; text: string }[];
};

const listed = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(", ")} and ${x.at(-1)}` : x[0] ?? "");
const article = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");

/** A plain summary from the profile's own facts, when there are enough of them. */
function plainSummary(d: SuggestionSource, now: Date) {
  if (d.skills.length < 2) return null;
  const who = d.branch ? `${d.branch} ${d.graduationYear && d.graduationYear > now.getFullYear() ? "student" : "graduate"}` : "Graduate";
  return `${who} skilled in ${listed(d.skills.slice(0, 4))}${d.role ? `, looking for ${article(d.role)} ${d.role} role` : ""}.`;
}

export function suggestImprovements(d: SuggestionSource, now = new Date()): Suggestion[] {
  const out: Suggestion[] = [];
  const summary = d.summary.trim(), named = d.skills.filter((s) => summary.toLowerCase().includes(s.toLowerCase())).length;
  if (summary.length < 60 || (named === 0 && summary.length < 160)) {
    const suggested = plainSummary(d, now);
    if (suggested !== summary) out.push({ id: "summary", title: "Professional Summary", current: summary, suggested, tip: "Say who you are, your strongest skills and the role you want, in two or three lines." });
  }
  for (const x of d.items) {
    const title = x.kind === "project" ? "Project Description" : "Experience Description";
    if (!x.text.trim()) { out.push({ id: x.id, title, about: x.title, current: "", suggested: null, tip: "Say what you built, the tools you used and what came of it." }); continue; }
    const suggested = tidyWording(x.text), evidence = hasMetric(x.text);
    if (!suggested && evidence) continue;
    out.push({
      id: x.id, title: suggested ? title : "Achievement Evidence", about: x.title, current: x.text, suggested,
      tip: evidence ? undefined : "No measurable result yet. Add one you can support, such as the size of the data, the number of users or the time saved.",
    });
  }
  return out;
}

/** Numbers in `to` that `from` doesn't have. New wording must not bring in figures of its own. */
export function newNumbers(from: string, to: string) {
  const numbers = (s: string) => (s.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]/g, ""));
  const known = new Set(numbers(from));
  return numbers(to).filter((n) => !known.has(n));
}
