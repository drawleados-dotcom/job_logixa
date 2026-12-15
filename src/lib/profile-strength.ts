/**
 * Profile strength, from the inputs a student has actually filled in.
 *
 * Every section has a fixed list of required inputs (its minimum criteria). Its percentage is
 *   required inputs filled / required inputs × 100
 * and it is Done only at 100%. The overall percentage is the same over every counted section:
 *   all required inputs filled / all required inputs × 100
 * Other fields (headline, 10th score, …) are welcome but don't count either way. Optional sections
 * (Coding, Documents) and Experience for a fresher are left out, so they never lower it.
 * Used by the profile page, the account menu ring and analytics.
 */

export const STRENGTH_SECTIONS = [
  { id: "personal", label: "Personal" },
  { id: "academic", label: "Academic" },
  { id: "skills", label: "Skills" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "coding", label: "Coding" },
  { id: "resume", label: "Resume" },
  { id: "documents", label: "Documents" },
  { id: "links", label: "Links" },
] as const;
export type StrengthSectionId = (typeof STRENGTH_SECTIONS)[number]["id"];

/** Skills: this many are required. */
export const MIN_SKILLS = 3;
/** Projects: this many complete projects are Done (more are welcome but not needed). */
export const MIN_PROJECTS = 2;
/** Resume files that count (the upload accepts only these). */
export const RESUME_TYPES = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"];

type Experience = { kind?: string | null; title?: string | null; company?: string | null; location?: string | null; startDate?: Date | string | null; endDate?: Date | string | null; current?: boolean | null };
type Project = { title?: string | null; description?: string | null; skills?: string[] | null };

export type StrengthInput = {
  name?: string | null;
  phone?: string | null;
  headline?: string | null; bio?: string | null; dateOfBirth?: Date | string | null; gender?: string | null;
  city?: string | null; state?: string | null; pincode?: string | null; country?: string | null;
  collegeId?: string | null; collegeName?: string | null; degree?: string | null; branch?: string | null;
  cgpa?: number | null; graduationYear?: number | null; percentage10?: number | null; percentage12?: number | null;
  skills: string[]; skillDetails: { name: string }[];
  experiences: Experience[]; fresher?: boolean | null;
  projects: Project[];
  codingProfiles: { handle: string; url?: string | null }[];
  resumeTypes: string[];
  documentCount: number;
  linkedinUrl?: string | null; githubUrl?: string | null; facebookUrl?: string | null; websiteUrl?: string | null;
};

/**
 * done: green. partial: some inputs filled (proportional bar). empty: nothing filled (grey).
 * reminder: an optional section left empty, shown red as a reminder only.
 */
