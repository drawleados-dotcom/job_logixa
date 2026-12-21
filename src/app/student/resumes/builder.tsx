"use client";
import * as React from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Download, Lock, Maximize2, Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { DEFAULT_RESUME_TEMPLATE, RESUME_KINDS, type ResumeKind, type ResumePreviews, type StudentTemplate } from "@/lib/resume-templates";
import { resumeDetailsSchema, type ResumeDetails } from "@/lib/validation/student";
import { buildResumeAction, downloadResumeAction, previewResumeAction } from "@/server/actions/student";
import { useActionForm, FCheckbox, FInput, FTextarea } from "@/components/app/form";
import { FPlace } from "@/components/app/place-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn, resumeFileName } from "@/lib/utils";
import { ResumeSheet } from "./resume-sheet";

const FIELD_LABEL: Record<string, string> = { fullName: "full name", email: "email", phone: "phone", location: "location", links: "links", summary: "summary", skills: "skills" };

/**
 * CV or resume, then that kind's templates beside the selected one, sized to fit the screen. Each kind has
 * its own templates; Classic is in both, and is picked again when the other kind doesn't have the template.
 * A template of another plan can be looked at, but not downloaded or saved.
 * `header` places the Download button above the builder; without it the button sits with the others.
 */
export function ResumeBuilder({ details: initialDetails, previews: initialPreviews, templates, kind: initialKind, header, onSaved }: {
  details: ResumeDetails; previews: ResumePreviews; templates: StudentTemplate[]; kind: ResumeKind; header?: (download: React.ReactNode) => React.ReactNode; onSaved?: () => void;
}) {
  const [details, setDetails] = React.useState(initialDetails);
  const [previews, setPreviews] = React.useState(initialPreviews);
  const [kindId, setKind] = React.useState(initialKind);
  const [picked, setSelected] = React.useState<string>(DEFAULT_RESUME_TEMPLATE);
  const offered = templates.filter((t) => t.kinds.includes(kindId));
  const template = offered.find((t) => t.id === picked) ?? offered.find((t) => t.id === DEFAULT_RESUME_TEMPLATE) ?? offered[0]!;
  const selected = template.id;
  const [dialog, setDialog] = React.useState<"edit" | "save" | "view" | null>(null);
  const [downloading, startDownload] = React.useTransition();
  const [pageIndex, setPage] = React.useState(0);

  const kind = RESUME_KINDS.find((k) => k.id === kindId)!;
  const title = `${template.name} ${kind.name}`;
  const layout = previews[kindId][selected] ?? [[]];
  const page = Math.min(pageIndex, layout.length - 1); // edited details can leave fewer pages
  const pageLabel = (i: number) => `${title} with your details, page ${i + 1} of ${layout.length}`;
  const check = resumeDetailsSchema.safeParse(details);
  const missing = check.success ? [] : [...new Set(check.error.issues.map((i) => FIELD_LABEL[String(i.path[0])] ?? String(i.path[0])))];

  /** Runs when the resume has everything it needs; otherwise opens the details with what's missing marked. */
  const whenComplete = (next: () => void) => {
    if (check.success) return next();
    toast.error(`Complete your ${kind.name === "CV" ? "CV" : "resume"} details first: ${missing.join(", ")}`);
    setDialog("edit");
  };
  const download = () => whenComplete(() => startDownload(async () => {
    const res = await downloadResumeAction({ ...details, template: selected, kind: kindId });
    if (!res.ok) { toast.error(res.error); return; }
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(res.data), (c) => c.charCodeAt(0))], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = resumeFileName({ name: `${details.fullName} ${title}`, mimeType: "application/pdf" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }));

  const plansLink = template.locked && <Link href="/student/plans"><Lock /> Get this template</Link>;
  const downloadButton = (size?: "sm") => plansLink ? <Button asChild size={size}>{plansLink}</Button> : <Button size={size} onClick={download} loading={downloading}>{!downloading && <Download />} Download</Button>;

  return (
    // One block, so the parts keep their own spacing inside a popup.
    <div className="min-w-0">
      {header?.(downloadButton())}

      <div role="group" aria-label="CV or resume" className="mb-4 grid grid-cols-2 gap-2 sm:max-w-xl sm:gap-3">
        {RESUME_KINDS.map((k) => {
          const active = k.id === kindId;
          return (
            <button key={k.id} type="button" aria-pressed={active} onClick={() => { setKind(k.id); if (!template.kinds.includes(k.id)) setSelected(DEFAULT_RESUME_TEMPLATE); setPage(0); }}
              className={cn("panel p-3 text-left transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4", active && "ring-2 ring-primary")}>
              <span className="flex items-start justify-between gap-2 text-sm font-medium"><span>{k.name} <span className="font-normal text-muted-foreground">· {k.audience}</span></span>{active && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{k.description}</span>
            </button>
          );
        })}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-5">
        <section aria-label="Templates" className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-1">
          {offered.map((t) => {
            const active = t.id === selected;
            return (
              <button key={t.id} type="button" aria-pressed={active} onClick={() => { setSelected(t.id); setPage(0); }}
                className={cn("panel flex items-center gap-2 p-2.5 text-left transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3 sm:p-3", active && "ring-2 ring-primary")}>
                <ResumeSheet layout={previews[kindId][t.id] ?? [[]]} className="block w-8 shrink-0 sm:w-11 rounded-sm shadow-sm ring-1 ring-black/10" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 text-sm font-medium"><span className="min-w-0 break-words">{t.name}</span>{t.locked ? <Lock aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> : active && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />}</span>
                  <span className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{t.description}</span>
                  {t.locked ? <Badge variant="warning" className="mt-1.5 whitespace-nowrap px-1.5 sm:px-2.5">{t.locked[0]} plan</Badge> : t.photo
                    ? <Badge variant="default" className="mt-1.5 whitespace-nowrap px-1.5 sm:px-2.5">With photo</Badge>
                    : <Badge variant="success" className="mt-1.5 whitespace-nowrap px-1.5 sm:px-2.5">ATS friendly</Badge>}
                </span>
              </button>
            );
          })}
        </section>

        <section aria-label="Preview" className="panel p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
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
              {!template.locked && <Button size="sm" variant="outline" onClick={() => whenComplete(() => setDialog("save"))}><Save /> Save to my resumes</Button>}
              {!header && downloadButton("sm")}
            </div>
          </div>
          {template.locked && <p className="mb-4 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">{template.name} comes with the {template.locked.join(" or ")} plan. <Link href="/student/plans" className="font-semibold text-primary hover:underline">See plans and prices</Link></p>}
          {!template.locked && missing.length > 0 && <p className="mb-4 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">Still needed before you can download: {missing.join(", ")}.</p>}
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
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{layout.length === 1 ? "1 page" : `${layout.length} pages`}, exactly as it downloads.</DialogDescription>
            </DialogHeader>
            {layout.map((_, i) => <ResumeSheet key={i} layout={layout} page={i} label={pageLabel(i)} className="block w-full rounded-md shadow-md ring-1 ring-black/[0.06]" />)}
          </DialogContent>
        )}
        {dialog === "save" && <SaveResume details={details} template={template} kind={kind} onDone={() => { setDialog(null); onSaved?.(); }} />}
      </Dialog>
    </div>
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

const saveSchema = z.object({ name: z.string().trim().min(2, "Enter a name").max(100), makeDefault: z.boolean() });

function SaveResume({ details, template, kind, onDone }: { details: ResumeDetails; template: StudentTemplate; kind: (typeof RESUME_KINDS)[number]; onDone: () => void }) {
  const { form, onSubmit, pending } = useActionForm(saveSchema, (v) => buildResumeAction({ ...details, ...v, template: template.id, kind: kind.id }), {
    defaultValues: { name: `${template.name} ${kind.name}`, makeDefault: false }, onSuccess: onDone,
  });
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Save to my resumes</DialogTitle>
        <DialogDescription>Saves the {template.name} {kind.name} as a PDF that you can send with job applications.</DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <FInput form={form} name="name" label="Name" required />
        <FCheckbox form={form} name="makeDefault" label="Make this my default resume" />
        <div className="flex justify-end"><Button type="submit" loading={pending}>Save {kind.name}</Button></div>
      </form>
    </DialogContent>
  );
}
