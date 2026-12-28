"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { FileText, ImageIcon, Link2, Paperclip, Pencil, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";
import { FILE_RULES } from "@/lib/constants";
import { MAX_PROJECT_FILES, PROJECT_CATEGORIES, PROJECT_ROLES, PROJECT_STATUS_IDS, PROJECT_STATUS_LABEL, PROJECT_TYPE_IDS, PROJECT_TYPE_LABEL } from "@/lib/projects";
import type { getProject } from "@/lib/services/student";
import { fileSize } from "@/lib/utils";
import { improveWordingAction, removeProjectFileAction, saveProjectAction, uploadProjectFileAction } from "@/server/actions/student";
import { askConfirm } from "@/components/app/confirm";
import { FInput, FSelect, FTextarea } from "@/components/app/form";
import { FormSwitch } from "@/components/app/setting-switch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Box, ResumePageHeader, tealLink } from "../resumes/parts";
import { ProjectView } from "./project-view";

type SavedProject = Awaited<ReturnType<typeof getProject>>;
type Values = {
  title: string; projectType: string; category: string; role: string; startDate: string; endDate: string; status: string; skills: string[];
  description: string; contribution: string; outcome: string; githubUrl: string; liveUrl: string; published: boolean; onResume: boolean; visibleToEmployers: boolean;
};
type NewFile = { file: File; url: string };

