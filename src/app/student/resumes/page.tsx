import Link from "next/link";
import { Download, FileText, FolderGit2, PenLine, Plus, Star, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { listProjects, resumeTexts } from "@/lib/services/student";
import { rescoreOutdated, scoreResume } from "@/lib/services/resume-ats";
import { aiResumeToolsOn } from "@/lib/services/ai";
import { getSetting } from "@/lib/services/settings";
import { isNotResume, scoreLabel, scoreTone } from "@/lib/ats/score";
import { resumeBreakdown, suggestImprovements } from "@/lib/ats/improve";
import { EmptyState } from "@/components/app/page";
import { ActionButton } from "@/components/app/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteResumeAction, setDefaultResumeAction } from "@/server/actions/student";
import { formatDate, plural, resumeFileName, timeAgo } from "@/lib/utils";
import { ProjectCards } from "../portfolio/project-cards";
import { AllResumes, PreviewResumeButton, UploadResumeButton } from "./popups";
import { Box, ResumePageHeader, ScoreBar, tealLink } from "./parts";

const HEALTH: [string, string][] = [["Relevant skills", "Skills"], ["Project evidence", "Projects & experience"], ["Readability", "Readability"]];
const SHOWN_PROJECTS = 6;

/** Resume & Portfolio: the primary resume and how it does, and the student's projects. `?open=resumes` opens the list of saved resumes. */
export default async function ResumesPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const actor = await requirePortal("STUDENT");
  const found = await db.resume.findMany({ where: { studentId: actor!.studentId! }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], include: { _count: { select: { applications: true } } } });
  // Career Readiness switched off (AI Control Center): no scores and no review.
  const [{ open }, readiness, projects, draft] = await Promise.all([searchParams, getSetting("aiReadiness"), listProjects(actor), db.resumeDraft.findUnique({ where: { studentId: actor!.studentId! }, select: { updatedAt: true } })]);
  const resumes = readiness ? await rescoreOutdated(found) : found;
  const primary = resumes[0];
  const [urls, report, texts, ai] = await Promise.all([
    Promise.all(resumes.map((r) => privateUrl(r.fileKey, resumeFileName(r)))),
    // A file that can't be read (a password, damaged) has no health to show; the ATS page says why.
    readiness && primary ? scoreResume(primary).catch(() => null) : null,
    readiness && primary ? resumeTexts(actor, primary) : null,
    aiResumeToolsOn(),
  ]);
  const scored = report && !report.notResume ? report : null;
  const areas = scored ? resumeBreakdown(scored) : [];
  const first = texts ? suggestImprovements(texts).slice(0, 2) : [];
  const advice = first.length === 0 ? "Your summary and projects read well. See the full review for the smaller fixes."
    : `${[...new Set(first.map((s) => (s.id === "summary" ? "Improve your summary" : s.suggested ? `Reword ${s.about}` : s.current ? `Add a measurable result to ${s.about}` : `Describe ${s.about}`)))].join(". ")}.`;

  return (
    <>
      <ResumePageHeader title="Resume & Portfolio" description="Showcase your experience, projects and skills to employers." />

      <section aria-label="Your Career Profile Assets" className="panel mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between sm:p-6">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-primary">Your Career Profile Assets</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Keep your resume and portfolio updated for better opportunity matching.</p>
          {readiness && <p className="mt-3 inline-flex rounded-xl bg-brand-teal/[0.12] px-4 py-2 text-sm font-semibold text-brand-teal">{scored ? `Resume readiness: ${scored.baseScore}/100` : primary ? "Resume readiness: not scored" : "Add a resume to see your readiness"}</p>}
        </div>
        <Button asChild size="lg" className="shrink-0"><Link href="/student/resumes/new"><PenLine /> {draft ? "Continue your draft" : "Create Resume"}</Link></Button>
      </section>

      <div className="mb-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Box title="Resume Manager" actions={
          <div className="flex flex-wrap gap-2">
            {resumes.length > 0 && (
              <AllResumes count={resumes.length} defaultOpen={open === "resumes"}>
                <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
                  {resumes.map((r, i) => (
                    <li key={r.id} className="rounded-2xl border p-4">
                      <div className="flex min-w-0 gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><FileText className="h-5 w-5" /></div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 font-medium"><span className="break-words">{r.name}</span>{i === 0 && <Badge variant="success">Primary</Badge>}<Badge variant="secondary">{r.source === "BUILDER" ? "Generated" : "Uploaded"}</Badge>{readiness && r.atsScore !== null && <Badge variant={scoreTone(r.atsScore)}>{r.atsScore} · {scoreLabel(r.atsScore)}</Badge>}{readiness && isNotResume(r) && <Badge variant="destructive">Not a resume</Badge>}</div>
                          <div className="text-xs text-muted-foreground">{r.mimeType === "application/pdf" ? "PDF" : "DOCX"} · {(r.size / 1024).toFixed(0)} KB · {formatDate(r.createdAt)} · used in {plural(r._count.applications, "application")}</div>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {readiness && <Button asChild size="sm"><Link href={`/student/resumes/improve?resumeId=${r.id}`}>Improve</Link></Button>}
                        {readiness && <Button asChild size="sm" variant="outline"><Link href={`/student/resumes/ats?resumeId=${r.id}`}>{isNotResume(r) ? "See why" : "ATS check"}</Link></Button>}
                        <PreviewResumeButton resumeId={r.id} name={r.name} size="sm" variant="outline" />
                        <Button asChild size="sm" variant="outline"><a href={urls[i]}><Download /> Download</a></Button>
                        {!r.isDefault && <ActionButton size="sm" variant="outline" action={setDefaultResumeAction.bind(null, r.id)}><Star /> Make primary</ActionButton>}
                        <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this resume?" action={deleteResumeAction.bind(null, r.id)}><Trash2 /> Delete</ActionButton>
                      </div>
                    </li>
                  ))}
                </ul>
              </AllResumes>
            )}
            <UploadResumeButton size="sm" variant="outline" />
          </div>
        }>
          <h3 className="mb-3 font-semibold text-primary">Primary Resume</h3>
          {primary ? (
            <div className="rounded-2xl bg-muted p-4 sm:p-5">
              <div className="break-words font-display text-lg font-semibold text-primary">{resumeFileName(primary)}</div>
              <p className="mt-1 text-sm text-muted-foreground">Added {timeAgo(primary.createdAt)} • {primary._count.applications ? `Used for ${plural(primary._count.applications, "application")}` : "Not used for an application yet"}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <PreviewResumeButton resumeId={primary.id} name={primary.name} link>View Resume</PreviewResumeButton>
                <span aria-hidden="true" className="text-border">|</span>
                <a href={urls[0]} className={tealLink}>Download</a>
                <span aria-hidden="true" className="text-border">|</span>
                <UploadResumeButton replace />
              </div>
            </div>
          ) : <p className="rounded-2xl bg-muted p-5 text-sm text-muted-foreground">No resume yet. Upload a PDF or Word file, or create one from your profile. Employers need one with each application.</p>}
          {readiness && primary && (
            <div className="mt-6">
              <h3 className="font-semibold text-primary">{ai ? "AI Resume Review" : "Resume Review"}</h3>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="min-w-0 break-words text-sm text-muted-foreground">{report?.notResume ?? advice}</p>
                <Button asChild className="shrink-0 self-start sm:self-auto"><Link href={`/student/resumes/improve?resumeId=${primary.id}`}>Improve Resume</Link></Button>
              </div>
            </div>
          )}
        </Box>

        {readiness && (
          <Box title="Resume Health">
            {scored ? <>
              <p className="font-display text-4xl font-bold tracking-tight text-primary">{scored.baseScore} <span className="text-2xl">/ 100</span></p>
              <p className="mb-6 mt-1 text-sm text-muted-foreground">{scoreLabel(scored.baseScore)}</p>
              <div className="space-y-5">{HEALTH.map(([label, area]) => { const a = areas.find((x) => x.label === area); return a && <ScoreBar key={label} label={label} score={a.score} />; })}</div>
              <Link href={`/student/resumes/ats?resumeId=${primary!.id}`} className={`mt-6 inline-block text-sm ${tealLink}`}>See every check</Link>
            </> : <p className="text-sm text-muted-foreground">{primary ? report?.notResume ?? "We couldn't read this resume's file. Upload it again as a PDF or DOCX." : "Your score, and how your skills, projects and layout do, show here once you add a resume."}</p>}
          </Box>
        )}
      </div>

      <Box title="My Portfolio Projects" actions={
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/student/portfolio">Public portfolio</Link></Button>
          <Button asChild><Link href="/student/portfolio/new"><Plus /> Add Project</Link></Button>
        </div>
      }>
        {projects.length === 0
          ? <EmptyState icon={FolderGit2} title="No projects yet" description="Show what you built, what you contributed and what you achieved." action={<Button asChild><Link href="/student/portfolio/new">Add your first project</Link></Button>} />
          : <ProjectCards projects={projects.slice(0, SHOWN_PROJECTS)} />}
        {projects.length > SHOWN_PROJECTS && <Link href="/student/portfolio" className={`mt-4 inline-block text-sm ${tealLink}`}>See all {projects.length} projects</Link>}
      </Box>
    </>
  );
}
