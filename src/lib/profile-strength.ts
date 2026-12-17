/**
 * Profile strength, from the inputs a student has actually filled in.
 *
 * Every section has a fixed list of required inputs. Its percentage is
 *   required inputs filled / required inputs × 100
 * and it is Done only at 100%. The overall percentage is the same over every counted section:
 *   all required inputs filled / all required inputs × 100
 * Experience is left out for a fresher, so it never lowers it. Links are all optional: without any, the
 * section is left out too.
 * Used by the profile page, the account menu ring and analytics.
 */

export const STRENGTH_SECTIONS = [
  { id: "personal", label: "Personal" },
  { id: "academic", label: "Academic" },
  { id: "skills", label: "Skills" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "links", label: "Links" },
] as const;
export type StrengthSectionId = (typeof STRENGTH_SECTIONS)[number]["id"];

/** Skills: this many are required. */
export const MIN_SKILLS = 3;
/** Projects: this many complete projects are Done (more are welcome but not needed). */
export const MIN_PROJECTS = 2;

type Experience = { kind?: string | null; title?: string | null; company?: string | null; location?: string | null; startDate?: Date | string | null; endDate?: Date | string | null; current?: boolean | null };
type Project = { title?: string | null; description?: string | null; skills?: string[] | null };

export type StrengthInput = {
  name?: string | null;
  phone?: string | null;
  headline?: string | null; bio?: string | null; dateOfBirth?: Date | string | null; gender?: string | null;
  addressLine?: string | null; city?: string | null; state?: string | null; pincode?: string | null; country?: string | null;
  collegeId?: string | null; collegeName?: string | null; degree?: string | null; branch?: string | null;
  cgpa?: number | null; graduationYear?: number | null; percentage10?: number | null; percentage12?: number | null;
  skills: string[]; skillDetails: { name: string }[];
  experiences: Experience[]; fresher?: boolean | null;
  projects: Project[];
  linkedinUrl?: string | null; githubUrl?: string | null; websiteUrl?: string | null;
};

/** done: 100% (green). incomplete: below 100% (red). */
export type StrengthStatus = "done" | "incomplete";
export type StrengthSection = {
  id: StrengthSectionId; label: string;
  filled: number; total: number; percent: number; done: boolean; status: StrengthStatus;
  /** Experience for a fresher, and Links with nothing to fix, are left out of the overall percentage. */
  counted: boolean;
  /** What would raise this section (listed under "What to update" on the profile page). */
  missing: string[];
  /** Shown instead of a percentage, e.g. "Fresher". */
  note?: string;
};

const filled = (v: unknown) => (typeof v === "string" ? v.trim().length > 0 : v != null);
const pct = (f: number, t: number) => (t ? Math.min(100, Math.floor((f / t) * 100)) : 100);

