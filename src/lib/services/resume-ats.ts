import type { Job, Resume } from "@prisma/client";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import type { JobInput } from "@/lib/ats/analyze";
import type { AtsReport } from "@/lib/ats/types";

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
