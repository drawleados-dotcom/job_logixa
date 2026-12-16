"use client";
import * as React from "react";
import { Check, ChevronLeft, ChevronRight, Download, FileText, Maximize2, Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { RESUME_TEMPLATES, type ResumePreviews, type ResumeTemplateId } from "@/lib/resume-templates";
import { resumeDetailsSchema, type ResumeDetails } from "@/lib/validation/student";
import { buildResumeAction, downloadResumeAction, previewResumeAction } from "@/server/actions/student";
import { useActionForm, FCheckbox, FInput, FTextarea } from "@/components/app/form";
import { PageHeader } from "@/components/app/page";
import { FPlace } from "@/components/app/place-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn, resumeFileName } from "@/lib/utils";
import { ResumeSheet } from "./resume-sheet";

const FIELD_LABEL: Record<string, string> = { fullName: "full name", email: "email", phone: "phone", location: "location", links: "links", summary: "summary", skills: "skills" };

/** A short list of templates beside the selected one, sized to fit the screen. `children` is the list shown under "Your resumes". */
export function ResumeStudio({ details: initialDetails, previews: initialPreviews, resumeCount, openResumes, children }: {
  details: ResumeDetails; previews: ResumePreviews; resumeCount: number; openResumes: boolean; children: React.ReactNode;
}) {
  const [details, setDetails] = React.useState(initialDetails);
  const [previews, setPreviews] = React.useState(initialPreviews);
  const [selected, setSelected] = React.useState<ResumeTemplateId>("classic");
  const [dialog, setDialog] = React.useState<"edit" | "save" | "view" | null>(null);
  const [downloading, startDownload] = React.useTransition();
  const [pageIndex, setPage] = React.useState(0);

  const template = RESUME_TEMPLATES.find((t) => t.id === selected)!;
  const layout = previews[selected];
  const page = Math.min(pageIndex, layout.length - 1); // edited details can leave fewer pages
  const pageLabel = (i: number) => `${template.name} template with your details, page ${i + 1} of ${layout.length}`;
  const check = resumeDetailsSchema.safeParse(details);
  const missing = check.success ? [] : [...new Set(check.error.issues.map((i) => FIELD_LABEL[String(i.path[0])] ?? String(i.path[0])))];

  /** Runs when the resume has everything it needs; otherwise opens the details with what's missing marked. */
  const whenComplete = (next: () => void) => {
    if (check.success) return next();
    toast.error(`Complete your resume details first: ${missing.join(", ")}`);
    setDialog("edit");
  };
  const download = () => whenComplete(() => startDownload(async () => {
    const res = await downloadResumeAction({ ...details, template: selected });
    if (!res.ok) { toast.error(res.error); return; }
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(res.data), (c) => c.charCodeAt(0))], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = resumeFileName({ name: `${details.fullName} ${template.name}`, mimeType: "application/pdf" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }));

  return (
    <>
      <PageHeader title="Resumes" description="Pick a template to preview it with your profile details, then download it." actions={<>
        <Dialog defaultOpen={openResumes}>
          <DialogTrigger asChild><Button variant="outline"><FileText /> Your resumes{resumeCount > 0 && ` (${resumeCount})`}</Button></DialogTrigger>
          {/* Focus the popup itself: by default the first button gets it, and that is a resume's Delete. */}
          <DialogContent wide className="outline-none" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
            <DialogHeader>
              <DialogTitle>Your resumes</DialogTitle>
              <DialogDescription>The resumes you can send with an application. The default one is picked first.</DialogDescription>
            </DialogHeader>
            {children}
          </DialogContent>
        </Dialog>
        <Button onClick={download} loading={downloading}>{!downloading && <Download />} Download</Button>
      </>} />

      <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-5">
        <section aria-label="Templates" className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-1">
          {RESUME_TEMPLATES.map((t) => {
            const active = t.id === selected;
            return (
              <button key={t.id} type="button" aria-pressed={active} onClick={() => { setSelected(t.id); setPage(0); }}
                className={cn("panel flex items-center gap-3 p-2.5 text-left transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-3", active && "ring-2 ring-primary")}>
                <ResumeSheet layout={previews[t.id]} className="block w-11 shrink-0 rounded-sm shadow-sm ring-1 ring-black/10" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 text-sm font-medium">{t.name}{active && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />}</span>
                  <span className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{t.description}</span>
                  <Badge variant="success" className="mt-1.5 whitespace-nowrap">ATS friendly</Badge>
                </span>
              </button>
            );
          })}
        </section>

        <section aria-label="Preview" className="panel p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight">{template.name}</h2>
              {layout.length === 1 ? <span className="text-sm text-muted-foreground">1 page</span> : (
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft /></Button>
                  <span aria-live="polite" className="tabular-nums">Page {page + 1} of {layout.length}</span>
                  <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Next page" disabled={page === layout.length - 1} onClick={() => setPage(page + 1)}><ChevronRight /></Button>
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setDialog("edit")}><Pencil /> Edit details</Button>
              <Button size="sm" variant="outline" onClick={() => whenComplete(() => setDialog("save"))}><Save /> Save to your resumes</Button>
            </div>
          </div>
          {missing.length > 0 && <p className="mb-4 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">Still needed before you can download: {missing.join(", ")}.</p>}
          {/* The whole page fits on the screen: its width follows from the height that is left. Click it for full size. */}
          <button type="button" aria-label="View full size" onClick={() => setDialog("view")}
            className="group relative mx-auto block w-full max-w-[max(15rem,calc((100dvh-25rem)*0.7067))] cursor-zoom-in rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ResumeSheet layout={layout} page={page} label={pageLabel(page)} className="block w-full rounded-md shadow-md ring-1 ring-black/[0.06]" />
            <span aria-hidden="true" className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-sm transition-colors group-hover:bg-muted"><Maximize2 className="h-4 w-4" /></span>
          </button>
        </section>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        {dialog === "edit" && <EditDetails details={details} incomplete={missing.length > 0} onDone={(d, p) => { setDetails(d); setPreviews(p); setDialog(null); }} />}
        {dialog === "view" && (
          <DialogContent wide className="outline-none" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
            <DialogHeader>
              <DialogTitle>{template.name}</DialogTitle>
              <DialogDescription>{layout.length === 1 ? "1 page" : `${layout.length} pages`}, exactly as it downloads.</DialogDescription>
            </DialogHeader>
            {layout.map((_, i) => <ResumeSheet key={i} layout={layout} page={i} label={pageLabel(i)} className="block w-full rounded-md shadow-md ring-1 ring-black/[0.06]" />)}
          </DialogContent>
        )}
        {dialog === "save" && <SaveResume details={details} template={template} onDone={() => setDialog(null)} />}
      </Dialog>
    </>
  );
}

function EditDetails({ details, incomplete, onDone }: { details: ResumeDetails; incomplete: boolean; onDone: (d: ResumeDetails, p: ResumePreviews) => void }) {
  const { form, onSubmit, pending } = useActionForm(resumeDetailsSchema, previewResumeAction, {
    defaultValues: details, refresh: false, onSuccess: (p: ResumePreviews) => onDone(resumeDetailsSchema.parse(form.getValues()), p),
  });
  // Mark what's missing as soon as the form opens.
  const { trigger } = form;
  React.useEffect(() => { if (incomplete) void trigger(); }, [incomplete, trigger]);
  return (
    <DialogContent wide>
      <DialogHeader>
        <DialogTitle>Edit resume details</DialogTitle>
        <DialogDescription>Changes here apply to this resume only. Education, experience, projects, certifications and achievements come from your profile.</DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
        <FInput form={form} name="fullName" label="Full name" required />
        <FInput form={form} name="email" label="Email" type="email" required />
        <FInput form={form} name="phone" label="Phone" type="tel" required />
        <FPlace form={form} name="location" label="Location" store="label" required />
        <FInput form={form} name="links" label="Links" placeholder="github.com/you · linkedin.com/in/you" className="sm:col-span-2" required />
        <FTextarea form={form} name="summary" label="Professional summary" rows={3} className="sm:col-span-2" required />
        <FInput form={form} name="skills" label="Skills" placeholder="React, Node.js, SQL" hint="Comma-separated; filled from your profile skills" className="sm:col-span-2" required />
        <fieldset className="grid grid-cols-2 gap-2 sm:col-span-2 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-medium">Sections to include</legend>
          <FCheckbox form={form} name="includeEducation" label="Education" />
          <FCheckbox form={form} name="includeExperience" label="Experience" />
          <FCheckbox form={form} name="includeProjects" label="Projects" />
          <FCheckbox form={form} name="includeCertifications" label="Certifications" />
          <FCheckbox form={form} name="includeAchievements" label="Achievements" />
        </fieldset>
        <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Update preview</Button></div>
      </form>
    </DialogContent>
  );
}

const saveSchema = z.object({ name: z.string().trim().min(2, "Name your resume").max(100), makeDefault: z.boolean() });

function SaveResume({ details, template, onDone }: { details: ResumeDetails; template: (typeof RESUME_TEMPLATES)[number]; onDone: () => void }) {
  const { form, onSubmit, pending } = useActionForm(saveSchema, (v) => buildResumeAction({ ...details, ...v, template: template.id }), {
    defaultValues: { name: `${template.name} resume`, makeDefault: false }, onSuccess: onDone,
  });
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Save to your resumes</DialogTitle>
        <DialogDescription>Saves the {template.name} template as a PDF that you can send with job applications.</DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <FInput form={form} name="name" label="Resume name" required />
        <FCheckbox form={form} name="makeDefault" label="Make this my default resume" />
        <div className="flex justify-end"><Button type="submit" loading={pending}>Save resume</Button></div>
      </form>
    </DialogContent>
  );
}
