import { SKILLS } from "@/lib/ats/dictionaries";

export type SkillCategory = "TECHNICAL" | "TOOL";
export type SkillOption = { name: string; category: SkillCategory };

/** Dictionary skills that are tools; every other one is a technical skill. */
const TOOLS = new Set([
  "Webpack", "Vite", "Figma", "Power BI", "Tableau", "Excel", "Docker", "Kubernetes", "Terraform", "Jenkins", "Git", "GitHub", "GitLab", "Ansible", "Nginx",
  "Jest", "Selenium", "Cypress", "Playwright", "JUnit", "Postman", "Jira", "AutoCAD", "SolidWorks", "ANSYS", "CATIA", "Google Analytics", "Salesforce", "SAP", "Tally",
  "Photoshop", "Illustrator", "Canva", "MS Office", "PowerPoint",
]);

/** Spelling-insensitive key: "java script" = "JavaScript", "react.js" = "ReactJS" (C, C++ and C# stay apart). */
const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}+#]/gu, "");

const OPTIONS = SKILLS.filter((s) => !s.soft)
  .map((s) => ({ name: s.name, category: (TOOLS.has(s.name) ? "TOOL" : "TECHNICAL") as SkillCategory, keys: [...new Set([s.name, ...s.aliases].map(key))] }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** The listed skill that this text names, by name or alias ("k8s" → Kubernetes). */
export const findSkill = (text: string) => OPTIONS.find((o) => key(o.name) === key(text)) ?? OPTIONS.find((o) => o.keys.includes(key(text)));

/** True when the skill is already in the list, under any spelling. */
export function hasSkill(chosen: string[], text: string) {
  const id = (s: string) => findSkill(s)?.name ?? (key(s) || s.trim().toLowerCase());
  return chosen.some((c) => id(c) === id(text));
}

/** Skills for the dropdown: not chosen yet and matching the text, names that start with it first. */
export function skillOptions(query: string, chosen: string[]): SkillOption[] {
  const q = key(query);
  const taken = new Set(chosen.map((c) => findSkill(c)?.name));
  const rank = (o: (typeof OPTIONS)[number]) => (key(o.name).startsWith(q) ? 0 : o.keys.some((k) => k.startsWith(q)) ? 1 : key(o.name).includes(q) ? 2 : 3);
  return OPTIONS.filter((o) => !taken.has(o.name))
    .map((o) => ({ o, r: query.trim() ? (q ? rank(o) : 3) : 0 }))
    .filter((x) => x.r < 3)
    .sort((a, b) => a.r - b.r)
    .map(({ o }) => ({ name: o.name, category: o.category }));
}
