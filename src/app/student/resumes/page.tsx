import Link from "next/link";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { resumeBuilderStart } from "@/lib/services/student";
import { EmptyState } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActionButton, UploadForm } from "@/components/app/action-button";
import { deleteResumeAction, setDefaultResumeAction, uploadResumeAction } from "@/server/actions/student";
import { formatDate, resumeFileName } from "@/lib/utils";
import { FileText, Download, Star, Trash2 } from "lucide-react";
import { ResumeStudio } from "./studio";
import { PreviewResumeButton } from "./popups";
import { rescoreOutdated } from "@/lib/services/resume-ats";
import { isNotResume, scoreLabel, scoreTone } from "@/lib/ats/score";
import { getSetting } from "@/lib/services/settings";

/** `?open=resumes` opens the list of saved resumes straight away. */
export default async function ResumesPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const actor = await requirePortal("STUDENT");
  const found = await db.resume.findMany({ where: { studentId: actor!.studentId! }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], include: { _count: { select: { applications: true } } } });
  // Career Readiness switched off (AI Control Center): no ATS scores.
  const [{ open }, start, readiness] = await Promise.all([searchParams, resumeBuilderStart(actor), getSetting("aiReadiness")]);
  const resumes = readiness ? await rescoreOutdated(found) : found;
  const urls = await Promise.all(resumes.map((r) => privateUrl(r.fileKey, resumeFileName(r))));
  return (
    <ResumeStudio start={start} resumeCount={resumes.length} openResumes={open === "resumes"}>
      {resumes.length === 0 ? <EmptyState icon={FileText} title="No resumes yet" description="Upload a PDF or DOCX, or pick a template and save it here." /> : (
        <ul className="grid gap-3">
          {resumes.map((r, i) => (
            <li key={r.id} className="rounded-2xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-xl bg-primary/10 text-primary"><FileText className="h-5 w-5" /></div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-medium"><span className="truncate">{r.name}</span>{r.isDefault && <Badge variant="success">Default</Badge>}<Badge variant="secondary">{r.source === "BUILDER" ? "Generated" : "Uploaded"}</Badge>{readiness && r.atsScore !== null && <Badge variant={scoreTone(r.atsScore)}>{r.atsScore} · {scoreLabel(r.atsScore)}</Badge>}{readiness && isNotResume(r) && <Badge variant="destructive">Not a resume</Badge>}</div>
                    <div className="text-xs text-muted-foreground">{r.mimeType === "application/pdf" ? "PDF" : "DOCX"} · {(r.size / 1024).toFixed(0)} KB · {formatDate(r.createdAt)} · used in {r._count.applications} application(s)</div>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {readiness && <Button asChild size="sm"><Link href={`/student/resumes/ats?resumeId=${r.id}`}>{isNotResume(r) ? "See why" : r.atsScore === null ? "Check ATS score" : "View ATS score"}</Link></Button>}
                <PreviewResumeButton resumeId={r.id} name={r.name} size="sm" variant="outline" />
                <Button asChild size="sm" variant="outline"><a href={urls[i]}><Download /> Download</a></Button>
                {!r.isDefault && <ActionButton size="sm" variant="outline" action={setDefaultResumeAction.bind(null, r.id)}><Star /> Make default</ActionButton>}
                <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this resume?" action={deleteResumeAction.bind(null, r.id)}><Trash2 /> Delete</ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <UploadForm action={uploadResumeAction} success="Resume uploaded" showError className="flex flex-col gap-3 rounded-2xl bg-muted/70 p-4 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="flex-1 text-sm">Name for a new resume<Input name="name" placeholder="e.g. Frontend-focused" className="mt-1" /></label>
        <label className="flex-1 text-sm">File (PDF or DOCX, max 5 MB)<Input name="file" type="file" accept=".pdf,.docx" required className="mt-1" /></label>
        <Button type="submit">Upload</Button>
      </UploadForm>
    </ResumeStudio>
  );
}