const day = (d: Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const ACCEPT = [...FILE_RULES.document.ext, ".webp"];
const options = (ids: readonly string[], label: Record<string, string>) => ids.map((value) => ({ value, label: label[value]! }));

/** Add Project and Edit Project. Files chosen here are uploaded when the project is saved. */
export function ProjectForm({ project, ai }: { project?: SavedProject; ai: boolean }) {
  const router = useRouter();
  const draft = !project || !!project.draft;
  const form = useForm<Values>({
    defaultValues: {
      title: project?.title ?? "", projectType: project?.projectType ?? "", category: project?.category ?? "", role: project?.role ?? "",
      startDate: day(project?.startDate), endDate: day(project?.endDate), status: project?.status ?? "", skills: project?.skills ?? [],
      description: project?.description ?? "", contribution: project?.contribution ?? "", outcome: project?.outcome ?? "", githubUrl: project?.githubUrl ?? "", liveUrl: project?.liveUrl ?? "",
      // A draft is saved with everything off, so it starts from the usual choices again.
      published: draft || !!project?.published, onResume: draft || (project?.onResume ?? !!project?.published), visibleToEmployers: draft ? false : project?.visibleToEmployers ?? !!project?.published,
    },
  });
  const v = form.watch();
  // The server checks the form, so an error stays until its field is changed.
  React.useEffect(() => { const s = form.watch((_, { name }) => { if (name) form.clearErrors(name); }); return () => s.unsubscribe(); }, [form]);
  const [added, setAdded] = React.useState<NewFile[]>([]);
  const [saving, setSaving] = React.useState<"draft" | "publish" | null>(null);
  const [preview, setPreview] = React.useState(false);
  const [links, setLinks] = React.useState(!!(project?.githubUrl || project?.liveUrl));
  const picker = React.useRef<HTMLInputElement>(null);
  const saved = project?.evidence ?? [];
  // A cover from before projects had files isn't one of them.
  const oldCover = project?.imageKey && !saved.some((f) => f.key === project.imageKey) ? project.imageKey : null;
  const coverUrl = project?.coverUrl ?? added.find((f) => f.file.type.startsWith("image/"))?.url;
  const room = MAX_PROJECT_FILES - saved.length - added.length;

  const pick = (files: FileList | null) => {
    const ok: NewFile[] = [];
    for (const file of Array.from(files ?? [])) {
      const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
      const rule = ext === ".webp" ? FILE_RULES.image : FILE_RULES.document;
      if (!ACCEPT.includes(ext)) toast.error(`${file.name}: use ${ACCEPT.join(", ")}`);
      else if (file.size > rule.maxBytes) toast.error(`${file.name} is over ${rule.maxBytes / 1024 / 1024} MB`);
      else if (ok.length >= room) { toast.error(`A project can have up to ${MAX_PROJECT_FILES} files`); break; }
      else ok.push({ file, url: URL.createObjectURL(file) });
    }
    setAdded((a) => [...a, ...ok]);
    if (picker.current) picker.current.value = "";
  };

  async function save(asDraft: boolean) {
    setSaving(asDraft ? "draft" : "publish");
    form.clearErrors();
    try {
      const res: ActionResult<string> = await saveProjectAction({ ...form.getValues(), id: project?.id ?? "" }, asDraft);
      if (!res.ok) {
        const errors = Object.entries(res.fieldErrors ?? {}).filter(([, m]) => m?.[0]);
        if (errors.some(([k]) => k === "githubUrl" || k === "liveUrl")) setLinks(true);
        errors.forEach(([k, m], i) => form.setError(k as keyof Values, { message: m![0] }, { shouldFocus: i === 0 }));
        toast.error(errors.length > 1 ? `${errors.length} fields need your attention` : res.error);
        return;
      }
      const failed: string[] = [];
      for (const { file } of added) {
        const fd = new FormData();
        fd.set("file", file);
        const up = await uploadProjectFileAction(res.data, fd);
        if (!up.ok) failed.push(`${file.name}: ${up.error}`);
      }
      setAdded([]);
      if (failed.length) toast.error(`The project is saved, but not every file: ${failed.join(". ")}`);
      else toast.success(asDraft ? "Draft saved" : v.published ? "Published to your portfolio" : "Project saved");
      const stay = asDraft || failed.length;
      if (stay && project) router.refresh();
      else if (stay) router.replace(`/student/portfolio/${res.data}/edit`);
      else { window.scrollTo({ top: 0, behavior: "instant" }); router.push(`/student/portfolio/${res.data}`); }
    } catch {
      toast.error("Something went wrong. Check your connection and try again.");
    } finally {
      setSaving(null);
    }
  }
  /** A finished project that goes back to being a draft disappears from where it is shown: ask first. */
  const saveDraft = async () => {
    if (!draft && !(await askConfirm({ title: "Turn this project back into a draft?", description: "It leaves your portfolio, new resumes and employers' view until you publish it again.", confirmLabel: "Save as draft" }))) return;
    await save(true);
  };
  const toggle = (name: "published" | "onResume" | "visibleToEmployers") => ({ value: v[name], onChange: (on: boolean) => form.setValue(name, on, { shouldDirty: true }) });
  const removeSaved = async (key: string, name: string) => {
    if (!(await askConfirm({ title: `Remove ${name}?`, confirmLabel: "Remove", destructive: true }))) return;
    const res = await removeProjectFileAction(project!.id, key);
    if (res.ok) { toast.success(res.message); router.refresh(); } else toast.error(res.error);
  };
  const evidence = [...saved, ...added.map((f) => ({ name: f.file.name, mimeType: f.file.type, url: f.url }))];
  const busy = saving !== null;

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(false); }} noValidate>
      <ResumePageHeader title={project ? "Edit Project" : "Add Project"} here={project ? "Edit Project" : "Add Project"} description="Show what you built, what you contributed, and what you achieved."
        actions={draft && <span className="inline-flex items-center gap-2 rounded-xl bg-brand-teal/[0.12] px-4 py-2 text-sm font-semibold text-brand-teal"><Pencil className="h-4 w-4" /> Draft</span>} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
        <div className="min-w-0 space-y-5">
          <Box title="Project details">
            <div className="grid gap-4 sm:grid-cols-6">
              <FInput form={form} name="title" label="Project title" required className="sm:col-span-3" placeholder="Sales Analytics Dashboard" />
              <FSelect form={form} name="projectType" label="Project type" required className="sm:col-span-3" placeholder="Choose a type" options={options(PROJECT_TYPE_IDS, PROJECT_TYPE_LABEL)} />
              <FSelect form={form} name="category" label="Category" required className="sm:col-span-3" placeholder="Choose a category" options={PROJECT_CATEGORIES.map((c) => ({ value: c, label: c }))} />
              <FInput form={form} name="role" label="Your role" required className="sm:col-span-3" placeholder="Data Analyst" list="project-roles" />
              <datalist id="project-roles">{PROJECT_ROLES.map((r) => <option key={r} value={r} />)}</datalist>
              <FInput form={form} name="startDate" label="Start date" type="date" required className="sm:col-span-2" />
              <FInput form={form} name="endDate" label="End date" type="date" required={v.status === "COMPLETED"} className="sm:col-span-2" />
              <FSelect form={form} name="status" label="Status" required className="sm:col-span-2" placeholder="Choose a status" options={options(PROJECT_STATUS_IDS, PROJECT_STATUS_LABEL)} />
            </div>
            <SkillChips skills={v.skills} onChange={(s) => form.setValue("skills", s, { shouldDirty: true })} />
          </Box>

          <Box title="Contributions & outcomes">
            <div className="space-y-4">
              <FTextarea form={form} name="description" label="Project summary" required rows={2} maxLength={3000} className="[&_textarea]:min-h-[68px]" placeholder="Built a dashboard to track regional sales trends." />
              <div className="relative">
                <FTextarea form={form} name="contribution" label="My contribution" required rows={2} maxLength={1000} className="[&_textarea]:min-h-[68px]" placeholder="Cleaned sales data and built the dashboard." />
                <ImproveWording text={v.contribution} ai={ai} onUse={(t) => form.setValue("contribution", t, { shouldDirty: true })} />
              </div>
              <FTextarea form={form} name="outcome" label="Project outcome" required={v.status === "COMPLETED"} rows={2} maxLength={1000} className="[&_textarea]:min-h-[68px]" placeholder="Analyzed 5,000 sales records." hint="Only include results you can support." />
            </div>
          </Box>

          <Box title="Project evidence">
            <p className="-mt-3 mb-4 text-sm text-muted-foreground">Reports, screenshots, repository or live demo. Your first picture is the cover. Whoever can see the project can open its files.</p>
            <input ref={picker} type="file" multiple accept={ACCEPT.join(",")} className="hidden" aria-hidden="true" tabIndex={-1} onChange={(e) => pick(e.target.files)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Button type="button" variant="outline" className="border-brand-teal text-brand-teal" disabled={busy || room <= 0} onClick={() => picker.current?.click()}><Paperclip /> Upload files</Button>
              <Button type="button" variant="outline" className="border-brand-teal text-brand-teal" aria-expanded={links} onClick={() => setLinks(!links)}><Link2 /> Add project link</Button>
            </div>
            {links && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <FInput form={form} name="githubUrl" type="url" label="Repository" placeholder="https://github.com/you/project" />
                <FInput form={form} name="liveUrl" type="url" label="Live demo" placeholder="https://" />
              </div>
            )}
            {(saved.length > 0 || added.length > 0 || oldCover) && (
              <ul className="mt-4 divide-y rounded-2xl border">
                {oldCover && <FileRow name="Cover image" image onRemove={() => void removeSaved(oldCover, "the cover image")} />}
                {saved.map((f) => <FileRow key={f.key} name={f.name} image={f.mimeType.startsWith("image/")} note={fileSize(f.size)} href={f.url} onRemove={() => void removeSaved(f.key, f.name)} />)}
                {added.map((f) => <FileRow key={f.url} name={f.file.name} image={f.file.type.startsWith("image/")} note={`${fileSize(f.file.size)} · uploads when you save`} onRemove={() => setAdded((a) => a.filter((x) => x !== f))} />)}
              </ul>
            )}
          </Box>
        </div>

        <div className="min-w-0 space-y-5">
          <Box title="Portfolio preview"><ProjectView compact p={v} coverUrl={coverUrl} /></Box>
          <Box title="Visibility">
            <div className="divide-y [&>div]:py-3.5 [&>div:first-child]:pt-0">
              <FormSwitch label="Show in my portfolio" {...toggle("published")} />
              <FormSwitch label="Available to add to resume" {...toggle("onResume")} />
              <FormSwitch label="Visible to employers" hint="Employers you apply to and, if you are open to recruiters, those searching for talent" {...toggle("visibleToEmployers")} />
            </div>
            <p className="border-t pt-4 text-sm text-muted-foreground">You control who can see this project.{v.published && !v.visibleToEmployers && " Anyone with your public portfolio link can still see it there."}</p>
          </Box>
        </div>
      </div>

      <div className="panel z-20 mt-5 sm:sticky sm:bottom-3 flex flex-wrap justify-end gap-3 p-4">
        <Button type="button" variant="outline" className="border-primary text-primary" loading={saving === "draft"} disabled={busy} onClick={() => void saveDraft()}>{draft ? "Save Draft" : "Turn into Draft"}</Button>
        <Button type="button" variant="outline" className="border-primary text-primary" onClick={() => setPreview(true)}>Preview Project</Button>
        <Button type="submit" loading={saving === "publish"} disabled={busy}>{!v.published ? "Save Project" : draft || !project?.published ? "Publish to Portfolio" : "Save Changes"}</Button>
      </div>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent wide className="outline-none" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
          <DialogHeader><DialogTitle>Preview</DialogTitle><DialogDescription>How the project looks to others.</DialogDescription></DialogHeader>
          <ProjectView p={v} coverUrl={coverUrl} evidence={evidence} />
        </DialogContent>
      </Dialog>
    </form>
  );
}

