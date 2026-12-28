import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { aiResumeToolsOn } from "@/lib/services/ai";
import { resumeTexts } from "@/lib/services/student";
import { rescoreOutdated, scoreResume } from "@/lib/services/resume-ats";
import { getSetting } from "@/lib/services/settings";
import { resumeBreakdown, suggestImprovements } from "@/lib/ats/improve";
import { resumeFileName } from "@/lib/utils";
import { EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { ResumePageHeader } from "../parts";
import { ImproveResume } from "./improve-resume";

/** Improve Resume: suggested wording for one resume, saved as a new version of it. */
export default async function ImproveResumePage({ searchParams }: { searchParams: Promise<{ resumeId?: string }> }) {
  const actor = await requirePortal("STUDENT");
  if (!actor?.studentId) notFound();
  const { resumeId } = await searchParams;
  const header = <ResumePageHeader title="Improve Resume" here="Resume Review" />;
  if (!(await getSetting("aiReadiness"))) return <>{header}<EmptyState icon={FileText} title="Resume review is switched off on this platform" /></>;
  const resumes = await rescoreOutdated(await db.resume.findMany({ where: { studentId: actor.studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }));
  const resume = resumes.find((r) => r.id === resumeId) ?? resumes[0];
  if (!resume) return <>{header}<EmptyState icon={FileText} title="Add a resume first" description="Upload the one you have, or create one from your profile." action={<Button asChild><Link href="/student/resumes">Go to Resume &amp; Portfolio</Link></Button>} /></>;
  let problem = "";
  const [report, texts, ai] = await Promise.all([
    scoreResume(resume).catch((e: unknown) => {
      if (!(e instanceof AppError)) console.error("[improve] resume could not be read", resume.id, e);
      problem = e instanceof AppError ? e.message : "This resume's file couldn't be opened. Upload it again.";
      return null;
    }),
    resumeTexts(actor, resume),
    aiResumeToolsOn(),
  ]);
  if (report?.notResume) problem = report.notResume;
  const scored = report && !report.notResume ? report : null;
  return (
    <>
      <ResumePageHeader title="Improve Resume" here={ai ? "AI Resume Analyzer" : "Resume Analyzer"} />
      <ImproveResume key={resume.id} resume={{ id: resume.id, name: resume.name, file: resumeFileName(resume), uploaded: resume.source !== "BUILDER" }} others={resumes.map((r) => ({ id: r.id, name: r.name }))}
        role={texts.role} missing={texts.missing} suggestions={suggestImprovements(texts)} texts={[{ id: "summary", title: "Professional Summary", text: texts.summary }, ...texts.items.map((x) => ({ id: x.id, title: x.title, text: x.text }))]}
        score={scored?.baseScore ?? null} breakdown={scored ? resumeBreakdown(scored) : []} problem={problem} ai={ai}
        // Wording is dealt with above; these are the fixes to the rest of the resume.
        fixes={(scored?.suggestions ?? []).filter((s) => s.category !== "content").slice(0, 4).map((s) => ({ id: s.id, title: s.title, detail: s.detail }))} />
    </>
  );
}
