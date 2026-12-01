import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { storage } from "@/lib/storage";
import { getJobForStudent } from "@/lib/services/jobs";
import { extractResume } from "@/lib/ats/extract";
import { analyzeResume } from "@/lib/ats/analyze";
import { env } from "@/lib/env";
import { PageHeader } from "@/components/app/page";
import { AtsReviewer } from "./reviewer";

export default async function AtsPage({ searchParams }: { searchParams: Promise<{ resumeId?: string; jobId?: string }> }) {
  const actor = await getActor();
  if (!actor?.studentId) notFound();
  const params = await searchParams;
  const resumes = await db.resume.findMany({ where: { studentId: actor.studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  const resume = resumes.find((r) => r.id === params.resumeId) ?? resumes[0];
  if (!resume) return <PageHeader title="ATS resume check" description="Upload a PDF or DOCX resume first." back={{ href: "/student/resumes", label: "Resumes" }} />;
  let jobTitle: string | undefined, jobText = "";
  if (params.jobId) {
    try {
      const { job } = await getJobForStudent(actor, params.jobId);
      jobTitle = job.title;
      jobText = [job.title, job.description, job.responsibilities, job.eligibility, job.skills.join(", ")].filter(Boolean).join("\n\n");
    } catch { /* An unavailable job can still be checked by pasted text. */ }
  }
  const extracted = await extractResume(await storage().get(resume.fileKey), resume.mimeType);
  const initialReport = analyzeResume(extracted, { id: resume.id, name: resume.name }, jobText ? { title: jobTitle!, text: jobText, skills: [] } : undefined);
  if (resume.atsScore !== initialReport.baseScore) await db.resume.update({ where: { id: resume.id }, data: { atsScore: initialReport.baseScore, atsCheckedAt: new Date(initialReport.checkedAt) } });
  return <>
    <PageHeader title="ATS resume check" description={resume.name} back={{ href: "/student/resumes", label: "Resumes" }} actions={<Link href="/student/resumes" className="text-sm text-primary hover:underline">All resumes</Link>} />
    <AtsReviewer resumeId={resume.id} initialReport={initialReport} jobTitle={jobTitle} jobText={jobText} aiEnabled={!!env.anthropicApiKey} />
  </>;
}
