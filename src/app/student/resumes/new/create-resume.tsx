"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Download, FileUp, Lock, PenLine, Plus, Save, UserRound } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { DEFAULT_RESUME_TEMPLATE, RESUME_KINDS, type StudentTemplate } from "@/lib/resume-templates";
import { resumeDetailsSchema, type ResumeDetails } from "@/lib/validation/student";
import type { CreateResumeStart } from "@/lib/services/student";
import { buildResumeAction, downloadResumeAction, importResumeAction, previewResumeAction, saveResumeDraftAction } from "@/server/actions/student";
import { UploadForm } from "@/components/app/action-button";
import { askConfirm } from "@/components/app/confirm";
import { FCheckbox, FInput, FTextarea, useActionForm } from "@/components/app/form";
import { FPlace } from "@/components/app/place-field";
import { FormSwitch } from "@/components/app/setting-switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox, Input } from "@/components/ui/input";
import { cn, plural, resumeFileName } from "@/lib/utils";
import { AchievementList, CertificationList, EducationList, ExperienceList } from "../../profile/sections";
import { Box, ResumePageHeader } from "../parts";
import { ResumeSheet } from "../resume-sheet";

type Include = "includeEducation" | "includeExperience" | "includeProjects" | "includeCertifications" | "includeAchievements";
type ListId = "educations" | "experiences" | "projects" | "certifications" | "achievements";
type FieldId = "personal" | "summary" | "skills" | "links";

/** The fields each part asks for, checked as they are for the whole resume. */
const FIELDS = {
  personal: resumeDetailsSchema.pick({ fullName: true, email: true, phone: true, location: true }),
  summary: resumeDetailsSchema.pick({ summary: true }),
  skills: resumeDetailsSchema.pick({ skills: true }),
  links: resumeDetailsSchema.pick({ links: true }),
} as const;
const SECTIONS: ({ title: string } & ({ field: FieldId } | { list: ListId; include: Include; add: string }))[] = [
  { title: "Personal Details", field: "personal" },
  { title: "Professional Summary", field: "summary" },
  { title: "Education", list: "educations", include: "includeEducation", add: "Add education" },
  { title: "Technical Skills", field: "skills" },
  { title: "Internships & Experience", list: "experiences", include: "includeExperience", add: "Add experience" },
  { title: "Academic & Live Projects", list: "projects", include: "includeProjects", add: "Add a project" },
  { title: "Certifications", list: "certifications", include: "includeCertifications", add: "Add certification" },
  { title: "Achievements", list: "achievements", include: "includeAchievements", add: "Add achievements" },
  { title: "Portfolio Links", field: "links" },
];
const FIELD_LABEL: Record<string, string> = { fullName: "full name", email: "email", phone: "phone", location: "location", links: "links", summary: "summary", skills: "skills" };
const EMPTY = { summary: "", skills: "", links: "", includeEducation: false, includeExperience: false, includeProjects: false, includeCertifications: false, includeAchievements: false, exclude: [], texts: {} };

