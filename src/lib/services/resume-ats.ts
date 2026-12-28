import type { Job, Resume } from "@prisma/client";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import type { JobInput } from "@/lib/ats/analyze";
import { ATS_VERSION } from "@/lib/ats/score";
import type { AtsReport } from "@/lib/ats/types";
import { readSkills, uniqueSkills } from "@/lib/ats/resume-skills";
import { AppError } from "@/lib/errors";
import { recordAi } from "./ai";

type AtsJob = Pick<Job, "id" | "title" | "description" | "responsibilities" | "eligibility" | "skills" | "preferredSkills" | "eligibleDegrees" | "experienceMin"> & { org?: { name: string } | null };

/** A posted job as the ATS check reads it: its required skills are scored as required, not guessed from the text. */
export function atsJobInput(job: AtsJob, pastedText?: string): JobInput {
  return {
    id: job.id,
    title: job.title,
    company: job.org?.name,
    text: pastedText?.trim() || atsJobText(job),
    skills: job.skills,
    preferredSkills: job.preferredSkills,
    eligibleDegrees: job.eligibleDegrees,
    experienceMin: job.experienceMin,
  };
}

/** The job description the student sees (and can edit) on the ATS page. */
export function atsJobText(job: Pick<Job, "title" | "description" | "responsibilities" | "eligibility" | "skills">) {
  return [job.title, job.description, job.responsibilities, job.eligibility, job.skills.join(", ")].filter(Boolean).join("\n\n");
}

type ResumeFile = Pick<Resume, "id" | "name" | "fileKey" | "mimeType" | "source">;
async function readReport(resume: ResumeFile, job?: JobInput | null) {
  const [{ extractResume }, { analyzeResume }] = await Promise.all([import("@/lib/ats/extract"), import("@/lib/ats/analyze")]);
  const extracted = await extractResume(await storage().get(resume.fileKey), resume.mimeType);
  return analyzeResume(extracted, { id: resume.id, name: resume.name, built: resume.source === "BUILDER" }, job);
}
/** What a report leaves on the resume: its job-free score, or none when the file isn't a resume. */
const kept = (r: AtsReport) => ({ atsScore: r.notResume ? null : r.baseScore, atsVersion: ATS_VERSION, atsCheckedAt: new Date(r.checkedAt) });

/** Reads a resume file and scores it, against a job when one is given. Keeps the job-free score on the resume. */
export async function scoreResume(resume: ResumeFile & Pick<Resume, "atsScore" | "atsVersion">, job?: JobInput | null): Promise<AtsReport> {
  const report = await readReport(resume, job), data = kept(report);
  if (resume.atsScore !== data.atsScore || resume.atsVersion !== data.atsVersion) await db.resume.update({ where: { id: resume.id }, data });
  return report;
}

/**
 * Checks a file a student has just uploaded, before it is added to their resumes. Refuses one that isn't a
 * resume or can't be read, and returns the score to keep with it otherwise.
 */
export async function checkUploadedResume(file: { key: string; contentType: string; name: string }) {
  let report: AtsReport;
  try {
    report = await readReport({ id: "", name: file.name, fileKey: file.key, mimeType: file.contentType, source: "UPLOAD" });
  } catch (e) {
    if (e instanceof AppError) throw e; // damaged, or has a password: the message says which
    // Our reader failed, which says nothing about the file: let it in without a score.
    console.error("[ats] uploaded resume could not be checked", e);
    return null;
  }
  if (report.notResume) throw new AppError(report.notResume);
  return kept(report);
}

