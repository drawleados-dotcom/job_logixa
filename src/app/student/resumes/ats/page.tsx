import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { AppError } from "@/lib/errors";
import { getJobForStudent } from "@/lib/services/jobs";
import { atsJobInput, atsJobText, rescoreOutdated, scoreResume } from "@/lib/services/resume-ats";
import type { JobInput } from "@/lib/ats/analyze";
import { aiResumeToolsOn } from "@/lib/services/ai";
import { getSetting } from "@/lib/services/settings";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/app/page";
import { AtsReviewer } from "./reviewer";

export default async function AtsPage({ searchParams }: { searchParams: Promise<{ resumeId?: string; jobId?: string }> }) {
  const actor = await requirePortal("STUDENT");
  if (!actor?.studentId) notFound();
  const params = await searchParams;
  // Career Readiness switched off (AI Control Center): no ATS check, and so no AI review, which works from its report.
  if (!(await getSetting("aiReadiness"))) return <PageHeader title="ATS resume check" description="Resume scoring is switched off on this platform." back={{ href: "/student/resumes", label: "Resumes" }} />;
  const resumes = await rescoreOutdated(await db.resume.findMany({ where: { studentId: actor.studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }));
  const resume = resumes.find((r) => r.id === params.resumeId) ?? resumes[0];
  if (!resume) return <PageHeader title="ATS resume check" description="Upload a PDF or DOCX resume first." back={{ href: "/student/resumes", label: "Resumes" }} />;
  let job: JobInput | undefined, jobId: string | undefined, jobText = "";
  if (params.jobId) {
    try {
      const found = (await getJobForStudent(actor, params.jobId)).job;
      // The job's own skill list is what the score is based on, so it is passed as required skills.
      job = atsJobInput(found);
      jobId = found.id;
      jobText = atsJobText(found);
    } catch { /* An unavailable job can still be checked by pasted text. */ }
  }
  // A file that can't be read (a password, damaged) is said here; the student can pick another resume or upload it again.
  let problem = "";
  const [initialReport, aiEnabled] = await Promise.all([
    scoreResume(resume, job).catch((e: unknown) => {
      if (!(e instanceof AppError)) console.error("[ats] resume could not be read", resume.id, e);
      problem = e instanceof AppError ? e.message : "This resume's file couldn't be opened. Upload it again.";
      return null;
    }),
    aiResumeToolsOn(),
  ]);
  const href = (resumeId: string) => `/student/resumes/ats?${new URLSearchParams({ resumeId, ...(jobId ? { jobId } : {}) })}`;
  return <>
    <PageHeader title="ATS resume check" description={resume.name} back={jobId ? { href: `/student/jobs/${jobId}`, label: job!.title } : { href: "/student/resumes", label: "Resumes" }} actions={<Link href="/student/resumes?open=resumes" className="text-sm text-primary hover:underline">All resumes</Link>} />
    {resumes.length > 1 && (
      <nav aria-label="Resume" className="mb-5 flex flex-wrap gap-2">
        {resumes.map((r) => (
          <Link key={r.id} href={href(r.id)} aria-current={r.id === resume.id ? "true" : undefined}
            className={cn("rounded-full px-4 py-2 text-sm transition-colors", r.id === resume.id ? "bg-primary font-medium text-primary-foreground" : "bg-card text-foreground/75 shadow-sm ring-1 ring-black/[0.04] hover:text-foreground")}>
            {r.name}{r.atsScore !== null && <span className="ml-1.5 opacity-70">{r.atsScore}</span>}
          </Link>
        ))}
      </nav>
    )}
    {problem && <p role="alert" className="mb-5 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">{problem}</p>}
    <AtsReviewer key={resume.id} resumeId={resume.id} initialReport={initialReport} jobId={jobId} jobTitle={job?.title} jobText={jobText} aiEnabled={aiEnabled} />
  </>;
}
