/**
 * Profile strength: the nine sections of My Profile, each complete only when its minimum is met
 * with valid values. The percentage is the share of complete sections, so 100% means every
 * section is complete. Used by the profile page, the account menu ring and analytics.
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

export const MIN_SKILLS = 5;
export const MIN_PROJECTS = 1;
/** Documents every student must upload (by document type). */
export const REQUIRED_DOCUMENTS = [
  { kind: "MARKSHEET", label: "Mark sheet" },
  { kind: "ID_PROOF", label: "ID proof" },
] as const;

export type StrengthInput = {
  name?: string | null;
  phone?: string | null;
  headline?: string | null; bio?: string | null; dateOfBirth?: Date | string | null; gender?: string | null;
  city?: string | null; state?: string | null; pincode?: string | null; country?: string | null;
  collegeId?: string | null; collegeName?: string | null; degree?: string | null; branch?: string | null;
  cgpa?: number | null; graduationYear?: number | null;
  percentage10?: number | null; percentage12?: number | null;
  skills: string[]; skillDetails: { name: string }[];
  experienceCount: number; fresher?: boolean | null;
  projectCount: number;
  codingProfiles: { handle: string; url?: string | null }[]; noCodingProfiles?: boolean | null;
  resumeCount: number;
  documentKinds: string[];
  linkedinUrl?: string | null; githubUrl?: string | null; websiteUrl?: string | null;
};

export type StrengthSection = { id: StrengthSectionId; label: string; done: boolean; missing: string[] };

const filled = (v: unknown) => (typeof v === "string" ? v.trim().length > 0 : v != null);

export function isHttpUrl(v: string) {
  try {
    const u = new URL(v);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".");
  } catch { return false; }
}
const onHost = (v: string, host: string) => {
  try { const h = new URL(v).hostname.toLowerCase(); return h === host || h.endsWith(`.${host}`); } catch { return false; }
};
/** A LinkedIn profile URL (linkedin.com/in/…). */
export const isLinkedInUrl = (v: string) => isHttpUrl(v) && onHost(v, "linkedin.com") && /^\/in\/[^/]+/i.test(new URL(v).pathname);
/** A GitHub profile or repository URL. */
export const isGitHubUrl = (v: string) => isHttpUrl(v) && onHost(v, "github.com") && new URL(v).pathname.replace(/\//g, "").length > 0;

export function profileStrength(p: StrengthInput): { percent: number; sections: StrengthSection[]; missing: string[] } {
  const need = (checks: [string, boolean][]) => checks.filter(([, ok]) => !ok).map(([label]) => label);

  const skillCount = p.skillDetails.length ? p.skillDetails.filter((s) => s.name.trim()).length : p.skills.filter((s) => s.trim()).length;
  const kinds = new Set(p.documentKinds);
  const coding = p.codingProfiles.filter((c) => c.handle.trim() && (!c.url || isHttpUrl(c.url)));
  const optionalLink = (v: string | null | undefined, ok: (v: string) => boolean) => !v || ok(v);

  const missing: Record<StrengthSectionId, string[]> = {
    personal: need([
      ["Full name", filled(p.name) && p.name!.trim().length >= 2],
      ["Headline", filled(p.headline)],
      ["About me", filled(p.bio)],
      ["Date of birth", filled(p.dateOfBirth)],
      ["Gender", filled(p.gender)],
      ["Mobile number", filled(p.phone)],
      ["City", filled(p.city)],
      ["State", filled(p.state)],
      ["PIN code", filled(p.pincode) && /^[A-Za-z0-9 -]{3,10}$/.test(p.pincode!.trim())],
      ["Country", filled(p.country)],
    ]),
    academic: need([
      ["Institution", filled(p.collegeId) || filled(p.collegeName)],
      ["Degree", filled(p.degree)],
      ["Branch", filled(p.branch)],
      ["CGPA", p.cgpa != null && p.cgpa >= 0 && p.cgpa <= 10],
      ["Graduation year", p.graduationYear != null],
      ["10th score", p.percentage10 != null],
      ["12th / diploma score", p.percentage12 != null],
    ]),
    skills: skillCount >= MIN_SKILLS ? [] : [`${MIN_SKILLS - skillCount} more skill${MIN_SKILLS - skillCount === 1 ? "" : "s"} (${MIN_SKILLS} needed)`],
    experience: p.experienceCount > 0 || p.fresher ? [] : ["Experience, or mark yourself a fresher"],
    projects: p.projectCount >= MIN_PROJECTS ? [] : [MIN_PROJECTS === 1 ? "A project" : `${MIN_PROJECTS - p.projectCount} more projects`],
    coding: coding.length > 0 || p.noCodingProfiles ? [] : ["A coding profile, or mark it not applicable"],
    resume: p.resumeCount > 0 ? [] : ["Resume"],
    documents: REQUIRED_DOCUMENTS.filter((d) => !kinds.has(d.kind)).map((d) => d.label),
    links: need([
      ["LinkedIn profile", !!p.linkedinUrl && isLinkedInUrl(p.linkedinUrl)],
      ["A valid GitHub link", optionalLink(p.githubUrl, isGitHubUrl)],
      ["A valid website link", optionalLink(p.websiteUrl, isHttpUrl)],
    ]),
  };

  const sections = STRENGTH_SECTIONS.map((s) => ({ ...s, done: missing[s.id].length === 0, missing: missing[s.id] }));
  const done = sections.filter((s) => s.done).length;
  // Rounded down, so 100% appears only when every section is complete.
  const percent = Math.floor((done / sections.length) * 100);
  return { percent, sections, missing: sections.flatMap((s) => s.missing) };
}
