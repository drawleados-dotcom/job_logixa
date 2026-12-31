"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Eye, EyeOff, GripVertical, ImageUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/app/form";
import { StatusBadge } from "@/components/app/page";
import { ask, askConfirm } from "@/components/app/confirm";
import { SITE_ICONS } from "@/components/site/site-icons";
import { cn, humanize } from "@/lib/utils";
import { DEFAULT_SECTIONS, ICON_NAMES, parseLanding, SECTION_DEFS, type FieldDef, type LandingContent, type LandingImage, type ListDef, type MovableId, type SectionId } from "@/lib/landing/schema";
import { discardLandingDraftAction, publishLandingAction, saveLandingDraftAction, uploadSiteImageAction } from "@/server/actions/landing";

type Values = Record<string, unknown>;

/** `list` with the item at `from` moved to `to`. */
function moved<T>(list: T[], from: number, to: number) {
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

/** `version` changes when a draft is saved or discarded, or a page is published: the editor then takes `initial` again. */
export function LandingEditor({ initial, version, draft }: { initial: LandingContent; version: string; draft: { when: string; by: string | null } | null }) {
  const router = useRouter();
  const [loaded, setLoaded] = React.useState({ version, content: initial });
  const [content, setContent] = React.useState(initial);
  // Not on every refresh of the page: that would drop unsaved changes.
  if (loaded.version !== version) { setLoaded({ version, content: initial }); setContent(initial); }
  const [open, setOpen] = React.useState<SectionId | null>(null);
  const [pending, start] = React.useTransition();
  const [task, setTask] = React.useState<"save" | "publish" | "preview" | "discard" | null>(null);
  const changed = content !== loaded.content;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor));

  // Leaving with unsaved changes asks first.
  React.useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const setSection = (id: SectionId, values: Values) => setContent((c) => ({ ...c, sections: { ...c.sections, [id]: { ...c.sections[id], ...values } } }));
  const move = (from: number, to: number) => setContent((c) => (to < 0 || to >= c.order.length || from === to ? c : { ...c, order: moved(c.order, from, to) }));
  const toggle = (id: MovableId) => setContent((c) => ({ ...c, hidden: c.hidden.includes(id) ? c.hidden.filter((x) => x !== id) : [...c.hidden, id] }));
  const onDragEnd = ({ active, over }: DragEndEvent) => { if (over) move(content.order.indexOf(active.id as MovableId), content.order.indexOf(over.id as MovableId)); };

  /** Checks the content here first, so the message names the section without a round trip. */
  const valid = () => {
    const r = parseLanding(content);
    if (!r.ok) toast.error(r.error);
    return r.ok;
  };
  const go = (what: NonNullable<typeof task>, action: () => Promise<{ ok: boolean; message?: string; error?: string }>, done?: () => void) => {
    setTask(what);
    start(async () => {
      const r = await action();
      if (r.ok) { toast.success(r.message); done?.(); router.refresh(); } else toast.error(r.error);
      setTask(null);
    });
  };
  const save = () => { if (valid()) go("save", () => saveLandingDraftAction(content)); };
  const preview = () => {
    if (!changed) { window.open("/site-preview", "_blank"); return; }
    if (!valid()) return;
    const tab = window.open("", "_blank"); // opened by the click itself, so it isn't blocked as a pop-up
    go("preview", async () => {
      const r = await saveLandingDraftAction(content);
      if (!r.ok) tab?.close();
      return r;
    }, () => { if (tab) tab.location.href = "/site-preview"; });
  };
  const publish = async () => {
    if (!valid()) return;
    const note = await ask({ title: "Publish the landing page?", description: "Visitors see these changes right away. You can go back to an earlier version at any time.", input: { label: "What changed (optional)", maxLength: 200 }, confirmLabel: "Publish" });
    if (note !== null) go("publish", () => publishLandingAction(content, note));
  };
  const discard = async () => {
    if (!(await askConfirm({ title: "Discard the draft?", description: "The editor goes back to the page that is live on the website.", confirmLabel: "Discard", destructive: true }))) return;
    if (draft) go("discard", discardLandingDraftAction);
    else setContent(loaded.content);
  };

  /** A section that keeps its place at the top or bottom of the page. */
  const fixed = (id: "announcement" | "footer") => (
    <Card className="overflow-hidden">
      <RowHeader id={id} open={open === id} onOpen={() => setOpen(open === id ? null : id)} />
      {open === id && <div id={`fields-${id}`} className="border-t p-5 sm:p-6"><SectionFields id={id} values={content.sections[id]} onChange={(v) => setSection(id, v)} /></div>}
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="panel sticky top-[5.5rem] z-20 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
          {changed ? <StatusBadge status="PENDING" label="Unsaved changes" /> : draft ? <StatusBadge status="DRAFT" label="Draft" /> : <StatusBadge status="PUBLISHED" label="Same as the website" />}
          {draft && <span className="text-xs text-muted-foreground">Draft saved {draft.when}{draft.by && ` by ${draft.by}`}. Not on the website yet.</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {(changed || draft) && <Button variant="ghost" className="text-destructive" disabled={pending} loading={task === "discard"} onClick={discard}>Discard</Button>}
          <Button variant="outline" disabled={pending} loading={task === "preview"} onClick={preview}><ExternalLink /> Preview</Button>
          <Button variant="outline" disabled={pending || !changed} loading={task === "save"} onClick={save}>Save draft</Button>
          <Button variant="accent" disabled={pending || (!changed && !draft)} loading={task === "publish"} onClick={publish}>Publish</Button>
        </div>
      </div>

      <fieldset disabled={pending} className="space-y-3">
      {fixed("announcement")}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <ol className="space-y-3" aria-label="Sections, in page order">
          {content.order.map((id, i) => (
            <SectionRow key={id} id={id} index={i} count={content.order.length} hidden={content.hidden.includes(id)} open={open === id}
              onOpen={() => setOpen(open === id ? null : id)} onMove={(to) => move(i, to)} onToggle={() => toggle(id)}>
              <SectionFields id={id} values={content.sections[id]} onChange={(v) => setSection(id, v)} />
            </SectionRow>
          ))}
        </ol>
      </DndContext>

      {fixed("footer")}
      </fieldset>
    </div>
  );
}

