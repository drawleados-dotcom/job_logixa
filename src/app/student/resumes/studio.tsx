"use client";
import * as React from "react";
import { Check, Download, Eye, FileText, Pencil, Save } from "lucide-react";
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

/** Templates on the left, the selected one in full on the right. `children` is the list shown under "Your resumes". */
export function ResumeStudio({ details: initialDetails, previews: initialPreviews, resumeCount, openResumes, children }: {
  details: ResumeDetails; previews: ResumePreviews; resumeCount: number; openResumes: boolean; children: React.ReactNode;
}) {
  const [details, setDetails] = React.useState(initialDetails);
  const [previews, setPreviews] = React.useState(initialPreviews);
  const [selected, setSelected] = React.useState<ResumeTemplateId>("classic");
  const [dialog, setDialog] = React.useState<"edit" | "save" | null>(null);
  const [downloading, startDownload] = React.useTransition();
  const previewRef = React.useRef<HTMLElement>(null);

  const template = RESUME_TEMPLATES.find((t) => t.id === selected)!;
  const layout = previews[selected];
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
  const select = (id: ResumeTemplateId) => {
    setSelected(id);
    // On small screens the preview is below the templates.
    if (!window.matchMedia("(min-width: 1024px)").matches) previewRef.current?.scrollIntoView({ block: "start" });
  };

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

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section aria-label="Templates" className="grid grid-cols-2 gap-3 sm:gap-4">
          {RESUME_TEMPLATES.map((t) => {
            const active = t.id === selected;
            return (
              <button key={t.id} type="button" aria-pressed={active} onClick={() => select(t.id)}
                className={cn("panel group flex flex-col overflow-hidden text-left transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active && "ring-2 ring-primary")}>
                <span className="block w-full bg-muted p-2.5 sm:p-4"><ResumeSheet layout={previews[t.id]} className="block w-full rounded-md shadow-sm ring-1 ring-black/[0.06]" /></span>
                <span className="flex w-full flex-1 flex-col items-start gap-2 p-3 sm:p-4">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">{t.name}<Badge variant="success">ATS friendly</Badge></span>
                  <span className="hidden text-xs text-muted-foreground sm:block">{t.description}</span>
                  <span className={cn("mt-auto inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium [&_svg]:size-3.5", active ? "bg-primary text-primary-foreground" : "border border-border bg-card group-hover:bg-muted")}>
                    {active ? <><Check /> Selected</> : <><Eye /> Preview</>}
                  </span>
                </span>
              </button>
            );
          })}
        </section>

        <section ref={previewRef} aria-label="Preview" className="panel scroll-mt-24 p-4 sm:p-5 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:scrollbar-thin">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">{template.name}<span className="ml-2 font-sans text-sm font-normal text-muted-foreground">{layout.length === 1 ? "1 page" : `${layout.length} pages`}</span></h2>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setDialog("edit")}><Pencil /> Edit details</Button>
              <Button size="sm" variant="outline" onClick={() => whenComplete(() => setDialog("save"))}><Save /> Save to your resumes</Button>
            </div>
          </div>
          {missing.length > 0 && <p className="mb-4 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">Still needed before you can download: {missing.join(", ")}.</p>}
          <div className="space-y-4">
            {layout.map((_, i) => (
              <ResumeSheet key={i} layout={layout} page={i} label={`${template.name} template with your details, page ${i + 1} of ${layout.length}`} className="block w-full rounded-md shadow-md ring-1 ring-black/[0.06]" />
            ))}
          </div>
        </section>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        {dialog === "edit" && <EditDetails details={details} incomplete={missing.length > 0} onDone={(d, p) => { setDetails(d); setPreviews(p); setDialog(null); }} />}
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