/** Create Resume: the sections on the left, the resume as it will print on the right. */
export function CreateResume({ details: fromProfile, previews: firstPreviews, templates, kind: firstKind, draft, items }: CreateResumeStart) {
  const router = useRouter();
  const [details, setDetails] = React.useState<ResumeDetails>(draft?.details ?? fromProfile);
  const [previews, setPreviews] = React.useState(draft?.previews ?? firstPreviews);
  const [kindId, setKind] = React.useState(draft?.kind ?? firstKind);
  const [picked, setPicked] = React.useState(draft?.template ?? DEFAULT_RESUME_TEMPLATE);
  const [start, setStart] = React.useState<"profile" | "scratch" | "import" | "draft">(draft ? "draft" : "profile");
  const [changed, setChanged] = React.useState(!!draft);
  const [open, setOpen] = React.useState<number | "import" | "view" | "save" | null>(null);
  const [pageIndex, setPage] = React.useState(0);
  const [saving, startSave] = React.useTransition();
  const [downloading, startDownload] = React.useTransition();

  const offered = templates.filter((t) => t.kinds.includes(kindId));
  const template = offered.find((t) => t.id === picked) ?? offered.find((t) => t.id === DEFAULT_RESUME_TEMPLATE) ?? offered[0]!;
  const kind = RESUME_KINDS.find((k) => k.id === kindId)!;
  const layout = previews[kindId][template.id] ?? [[]];
  const page = Math.min(pageIndex, layout.length - 1);
  const pageLabel = (i: number) => `Your ${kind.name} in the ${template.name} template, page ${i + 1} of ${layout.length}`;
  const check = resumeDetailsSchema.safeParse(details);
  const missing = check.success ? [] : [...new Set(check.error.issues.map((i) => String(i.path[0])))];

  // Only the last change's preview is shown, whichever answer comes back last.
  const asked = React.useRef(0);
  const draw = React.useCallback(async (d: ResumeDetails) => {
    const n = ++asked.current;
    const res = await previewResumeAction(d).catch(() => null);
    if (n !== asked.current) return;
    if (res?.ok) setPreviews(res.data);
    else toast.error("The preview couldn't be updated. Try again.");
  }, []);
  const change = (d: ResumeDetails) => { setDetails(d); setChanged(true); void draw(d); };

  // An entry added or edited in one of the lists is saved to the profile; draw the resume with it.
  const entries = JSON.stringify(items), latest = React.useRef(details), seen = React.useRef(entries);
  React.useEffect(() => { latest.current = details; });
  React.useEffect(() => { if (seen.current !== entries) { seen.current = entries; void draw(latest.current); } }, [entries, draw]);

  const restart = async (from: "profile" | "scratch") => {
    if (changed && !(await askConfirm({ title: "Start again?", description: "This replaces what you have entered on this page. Your profile and saved resumes stay as they are.", confirmLabel: "Start again" }))) return;
    setStart(from);
    change(from === "profile" ? fromProfile : { ...fromProfile, ...EMPTY });
    setChanged(false);
  };
  const saveDraft = async () => {
    const res = await saveResumeDraftAction({ details, template: template.id, kind: kindId });
    if (res.ok) toast.success(res.message); else toast.error(res.error);
    return res.ok;
  };
  /** Runs when the resume has everything it needs; otherwise opens the first part that doesn't. */
  const whenComplete = (next: () => void) => {
    if (!missing.length) return next();
    toast.error(`Complete your resume first: ${missing.map((m) => FIELD_LABEL[m] ?? m).join(", ")}`);
    const first = SECTIONS.findIndex((s) => "field" in s && missing.some((m) => m in FIELDS[s.field].shape));
    if (first >= 0) setOpen(first);
  };
  const download = () => whenComplete(() => startDownload(async () => {
    const res = await downloadResumeAction({ ...details, template: template.id, kind: kindId });
    if (!res.ok) { toast.error(res.error); return; }
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(res.data), (c) => c.charCodeAt(0))], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = resumeFileName({ name: `${details.fullName} ${kind.name}`, mimeType: "application/pdf" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }));

  const left = new Set(details.exclude);
  const note = (s: (typeof SECTIONS)[number]) => {
    if ("field" in s) return { personal: details.fullName, summary: details.summary || "Add a summary", skills: details.skills || "Add skills", links: details.links || "Add LinkedIn / GitHub" }[s.field];
    const all = items[s.list], on = all.filter((x) => !left.has(x.id));
    if (!all.length) return s.add;
    if (!details[s.include] || !on.length) return "Not on this resume";
    if (s.list === "projects") return plural(on.length, "portfolio project");
    const x = on[0] as Record<string, unknown>;
    return `${x.degree ?? x.title ?? x.name}${on.length > 1 ? ` and ${on.length - 1} more` : ""}`;
  };
  const current = typeof open === "number" ? SECTIONS[open]! : null;
  const startButton = (id: "profile" | "scratch" | "import", label: string, Icon: typeof PenLine, onClick: () => void) => (
    <button type="button" aria-pressed={start === id} onClick={onClick}
      className={cn("inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold text-brand-teal transition-colors hover:bg-brand-teal/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", start === id && "border-brand-teal bg-brand-teal/[0.1]")}>
      <Icon className="h-4 w-4" /> {label}{start === id && <Check aria-hidden="true" className="h-4 w-4" />}
    </button>
  );

  return (
    <>
      <ResumePageHeader title="Create Resume" here="Resume Builder" />

      <Box title="Build Your Professional Resume" className="mb-5">
        <div className="flex flex-wrap gap-2">
          {startButton("profile", "Start from profile", UserRound, () => void restart("profile"))}
          {startButton("scratch", "Start from scratch", PenLine, () => void restart("scratch"))}
          {startButton("import", "Import existing resume", FileUp, () => setOpen("import"))}
        </div>
        {start === "draft" && <p className="mt-3 text-sm text-muted-foreground">You are continuing your saved draft.</p>}
        {start === "scratch" && <p className="mt-3 text-sm text-muted-foreground">Your name and contact details are kept. Open each section to choose what goes in.</p>}
        {start === "import" && <p className="mt-3 text-sm text-muted-foreground">Your contact details, summary and skills come from the file. Education, experience and projects come from your profile, so check those sections.</p>}
      </Box>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Box title="Resume Sections">
          <ul className="space-y-2.5">
            {SECTIONS.map((s, i) => {
              const incomplete = "field" in s && missing.some((m) => m in FIELDS[s.field].shape);
              return (
                <li key={s.title}>
                  <button type="button" onClick={() => setOpen(i)} className="flex w-full items-center gap-3 rounded-xl bg-primary/[0.05] px-4 py-3 text-left transition-colors hover:bg-primary/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="min-w-0 flex-1"><span className="block font-semibold text-primary">{s.title}</span><span className="block truncate text-xs text-muted-foreground">{note(s)}</span></span>
                    {incomplete && <Badge variant="warning">Needed</Badge>}
                    <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Box>

        <Box title="Live Resume Preview" actions={
          <div role="group" aria-label="CV or resume" className="flex rounded-full bg-muted p-1">
            {RESUME_KINDS.map((k) => <button key={k.id} type="button" title={`${k.audience}. ${k.description}`} aria-pressed={k.id === kindId} onClick={() => { setKind(k.id); setPage(0); setChanged(true); }} className={cn("rounded-full px-4 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", k.id === kindId ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{k.name}</button>)}
          </div>
        }>
          <div role="group" aria-label="Template" className="-mx-1 mb-4 flex gap-3 overflow-x-auto px-1 pb-2 pt-1 scrollbar-thin">
            {offered.map((t) => (
              <button key={t.id} type="button" title={t.locked ? `${t.description}. Comes with the ${t.locked.join(" or ")} plan` : t.description} aria-pressed={t.id === template.id} onClick={() => { setPicked(t.id); setPage(0); setChanged(true); }}
                className={cn("w-[4.75rem] shrink-0 rounded-lg p-1 text-center text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", t.id === template.id ? "bg-primary/[0.07] font-semibold text-primary ring-2 ring-primary" : "text-muted-foreground hover:bg-muted")}>
                <ResumeSheet layout={previews[kindId][t.id] ?? [[]]} className="block w-full rounded-sm ring-1 ring-black/10" />
                <span className="mt-1 flex items-center justify-center gap-1"><span className="truncate">{t.name}</span>{t.locked && <Lock aria-label="On another plan" className="h-3 w-3 shrink-0" />}</span>
              </button>
            ))}
          </div>
          {template.locked && <p className="mb-4 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">{template.name} comes with the {template.locked.join(" or ")} plan. <Link href="/student/plans" className="font-semibold text-primary hover:underline">See plans and prices</Link></p>}
          {!template.locked && missing.length > 0 && <p className="mb-4 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">Still needed before you can download: {missing.map((m) => FIELD_LABEL[m] ?? m).join(", ")}.</p>}
          <div className="rounded-xl bg-muted p-3 sm:p-6">
            <ResumeSheet layout={layout} page={page} label={pageLabel(page)} className="mx-auto block w-full max-w-[34rem] rounded-md shadow-md ring-1 ring-black/[0.06]" />
            {layout.length > 1 && (
              <div className="mt-3 flex items-center justify-center gap-1 text-sm text-muted-foreground">
                <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft /></Button>
                <span aria-live="polite" className="tabular-nums">Page {page + 1} of {layout.length}</span>
                <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Next page" disabled={page === layout.length - 1} onClick={() => setPage(page + 1)}><ChevronRight /></Button>
              </div>
            )}
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button variant="outline" loading={saving} onClick={() => startSave(async () => { if (await saveDraft()) setChanged(true); })}>Save Draft</Button>
            <Button variant="outline" onClick={() => setOpen("view")}>Preview</Button>
            {template.locked ? <Button asChild><Link href="/student/plans"><Lock /> Get this template</Link></Button> : <>
              <Button variant="outline" loading={downloading} onClick={download}>{!downloading && <Download />} Download PDF</Button>
              <Button onClick={() => whenComplete(() => setOpen("save"))}><Save /> Save to my resumes</Button>
            </>}
          </div>
        </Box>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">Check that everything on your resume is accurate before you send it.</p>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        {current && "field" in current && <FieldsDialog key={current.field} title={current.title} id={current.field} details={details} onDone={(v) => { change({ ...details, ...v }); setOpen(null); }} />}
        {current && "list" in current && (
          <DialogContent wide className="outline-none" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
            <DialogHeader>
              <DialogTitle>{current.title}</DialogTitle>
              <DialogDescription>Tick what goes on this resume. {current.list === "projects" ? "Projects come from your portfolio." : "What you add or edit here is saved to your profile too."}</DialogDescription>
            </DialogHeader>
            <FormSwitch label="Show this section on the resume" value={details[current.include]} onChange={(on) => change({ ...details, [current.include]: on })} />
            <SectionItems list={current.list} items={items[current.list]} disabled={!details[current.include]} left={left}
              onToggle={(id, on) => change({ ...details, exclude: on ? [...left].filter((x) => x !== id) : [...left, id] })}
              onAddProject={() => void saveDraft().then((ok) => { if (ok) router.push("/student/portfolio/new"); })} />
            <div className="flex justify-end"><Button onClick={() => setOpen(null)}>Done</Button></div>
          </DialogContent>
        )}
        {open === "import" && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Import existing resume</DialogTitle>
              <DialogDescription>We read your contact details, summary and skills from the file, and keep the file in your resumes.</DialogDescription>
            </DialogHeader>
            <UploadForm showError className="grid gap-4" action={async (fd) => {
              const res = await importResumeAction(fd);
              if (res.ok) {
                // "India" in the file says less than the profile's "Chennai, Tamil Nadu, India".
                const { location, ...found } = res.data;
                change({ ...fromProfile, ...found, location: location && !fromProfile.location.includes(location) ? location : fromProfile.location }); setStart("import"); setOpen(null); }
              return res;
            }}>
              <label className="text-sm">File (PDF or DOCX, max 5 MB)<Input name="file" type="file" accept=".pdf,.docx" required className="mt-1" /></label>
              {changed && <p className="text-sm text-muted-foreground">This replaces what you have entered on this page.</p>}
              <div className="flex justify-end"><Button type="submit">Import</Button></div>
            </UploadForm>
          </DialogContent>
        )}
        {open === "view" && (
          <DialogContent wide className="outline-none" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
            <DialogHeader><DialogTitle>{template.name} {kind.name}</DialogTitle><DialogDescription>{plural(layout.length, "page")}, exactly as it downloads.</DialogDescription></DialogHeader>
            {layout.map((_, i) => <ResumeSheet key={i} layout={layout} page={i} label={pageLabel(i)} className="block w-full rounded-md shadow-md ring-1 ring-black/[0.06]" />)}
          </DialogContent>
        )}
        {open === "save" && <SaveResume details={details} template={template} kind={kind} onDone={() => router.push("/student/resumes")} />}
      </Dialog>
    </>
  );
}

/** One of the parts typed on this page. */
function FieldsDialog({ title, id, details, onDone }: { title: string; id: FieldId; details: ResumeDetails; onDone: (v: Partial<ResumeDetails>) => void }) {
  const schema = FIELDS[id] as z.ZodType<Partial<ResumeDetails>, z.ZodTypeDef, Partial<ResumeDetails>>;
  const { form, onSubmit } = useActionForm(schema, async (v) => ({ ok: true as const, data: v }), {
    defaultValues: Object.fromEntries(Object.keys(FIELDS[id].shape).map((k) => [k, details[k as keyof ResumeDetails]])) as Partial<ResumeDetails>, refresh: false, onSuccess: onDone,
  });
  return (
    <DialogContent wide={id === "personal"}>
      <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Changes here apply to this resume only.</DialogDescription></DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
        {id === "personal" && <>
          <FInput form={form} name="fullName" label="Full name" required />
          <FInput form={form} name="email" label="Email" type="email" required />
          <FInput form={form} name="phone" label="Phone" type="tel" required />
          <FPlace form={form} name="location" label="Location" store="label" required />
        </>}
        {id === "summary" && <FTextarea form={form} name="summary" label="Professional summary" rows={5} hint="Who you are, your strongest skills and the role you want." className="sm:col-span-2" required />}
        {id === "skills" && <FTextarea form={form} name="skills" label="Skills" rows={3} placeholder="SQL, Excel, Power BI" hint="Separated by commas" className="sm:col-span-2" required />}
        {id === "links" && <FInput form={form} name="links" label="Links" placeholder="linkedin.com/in/you · github.com/you" className="sm:col-span-2" required />}
        <div className="flex justify-end sm:col-span-2"><Button type="submit">Update resume</Button></div>
      </form>
    </DialogContent>
  );
}

/** The profile entries of a section, each with a checkbox. */
function SectionItems({ list, items, left, disabled, onToggle, onAddProject }: { list: ListId; items: { id: string }[]; left: Set<string>; disabled: boolean; onToggle: (id: string, on: boolean) => void; onAddProject: () => void }) {
  const lead = (x: { id: string; title?: string; degree?: string; name?: string }) => (
    <Checkbox className="mt-1 h-5 w-5 shrink-0" aria-label={`Include ${x.degree ?? x.title ?? x.name}`} disabled={disabled} checked={!disabled && !left.has(x.id)} onChange={(e) => onToggle(x.id, e.target.checked)} />
  );
  if (list === "educations") return <EducationList items={items} lead={lead} />;
  if (list === "experiences") return <ExperienceList items={items} lead={lead} />;
  if (list === "certifications") return <CertificationList items={items} lead={lead} />;
  if (list === "achievements") return <AchievementList items={items} lead={lead} />;
  return (
    <div>
      {items.length === 0 ? <p className="text-sm text-muted-foreground">No projects are available for resumes yet.</p> : (
        <ul className="divide-y">
          {(items as CreateResumeStart["items"]["projects"]).map((p) => (
            <li key={p.id} className="flex items-start gap-4 py-4 first:pt-0">{lead(p)}<div className="min-w-0"><div className="break-words font-semibold">{p.title}</div>{p.skills.length > 0 && <div className="text-sm text-muted-foreground">{p.skills.join(", ")}</div>}</div></li>
          ))}
        </ul>
      )}
      <Button type="button" variant="outline" size="sm" className="mt-3 h-9" onClick={onAddProject}><Plus /> Add project</Button>
      <p className="mt-2 text-xs text-muted-foreground">This saves your resume as a draft, then opens Add Project.</p>
    </div>
  );
}

const saveSchema = z.object({ name: z.string().trim().min(2, "Enter a name").max(100), makeDefault: z.boolean() });

function SaveResume({ details, template, kind, onDone }: { details: ResumeDetails; template: StudentTemplate; kind: (typeof RESUME_KINDS)[number]; onDone: () => void }) {
  const { form, onSubmit, pending } = useActionForm(saveSchema, (v) => buildResumeAction({ ...details, ...v, template: template.id, kind: kind.id }), {
    defaultValues: { name: `${details.fullName} ${kind.name}`, makeDefault: false }, refresh: false, onSuccess: onDone,
  });
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Save to my resumes</DialogTitle>
        <DialogDescription>Saves this {kind.name} as a PDF that you can send with job applications.</DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <FInput form={form} name="name" label="Name" required />
        <FCheckbox form={form} name="makeDefault" label="Make this my primary resume" />
        <div className="flex justify-end"><Button type="submit" loading={pending}>Save {kind.name}</Button></div>
      </form>
    </DialogContent>
  );
}