export function isHttpUrl(v: string) {
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".");
  } catch { return false; }
}
export const onHost = (v: string, host: string) => {
  try { const h = new URL(v).hostname.toLowerCase(); return h === host || h.endsWith(`.${host}`); } catch { return false; }
};
/** A LinkedIn profile URL (linkedin.com/in/…). */
export const isLinkedInUrl = (v: string) => isHttpUrl(v) && onHost(v, "linkedin.com") && /^\/in\/[^/]+/i.test(new URL(v).pathname);
/** A GitHub profile or repository URL. */
export const isGitHubUrl = (v: string) => isHttpUrl(v) && onHost(v, "github.com") && new URL(v).pathname.replace(/\//g, "").length > 0;

/** The inputs of one experience entry that count: End date doesn't apply while working there; "What you did" is optional. */
export function experienceInputs(e: Experience): [string, boolean][] {
  return [
    ["Type", filled(e.kind)],
    ["Role", filled(e.title)],
    ["Company", filled(e.company)],
    ["Location", filled(e.location)],
    ["Start date", filled(e.startDate)],
    ...(e.current ? [] : [["End date", filled(e.endDate)] as [string, boolean]]),
  ];
}
/** A project is complete with a title, a description and the skills used. */
export function projectInputs(p: Project): [string, boolean][] {
  return [["Title", filled(p.title)], ["Description", filled(p.description)], ["Skills used", (p.skills ?? []).some((s) => s.trim())]];
}

/** A section is Done when every required input is filled. */
function section(id: StrengthSectionId, inputs: [string, boolean][]): StrengthSection {
  const f = inputs.filter(([, ok]) => ok).length;
  const isDone = f === inputs.length;
  return {
    id, label: STRENGTH_SECTIONS.find((s) => s.id === id)!.label,
    filled: f, total: inputs.length, percent: pct(f, inputs.length), done: isDone,
    status: isDone ? "done" : "incomplete",
    counted: true,
    missing: inputs.filter(([, ok]) => !ok).map(([label]) => label),
  };
}

export function profileStrength(p: StrengthInput): { percent: number; sections: StrengthSection[]; missing: string[]; done: number; counted: number } {
  const personal = section("personal", [
    ["Full name", filled(p.name)],
    ["Mobile number", filled(p.phone)],
    ["Headline", filled(p.headline)],
    ["About me", filled(p.bio)],
    ["Date of birth", filled(p.dateOfBirth)],
    ["Gender", filled(p.gender)],
    ["Address", filled(p.addressLine)],
    ["City", filled(p.city)],
    ["State", filled(p.state)],
    ["PIN code", filled(p.pincode)],
    ["Country", filled(p.country)],
  ]);

  // Active backlogs always has a value (0 unless changed), so it isn't listed.
  const academic = section("academic", [
    ["Institution", filled(p.collegeId) || filled(p.collegeName)],
    ["Degree", filled(p.degree)],
    ["Branch", filled(p.branch)],
    ["CGPA", p.cgpa != null],
    ["Graduation year", p.graduationYear != null],
    ["10th score", p.percentage10 != null],
    ["12th / diploma score", p.percentage12 != null],
  ]);

  const skillCount = (p.skillDetails.length ? p.skillDetails.map((s) => s.name) : p.skills).filter((s) => s.trim()).length;
  const skills = section("skills", Array.from({ length: MIN_SKILLS }, (_, i) => [`Skill ${i + 1}`, i < skillCount] as [string, boolean]));
  skills.missing = skillCount >= MIN_SKILLS ? [] : [`${MIN_SKILLS - skillCount} more skill${MIN_SKILLS - skillCount === 1 ? "" : "s"}`];

  // A fresher (no entries) is complete and left out of the overall percentage. Without entries and
  // without "fresher", one empty entry's inputs count, so the section shows as not started.
  let experience: StrengthSection;
  if (p.fresher && p.experiences.length === 0) {
    experience = { ...section("experience", []), counted: false, note: "Fresher" };
  } else {
    const entries = p.experiences.length ? p.experiences : [{}];
    const inputs = entries.flatMap((e, i) => experienceInputs(e).map(([l, ok]) => [entries.length > 1 ? `${l} (experience ${i + 1})` : l, ok] as [string, boolean]));
    experience = section("experience", inputs);
    if (!p.experiences.length) experience.missing = ["Experience, or mark yourself a fresher"];
  }

  // The two most complete projects count; a missing one counts as empty.
  const best = [...p.projects].map(projectInputs).sort((a, b) => b.filter(([, ok]) => ok).length - a.filter(([, ok]) => ok).length).slice(0, MIN_PROJECTS);
  while (best.length < MIN_PROJECTS) best.push(projectInputs({}));
  const projects = section("projects", best.flatMap((inputs, i) => inputs.map(([l, ok]) => [`${l} (project ${i + 1})`, ok] as [string, boolean])));
  const complete = best.filter((inputs) => inputs.every(([, ok]) => ok)).length;
  if (!projects.done) projects.missing = [complete === 0 && p.projects.length === 0 ? `${MIN_PROJECTS} projects` : `Complete ${MIN_PROJECTS - complete} more project${MIN_PROJECTS - complete === 1 ? "" : "s"}`];

  // Every link is optional, so none is ever missing. An invalid one saved earlier counts as an input to
  // fix. HackerRank and LeetCode links are checked when they are saved.
  const wrongLinks: [string, boolean][] = [
    ...(p.linkedinUrl && !isLinkedInUrl(p.linkedinUrl) ? [["A valid LinkedIn profile link", false] as [string, boolean]] : []),
    ...(p.githubUrl && !isGitHubUrl(p.githubUrl) ? [["A valid GitHub link", false] as [string, boolean]] : []),
    ...(p.websiteUrl && !isHttpUrl(p.websiteUrl) ? [["A valid portfolio link", false] as [string, boolean]] : []),
  ];
  const links = { ...section("links", wrongLinks), counted: wrongLinks.length > 0 };

  const sections = [personal, academic, skills, experience, projects, links];
  const counted = sections.filter((s) => s.counted);
  const f = counted.reduce((n, s) => n + s.filled, 0);
  const t = counted.reduce((n, s) => n + s.total, 0);
  return {
    percent: pct(f, t),
    sections,
    // Everything still needed for 100%.
    missing: counted.flatMap((s) => s.missing),
    done: counted.filter((s) => s.done).length,
    counted: counted.length,
  };
}

/** Personal inputs that aren't simply "personal details" in completionMessage. */
const PERSONAL_GROUP: Record<string, string> = {
  "Mobile number": "mobile number", "Headline": "professional headline", "About me": "summary",
  "Address": "address", "City": "address", "State": "address", "PIN code": "address", "Country": "address",
};
const SECTION_GROUP: Record<StrengthSectionId, string> = {
  personal: "personal details", academic: "education details", skills: "skills", experience: "experience", projects: "projects", links: "profile links",
};

/** "Your profile is 91% complete. Add your professional headline, summary and education details to improve your profile visibility." */
export function completionMessage({ percent, sections }: Pick<ReturnType<typeof profileStrength>, "percent" | "sections">) {
  const groups = [...new Set(sections.filter((s) => s.counted).flatMap((s) => s.missing.map((m) => (s.id === "personal" && PERSONAL_GROUP[m]) || SECTION_GROUP[s.id])))];
  if (!groups.length) return "Your profile is complete.";
  // More than four would be a list, not a sentence. My Profile shows everything that is missing.
  const named = groups.length > 4 ? [...groups.slice(0, 3), "other details"] : groups;
  const list = named.length < 3 ? named.join(" and ") : `${named.slice(0, -1).join(", ")} and ${named.at(-1)}`;
  return `Your profile is ${percent}% complete. Add your ${list} to improve your profile visibility.`;
}