function RowHeader({ id, open, onOpen, dim, children, lead }: { id: SectionId; open: boolean; onOpen: () => void; dim?: boolean; children?: React.ReactNode; lead?: React.ReactNode }) {
  const def = SECTION_DEFS[id];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:px-4">
      {lead}
      <div className={cn("min-w-0 flex-1", dim && "opacity-55", !lead && "pl-2")}>
        <div className="text-sm font-semibold">{def.name}</div>
        <p className="text-xs text-muted-foreground">{def.hint}</p>
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        {children}
        <Button size="sm" variant={open ? "secondary" : "outline"} aria-expanded={open} aria-controls={`fields-${id}`} aria-label={`${open ? "Close" : "Edit"} ${def.name}`} onClick={onOpen}>{open ? "Close" : "Edit"} <ChevronDown className={cn("transition-transform", open && "rotate-180")} /></Button>
      </div>
    </div>
  );
}

/** A section: drag it by its handle or use the arrows to move it, the eye to hide or show it. */
function SectionRow({ id, index, count, hidden, open, onOpen, onMove, onToggle, children }: {
  id: MovableId; index: number; count: number; hidden: boolean; open: boolean; onOpen: () => void; onMove: (to: number) => void; onToggle: () => void; children: React.ReactNode;
}) {
  const { name } = SECTION_DEFS[id];
  const drag = useDraggable({ id });
  const drop = useDroppable({ id });
  return (
    <li ref={drop.setNodeRef} className={cn("rounded-3xl transition-shadow", drop.isOver && !drag.isDragging && "ring-2 ring-brand-teal")}>
      <div ref={drag.setNodeRef} style={drag.transform ? { transform: `translate3d(0, ${drag.transform.y}px, 0)` } : undefined} className={cn("relative", drag.isDragging && "z-10")}>
        <Card className={cn("overflow-hidden", drag.isDragging && "shadow-2xl")}>
          <RowHeader id={id} open={open} onOpen={onOpen} dim={hidden} lead={
            <div className="flex items-center gap-2">
              <button type="button" {...drag.attributes} {...drag.listeners} aria-label={`Drag ${name} to another position`} className="flex h-9 w-7 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground hover:bg-muted active:cursor-grabbing"><GripVertical className="h-4 w-4" /></button>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums" aria-label={`Position ${index + 1}`}>{index + 1}</span>
            </div>
          }>
            {hidden && <StatusBadge status="DRAFT" label="Hidden" className="max-sm:hidden" />}
            <button type="button" className="icon-btn h-8 w-8" aria-pressed={!hidden} aria-label={hidden ? `Show ${name}` : `Hide ${name}`} title={hidden ? "Show on the website" : "Hide from the website"} onClick={onToggle}>{hidden ? <EyeOff /> : <Eye />}</button>
            <button type="button" className="icon-btn h-8 w-8 disabled:opacity-40" disabled={index === 0} aria-label={`Move ${name} up`} title="Move up" onClick={() => onMove(index - 1)}><ArrowUp /></button>
            <button type="button" className="icon-btn h-8 w-8 disabled:opacity-40" disabled={index === count - 1} aria-label={`Move ${name} down`} title="Move down" onClick={() => onMove(index + 1)}><ArrowDown /></button>
          </RowHeader>
          {open && <div id={`fields-${id}`} className="border-t p-5 sm:p-6">{children}</div>}
        </Card>
      </div>
    </li>
  );
}

