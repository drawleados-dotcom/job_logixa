import { skillKey } from "@/lib/services/job-match";
import { aliasRegex, lookupSkill, maskLinks, matchHeading, normalizeText } from "./analyze";
import { SKILLS } from "./dictionaries";

const MAX_SKILLS = 80;

/**
 * The skills a resume shows: every skill on the skill list that it names anywhere, then whatever else
 * it lists under a Skills heading. Runs on our own server; nothing is sent anywhere.
 */
export function readSkills(raw: string): string[] {
  const text = maskLinks(normalizeText(raw));
  const known = SKILLS.filter((s) => s.aliases.some((a) => aliasRegex(a).test(text)));
  const listed: string[] = [];
  let inSkills = false;
  for (const line of text.split("\n")) {
    const heading = matchHeading(line);
    if (heading) inSkills = heading.key === "skills";
    if (!inSkills) continue;
    const content = heading ? heading.inline ?? "" : line.replace(/^[^:,]{2,40}:\s*/, ""); // "Languages: Java, C"
    for (const part of content.split(/[,|•;\t()]|\s{2,}|\s[-–]\s/)) {
      const item = part.trim().replace(/[.:]+$/, "");
      if (item.length < 2 || item.length > 40 || item.split(/\s+/).length > 4 || !/[A-Za-z]/.test(item)) continue;
      if (!known.some((s) => s.aliases.some((a) => aliasRegex(a).test(item)))) listed.push(item);
    }
  }
  return uniqueSkills([...known.filter((s) => !s.soft).map((s) => s.name), ...listed, ...known.filter((s) => s.soft).map((s) => s.name)]);
}

/** One spelling per skill, across the skill list's other names for it too ("NodeJS", "node js" and "Node.js"). */
export const keyOf = (skill: string) => skillKey(lookupSkill(skill)?.name ?? skill);

export function uniqueSkills(skills: string[]) {
  const seen = new Set<string>();
  return skills.filter((s) => { const k = keyOf(s); return !seen.has(k) && !!seen.add(k); }).slice(0, MAX_SKILLS);
}

/** How many of a job's skills the student has: the share (0–100) and which. Null when the job lists none. */
export function skillsMatch(jobSkills: string[], mine: string[]) {
  if (!jobSkills.length) return null;
  const have = new Set(mine.map(keyOf));
  const matched = jobSkills.filter((s) => have.has(keyOf(s)));
  return { percent: Math.round((matched.length / jobSkills.length) * 100), matched };
}