function FileRow({ name, note, image, href, onRemove }: { name: string; note?: string; image?: boolean; href?: string; onRemove: () => void }) {
  const Icon = image ? ImageIcon : FileText;
  return (
    <li className="flex items-center gap-3 px-4 py-2.5 text-sm">
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        {href ? <a href={href} target="_blank" rel="noreferrer" className="block truncate font-medium hover:underline">{name}</a> : <span className="block truncate font-medium">{name}</span>}
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </span>
      <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`Remove ${name}`} onClick={onRemove}><X /></Button>
    </li>
  );
}

/** Chips with a cross, and a field that "Add skill" opens. */
function SkillChips({ skills, onChange }: { skills: string[]; onChange: (s: string[]) => void }) {
  const [open, setOpen] = React.useState(false), [text, setText] = React.useState("");
  const add = () => {
    const known = new Set(skills.map((s) => s.toLowerCase()));
    const more = text.split(",").map((s) => s.trim().slice(0, 60)).filter((s) => s && !known.has(s.toLowerCase()) && known.add(s.toLowerCase()));
    if (more.length) onChange([...skills, ...more].slice(0, 50));
    setText("");
  };
  return (
    <div className="mt-4">
      <div className="mb-2 text-sm font-medium">Skills</div>
      <div className="flex flex-wrap items-center gap-2">
        {skills.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-teal/[0.12] py-1 pl-3.5 pr-1.5 text-sm font-semibold text-brand-teal">
            {s}<button type="button" aria-label={`Remove ${s}`} onClick={() => onChange(skills.filter((x) => x !== s))} className="rounded-full p-1 hover:bg-brand-teal/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><X className="h-3.5 w-3.5" /></button>
          </span>
        ))}
        {open
          ? <Input autoFocus aria-label="Skill" value={text} placeholder="Type a skill, press Enter" className="h-9 w-56" onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }} onBlur={() => { add(); setOpen(false); }} />
          : <Button type="button" size="sm" variant="outline" className="h-9 border-brand-teal text-brand-teal" onClick={() => setOpen(true)}><Plus /> Add skill</Button>}
      </div>
    </div>
  );
}