function SectionFields({ id, values, onChange }: { id: SectionId; values: object; onChange: (v: Values) => void }) {
  const { fields, lists } = SECTION_DEFS[id];
  const all = values as Values;
  const defaults = DEFAULT_SECTIONS[id] as Values;
  return (
    <div className="space-y-6">
      {fields.length > 0 && <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => <FieldInput key={f.key} field={f} value={all[f.key]} original={defaults[f.key]} onChange={(v) => onChange({ [f.key]: v })} />)}
      </div>}
      {lists.map((list) => <ListFields key={list.key} list={list} items={all[list.key] as Values[]} defaults={defaults[list.key] as Values[]} onChange={(v) => onChange({ [list.key]: v })} />)}
    </div>
  );
}

/** The cards, steps or messages of a section. */
function ListFields({ list, items, defaults, onChange }: { list: ListDef; items: Values[]; defaults: Values[]; onChange: (v: Values[]) => void }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{list.label}</h3>
      {items.map((item, i) => (
        <div key={i} className="rounded-2xl border bg-muted/30 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{list.item} {i + 1}</span>
            <div className="flex gap-1.5">
              {list.max > 1 && list.min !== list.max && <>
                <button type="button" className="icon-btn h-8 w-8 disabled:opacity-40" disabled={i === 0} aria-label={`Move ${list.item} ${i + 1} up`} onClick={() => onChange(moved(items, i, i - 1))}><ArrowUp /></button>
                <button type="button" className="icon-btn h-8 w-8 disabled:opacity-40" disabled={i === items.length - 1} aria-label={`Move ${list.item} ${i + 1} down`} onClick={() => onChange(moved(items, i, i + 1))}><ArrowDown /></button>
                <button type="button" className="icon-btn h-8 w-8 text-destructive disabled:opacity-40" disabled={items.length <= list.min} aria-label={`Remove ${list.item} ${i + 1}`} onClick={() => onChange(items.filter((_, n) => n !== i))}><Trash2 /></button>
              </>}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {list.fields.map((f) => <FieldInput key={f.key} field={f} value={item[f.key]} original={defaults[i]?.[f.key]} onChange={(v) => onChange(items.map((x, n) => (n === i ? { ...x, [f.key]: v } : x)))} />)}
          </div>
        </div>
      ))}
      {items.length < list.max && <Button size="sm" variant="outline" onClick={() => onChange([...items, newItem(list.fields, defaults[0]!)])}><Plus /> Add {list.item}</Button>}
    </div>
  );
}

/** A new card: empty texts, with a photo, icon and link that work until they're changed. */
function newItem(fields: FieldDef[], sample: Values): Values {
  return Object.fromEntries(fields.map((f) => [f.key, f.type === "image" || f.type === "icon" || f.type === "link" || f.type === "number" ? sample[f.key] : f.type === "lines" ? [] : ""]));
}