/** What Create Resume can take over from an uploaded resume. Only what was found; the rest stays as the profile has it. */
export async function readResumeDetails(file: { key: string; contentType: string; name: string }) {
  const { contact: c, skillsFound, text, sections } = await readReport({ id: "", name: file.name, fileKey: file.key, mimeType: file.contentType, source: "UPLOAD" });
  const lines = text.split("\n"), headings = new Set(sections.map((x) => x.heading?.trim()).filter(Boolean));
  /** The lines under a section's heading, up to the next one. */
  const under = (key: string) => {
    const heading = sections.find((x) => x.key === key && x.found)?.heading?.trim();
    const at = heading ? lines.findIndex((l) => l.trim() === heading) : -1;
    const rest = at < 0 ? [] : lines.slice(at + 1), end = rest.findIndex((l) => headings.has(l.trim()));
    return end < 0 ? rest : rest.slice(0, end);
  };
  // Links further down belong to projects and certificates, not to the person.
  const first = lines.findIndex((l) => headings.has(l.trim())), top = lines.slice(0, first < 0 ? 15 : first).join("\n").toLowerCase();
  const links = [c.linkedin, c.github, c.website].filter((l): l is string => !!l && top.includes(l.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")));
  const summary = under("summary").join(" ").replace(/\s+/g, " ").trim().slice(0, 2000);
  // What the resume lists as skills; without such a section, the skills it mentions.
  const listed = under("skills").flatMap((l) => l.replace(/^[^:,]{1,40}:\s*/, "").split(/[,|•;]/)).map((x) => x.trim()).filter((x) => x.length > 0 && x.length <= 40);
  const skills = [...new Set(listed.length ? listed : skillsFound)].slice(0, 30).join(", ");
  const found = { fullName: c.name, email: c.email, phone: c.phone, location: c.location, links: links.join(" · "), summary, skills };
  return Object.fromEntries(Object.entries(found).filter(([, v]) => v)) as Partial<Record<keyof typeof found, string>>;
}

/** Scores kept from before the scoring last changed, worked out again so that lists show today's. */
export async function rescoreOutdated<T extends ResumeFile & Pick<Resume, "atsScore" | "atsVersion">>(resumes: T[]): Promise<T[]> {
  return Promise.all(resumes.map(async (r) => {
    if (r.atsScore === null || r.atsVersion === ATS_VERSION) return r;
    try {
      const { atsScore, atsVersion } = kept(await scoreResume(r));
      return { ...r, atsScore, atsVersion };
    } catch { return r; } // the file can't be read any more: the ATS page says so
  }));
}

const SKILLS_SELECT = { id: true, name: true, fileKey: true, mimeType: true, skills: true, skillsReadAt: true, skillsReadBy: true } as const;
/** The resume jobs are matched to: the default one. */
const matchingResume = (studentId: string) => db.resume.findFirst({ where: { studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: SKILLS_SELECT });

async function resumeText(resume: Pick<Resume, "fileKey" | "mimeType">) {
  const [{ extractResume }, data] = await Promise.all([import("@/lib/ats/extract"), storage().get(resume.fileKey)]);
  return (await extractResume(data, resume.mimeType)).text;
}

/**
 * The skills in a student's default resume, for Recommended for You. The file is read on our server the
 * first time and the skills are kept with it. A file that can't be read (a scan, a password) has none.
 */
export async function resumeSkills(studentId: string) {
  const resume = await matchingResume(studentId);
  if (!resume) return null;
  let skills = resume.skills;
  if (!resume.skillsReadAt) {
    try {
      skills = readSkills(await resumeText(resume));
    } catch (e) {
      // The file itself couldn't be fetched: leave it unread, so the next visit tries again.
      if (!(e instanceof AppError)) { console.error("[resume-skills]", resume.id, e instanceof Error ? e.message : e); return { id: resume.id, name: resume.name, skills: [], ai: false }; }
      skills = [];
    }
    await db.resume.updateMany({ where: { id: resume.id, skillsReadAt: null }, data: { skills, skillsReadAt: new Date() } });
  }
  return { id: resume.id, name: resume.name, skills, ai: resume.skillsReadBy === "AI" };
}

/** The student agreed to have Claude read their default resume: adds the skills it finds to the ones we found. Once per resume. */
export async function addAiResumeSkills(studentId: string, userId: string | null = null) {
  const resume = await matchingResume(studentId);
  if (!resume) throw new AppError("Add a resume first");
  if (resume.skillsReadBy === "AI") return;
  const { readSkillsWithAi } = await import("@/lib/ats/ai-skills");
  const text = await resumeText(resume);
  if (text.trim().length < 100) throw new AppError("This resume has no text to read. It may be a scan; upload a PDF exported from your editor.");
  const skills = uniqueSkills([...readSkills(text), ...(await recordAi("skills", userId, () => readSkillsWithAi(text)))]);
  await db.resume.update({ where: { id: resume.id }, data: { skills, skillsReadAt: new Date(), skillsReadBy: "AI" } });
}