/** Suggests better wording, which replaces the text only when the student takes it. */
function ImproveWording({ text, ai, onUse }: { text: string; ai: boolean; onUse: (t: string) => void }) {
  const [pending, start] = React.useTransition();
  const [better, setBetter] = React.useState<{ from: string; to: string } | null>(null);
  const improve = async () => {
    if (!text.trim()) { toast.error("Write what you did first"); return; }
    if (ai && !(await askConfirm({ title: "Improve wording with AI?", description: "This sends the text of this field to Anthropic's Claude. Nothing else is sent.", confirmLabel: "Continue" }))) return;
    start(async () => {
      const res = await improveWordingAction(text, ai);
      if (!res.ok) toast.error(res.error);
      else if (!res.data) toast.success("This already reads well");
      else setBetter({ from: text, to: res.data });
    });
  };
  return <>
    <button type="button" disabled={pending} onClick={() => void improve()} className={`absolute right-0 top-0 inline-flex items-center gap-1.5 text-sm disabled:opacity-50 ${tealLink}`}><Sparkles className="h-4 w-4" /> {pending ? "Improving…" : "Improve wording"}</button>
    {better && better.from === text && (
      <div role="status" className="mt-2 rounded-2xl bg-brand-teal/[0.08] p-4 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-teal">Suggested</p>
        <p className="mt-1 whitespace-pre-line break-words">{better.to}</p>
        <div className="mt-3 flex gap-2"><Button type="button" size="sm" onClick={() => { onUse(better.to); setBetter(null); }}>Use this</Button><Button type="button" size="sm" variant="ghost" onClick={() => setBetter(null)}>Keep mine</Button></div>
      </div>
    )}
  </>;
}
