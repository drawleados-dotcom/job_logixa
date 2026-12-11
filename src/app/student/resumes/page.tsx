import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { PageHeader, EmptyState } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActionButton, UploadForm } from "@/components/app/action-button";
import { deleteResumeAction, setDefaultResumeAction, uploadResumeAction } from "@/server/actions/student";
import { formatDate } from "@/lib/utils";
import { FileText, Download, Eye, Star, Trash2 } from "lucide-react";
import { ResumeBuilder } from "./builder";
import { scoreLabel, scoreTone } from "@/lib/ats/score";

export default async function ResumesPage() {
  const actor = await getActor();
  const resumes = await db.resume.findMany({ where: { studentId: actor!.studentId! }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], include: { _count: { select: { applications: true } } } });
  const p = await db.studentProfile.findUnique({
    where: { id: actor!.studentId! },
    select: { phone: true, city: true, state: true, country: true, linkedinUrl: true, githubUrl: true, websiteUrl: true, bio: true, skills: true },
  });
  // Pre-fill the builder's required fields from the profile.
  const builderDefaults = {
    fullName: actor!.name,
    email: actor!.email,
    phone: p?.phone ?? "",
    location: [p?.city, p?.state, p?.country].filter(Boolean).join(", "),
    links: [p?.linkedinUrl, p?.githubUrl, p?.websiteUrl].filter(Boolean).join(" · "),
    summary: p?.bio ?? "",
    skills: (p?.skills ?? []).join(", "),
  };
  const urls = await Promise.all(resumes.map(async (r) => ({ view: await privateUrl(r.fileKey), download: await privateUrl(r.fileKey, `${r.name.replace(/[^\w.-]+/g, "_")}${r.mimeType === "application/pdf" ? ".pdf" : ".docx"}`) })));
  return (
    <>
      <PageHeader title="Resumes" description="Store multiple versions and choose which one to send with each application." actions={<ResumeBuilder defaults={builderDefaults} />} />
      <Card className="mb-6">
        <CardHeader><CardTitle>Upload a resume</CardTitle></CardHeader>
        <CardContent>
          <UploadForm action={uploadResumeAction} success="Resume uploaded" className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 text-sm">Version name<Input name="name" placeholder="e.g. Frontend-focused" className="mt-1" /></label>
            <label className="flex-1 text-sm">File (PDF or DOCX, max 5 MB)<Input name="file" type="file" accept=".pdf,.docx" required className="mt-1" /></label>
            <Button type="submit">Upload</Button>
          </UploadForm>
        </CardContent>
      </Card>
      {resumes.length === 0 ? <EmptyState icon={FileText} title="No resumes yet" description="Upload a PDF/DOCX or generate one from your profile with the builder." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {resumes.map((r, i) => (
            <Card key={r.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-xl bg-primary/10 text-primary"><FileText className="h-5 w-5" /></div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-medium"><span className="truncate">{r.name}</span>{r.isDefault && <Badge variant="success">Default</Badge>}<Badge variant="secondary">{r.source === "BUILDER" ? "Generated" : "Uploaded"}</Badge>{r.atsScore !== null && <Badge variant={scoreTone(r.atsScore)}>{r.atsScore} · {scoreLabel(r.atsScore)}</Badge>}</div>
                    <div className="text-xs text-muted-foreground">{r.mimeType === "application/pdf" ? "PDF" : "DOCX"} · {(r.size / 1024).toFixed(0)} KB · {formatDate(r.createdAt)} · used in {r._count.applications} application(s)</div>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button asChild size="sm"><a href={`/student/resumes/ats?resumeId=${r.id}`}>{r.atsScore === null ? "Check ATS score" : "View ATS score"}</a></Button>
                <Button asChild size="sm" variant="outline"><a href={urls[i]!.view} target="_blank" rel="noreferrer"><Eye /> View</a></Button>
                <Button asChild size="sm" variant="outline"><a href={urls[i]!.download}><Download /> Download</a></Button>
                {!r.isDefault && <ActionButton size="sm" variant="outline" action={setDefaultResumeAction.bind(null, r.id)}><Star /> Make default</ActionButton>}
                <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this resume?" action={deleteResumeAction.bind(null, r.id)}><Trash2 /> Delete</ActionButton>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