export type StrengthStatus = "done" | "partial" | "empty" | "reminder";
export type StrengthSection = {
  id: StrengthSectionId; label: string;
  filled: number; total: number; percent: number; done: boolean; status: StrengthStatus;
  /** Optional sections, and Experience for a fresher, are left out of the overall percentage. */
  counted: boolean; optional: boolean;
  /** What would raise this section (also the "Complete your profile" chips). */
  missing: string[];
  /** Shown instead of a percentage, e.g. "Fresher" or "Optional". */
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

/** A Facebook profile or page URL. */
export const isFacebookUrl = (v: string) => isHttpUrl(v) && (onHost(v, "facebook.com") || onHost(v, "fb.com")) && new URL(v).pathname.replace(/\//g, "").length > 0;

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

/** A section is Done when every required input is filled (and `extra` holds, e.g. no invalid optional link). */
function section(id: StrengthSectionId, inputs: [string, boolean][], extraOk = true): StrengthSection {
  const f = inputs.filter(([, ok]) => ok).length;
  const isDone = f === inputs.length && extraOk;
  return {
    id, label: STRENGTH_SECTIONS.find((s) => s.id === id)!.label,
    filled: f, total: inputs.length, percent: pct(f, inputs.length), done: isDone,
    status: isDone ? "done" : f > 0 ? "partial" : "empty",
    counted: true, optional: false,
    missing: inputs.filter(([, ok]) => !ok).map(([label]) => label),
  };
}

export function profileStrength(p: StrengthInput): { percent: number; sections: StrengthSection[]; missing: string[]; done: number; counted: number } {
  // Required: name, mobile, date of birth, gender, city. Headline, about me and the rest of the address are optional.
  const personal = section("personal", [
    ["Full name", filled(p.name)],
    ["Mobile number", filled(p.phone)],
    ["Date of birth", filled(p.dateOfBirth)],
    ["Gender", filled(p.gender)],
    ["City", filled(p.city)],
  ]);

  // Required: the 5 placement essentials. 10th / 12th scores are optional.
  const academic = section("academic", [
    ["Institution", filled(p.collegeId) || filled(p.collegeName)],
    ["Degree", filled(p.degree)],
    ["Branch", filled(p.branch)],
    ["CGPA", p.cgpa != null],
    ["Graduation year", p.graduationYear != null],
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
    experience = section("experience", inputs, p.experiences.length > 0);
    if (!p.experiences.length) experience.missing = ["Experience, or mark yourself a fresher"];
  }

  // The two most complete projects count; a missing one counts as empty.
  const best = [...p.projects].map(projectInputs).sort((a, b) => b.filter(([, ok]) => ok).length - a.filter(([, ok]) => ok).length).slice(0, MIN_PROJECTS);
  while (best.length < MIN_PROJECTS) best.push(projectInputs({}));
  const projects = section("projects", best.flatMap((inputs, i) => inputs.map(([l, ok]) => [`${l} (project ${i + 1})`, ok] as [string, boolean])));
  const complete = best.filter((inputs) => inputs.every(([, ok]) => ok)).length;
  if (!projects.done) projects.missing = [complete === 0 && p.projects.length === 0 ? `${MIN_PROJECTS} projects` : `Complete ${MIN_PROJECTS - complete} more project${MIN_PROJECTS - complete === 1 ? "" : "s"}`];

  const resume = section("resume", [["Resume", p.resumeTypes.some((t) => RESUME_TYPES.includes(t))]]);

  // LinkedIn is the required link. GitHub, Facebook and a portfolio are optional: not counted, but a filled
  // one must be valid. HackerRank and LeetCode links are coding profiles (the Coding section).
  const badOptional = p.githubUrl && !isGitHubUrl(p.githubUrl) ? "A valid GitHub link"
    : p.facebookUrl && !isFacebookUrl(p.facebookUrl) ? "A valid Facebook link"
    : p.websiteUrl && !isHttpUrl(p.websiteUrl) ? "A valid portfolio link" : null;
  const links = section("links", [["LinkedIn profile", !!p.linkedinUrl && isLinkedInUrl(p.linkedinUrl)]], !badOptional);
  if (badOptional) { links.missing.push(badOptional); if (links.status === "done") links.status = "partial"; }

  // Optional: never counted. Coding is green once added; Documents are red as a reminder until one is uploaded.
  const codingCount = p.codingProfiles.filter((c) => c.handle.trim() && (!c.url || isHttpUrl(c.url))).length;
  const coding: StrengthSection = { ...section("coding", [["Coding profile", codingCount > 0]]), counted: false, optional: true, missing: [], note: "Optional" };
  if (!coding.done) coding.status = "empty";
  const documents: StrengthSection = { ...section("documents", [["Documents", p.documentCount > 0]]), counted: false, optional: true, missing: [], note: "Optional" };
  if (!documents.done) documents.status = "reminder";

  const sections = [personal, academic, skills, experience, projects, coding, resume, documents, links];
  const counted = sections.filter((s) => s.counted);
  const f = counted.reduce((n, s) => n + s.filled, 0);
  const t = counted.reduce((n, s) => n + s.total, 0);
  return {
    percent: pct(f, t),
    sections,
    // Everything that would still raise the overall percentage (a Done section can still have some).
    missing: counted.flatMap((s) => s.missing),
    done: counted.filter((s) => s.done).length,
    counted: counted.length,
  };
}