function FieldInput({ field: f, value, original, onChange }: { field: FieldDef; value: unknown; original: unknown; onChange: (v: unknown) => void }) {
  const id = React.useId();
  const wide = f.type === "textarea" || f.type === "lines" || f.type === "image" || f.key === "title";
  const label = <label htmlFor={id} className="block text-sm font-medium">{f.label}{!f.optional && f.type !== "icon" && f.type !== "image" && <span className="text-destructive"> *</span>}</label>;
  let input: React.ReactNode;
  if (f.type === "image") return <div className="space-y-1.5 sm:col-span-2"><ImageInput label={f.label} hint={f.hint} decorative={f.decorative} value={value as LandingImage} original={original as LandingImage | undefined} onChange={onChange} /></div>;
  if (f.type === "icon") input = <IconInput id={id} value={value as string} onChange={onChange} />;
  else if (f.type === "lines") input = <LinesInput id={id} value={value as string[]} onChange={onChange} />;
  else if (f.type === "number") input = <Input id={id} type="number" min={0} max={f.max} step={1} value={value as number | string} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} />;
  else if (f.type === "textarea") input = <Textarea id={id} rows={3} maxLength={f.max} value={value as string} onChange={(e) => onChange(e.target.value)} />;
  else input = <Input id={id} maxLength={f.max ?? 500} value={value as string} onChange={(e) => onChange(e.target.value)} />;
  return <div className={cn("space-y-1.5", wide && "sm:col-span-2")}>{label}{input}{f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}</div>;
}

/** One entry per line. Keeps what is typed (blank lines too) while editing, and passes on the filled lines. */
function LinesInput({ id, value, onChange }: { id: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = React.useState(value.join("\n"));
  const lines = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean);
  React.useEffect(() => { setText((t) => (lines(t).join("\n") === value.join("\n") ? t : value.join("\n"))); }, [value]);
  return <Textarea id={id} rows={Math.max(4, value.length + 1)} value={text} onChange={(e) => { setText(e.target.value); onChange(lines(e.target.value)); }} />;
}

function IconInput({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const Icon = SITE_ICONS[value as keyof typeof SITE_ICONS];
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/[0.07] text-primary"><Icon className="h-5 w-5" /></span>
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)}>{ICON_NAMES.map((n) => <option key={n} value={n}>{humanize(n)}</option>)}</NativeSelect>
    </div>
  );
}

const FOCUS = [{ value: "50% 0%", label: "Top" }, { value: "50% 50%", label: "Middle" }, { value: "50% 100%", label: "Bottom" }, { value: "0% 50%", label: "Left" }, { value: "100% 50%", label: "Right" }];

function ImageInput({ label, hint, decorative, value, original, onChange }: { label: string; hint?: string; decorative?: boolean; value: LandingImage; original?: LandingImage; onChange: (v: LandingImage) => void }) {
  const file = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const { blob, width, height, name } = await shrink(f);
      const fd = new FormData();
      fd.set("file", new File([blob], name, { type: blob.type }));
      const r = await uploadSiteImageAction(fd);
      if (r.ok) onChange({ ...value, src: r.data.src, width, height, focus: "50% 50%" });
      else toast.error(r.error);
    } catch {
      toast.error("This image can't be read. Choose a JPG, PNG or WebP file.");
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };
  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:flex-row">
      <div className="h-32 w-full shrink-0 overflow-hidden rounded-xl bg-muted sm:w-48">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={value.src} alt="" className="h-full w-full object-cover" style={{ objectPosition: value.focus }} />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium">{label}</span>
          <Button size="sm" variant="outline" loading={busy} onClick={() => file.current?.click()}><ImageUp /> Replace image</Button>
          {original && value.src !== original.src && <Button size="sm" variant="ghost" disabled={busy} onClick={() => onChange(original)}>Use the original</Button>}
          <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" aria-label={`Replace ${label.toLowerCase()}`} className="sr-only" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
        </div>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
          {!decorative && <Field label="Description for screen readers"><Input value={value.alt} maxLength={200} onChange={(e) => onChange({ ...value, alt: e.target.value })} aria-label={`${label}: description for screen readers`} /></Field>}
          <Field label="Keep in view">
            <NativeSelect value={value.focus} aria-label={`${label}: part to keep in view`} onChange={(e) => onChange({ ...value, focus: e.target.value })}>
              {!FOCUS.some((o) => o.value === value.focus) && <option value={value.focus}>As set</option>}
              {FOCUS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </NativeSelect>
          </Field>
        </div>
      </div>
    </div>
  );
}

const MAX_SIDE = 2000;

/** Photos from a camera are far larger than the page needs: at most 2000 px a side, as WebP (which keeps transparency). */
async function shrink(f: File) {
  const bitmap = await createImageBitmap(f);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale)), height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
  if (!blob) throw new Error("toBlob failed");
  return { blob, width, height, name: blob.type === "image/webp" ? "image.webp" : "image.png" }; // browsers without WebP give a PNG
}
