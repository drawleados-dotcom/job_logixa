import type { Job, Resume } from "@prisma/client";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import type { JobInput } from "@/lib/ats/analyze";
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

/** Reads a resume file and scores it, against a job when one is given. Keeps the job-free score on the resume. */
export async function scoreResume(resume: Pick<Resume, "id" | "name" | "fileKey" | "mimeType" | "atsScore">, job?: JobInput | null): Promise<AtsReport> {
  const [{ extractResume }, { analyzeResume }] = await Promise.all([import("@/lib/ats/extract"), import("@/lib/ats/analyze")]);
  const extracted = await extractResume(await storage().get(resume.fileKey), resume.mimeType);
  const report = analyzeResume(extracted, { id: resume.id, name: resume.name }, job);
  if (resume.atsScore !== report.baseScore) await db.resume.update({ where: { id: resume.id }, data: { atsScore: report.baseScore, atsCheckedAt: new Date(report.checkedAt) } });
  return report;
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
