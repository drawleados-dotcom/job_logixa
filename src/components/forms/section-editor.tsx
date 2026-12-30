"use client";
import * as React from "react";
import { Award, Briefcase, FolderGit2, GraduationCap, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import type { z } from "zod";
import { useActionForm, FInput, FTextarea, FCheckbox, FSelect } from "@/components/app/form";
import { ActionButton } from "@/components/app/action-button";
import { useOpenSection } from "@/components/app/open-section";
import { FPlace } from "@/components/app/place-field";
import { FCompany } from "@/components/app/company-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { deleteSectionAction, upsertSectionAction } from "@/server/actions/student";
import type { SectionKind } from "@/lib/services/student";

/** The round icon in front of each entry. */
const KIND_ICON: Record<SectionKind, React.ComponentType<{ className?: string }>> = {
  education: GraduationCap, experience: Briefcase, project: FolderGit2, achievement: Trophy, certification: Award,
};

export type FieldDef = {
  /** "city" and "company": text fields with suggestions. */
  name: string; label: string; type?: "text" | "number" | "date" | "url" | "textarea" | "checkbox" | "select" | "city" | "company"; required?: boolean; full?: boolean; placeholder?: string; hint?: string;
  /** For type "select"; the first option is the default. */
  options?: { value: string; label: string }[];
};

const toDefault = (item: Record<string, any> | null, fields: FieldDef[]) => {
  const out: Record<string, unknown> = { id: item?.id ?? "" };
  for (const f of fields) {
    const v = item?.[f.name];
    if (f.type === "date") out[f.name] = v ? String(v).slice(0, 10) : "";
    else if (f.type === "checkbox") out[f.name] = !!v;
    else if (f.type === "select") out[f.name] = v ?? f.options?.[0]?.value ?? "";
    else if (Array.isArray(v)) out[f.name] = v.join(", ");
    else out[f.name] = v ?? "";
  }
  return out;
};

function ItemForm({ kind, schema, fields, item, onDone }: { kind: SectionKind; schema: z.ZodTypeAny; fields: FieldDef[]; item: Record<string, any> | null; onDone: () => void }) {
  const { form, onSubmit, pending } = useActionForm(schema, (v) => upsertSectionAction(kind, v), { defaultValues: toDefault(item, fields) as never, onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      {fields.map((f) =>
        f.type === "textarea" ? <FTextarea key={f.name} form={form} name={f.name} label={f.label} required={f.required} rows={4} className="sm:col-span-2" placeholder={f.placeholder} />
        : f.type === "checkbox" ? <FCheckbox key={f.name} form={form} name={f.name} label={f.label} className="sm:col-span-2" />
        : f.type === "city" ? <FPlace key={f.name} form={form} name={f.name as never} label={f.label} required={f.required} className={f.full ? "sm:col-span-2" : ""} placeholder={f.placeholder} hint={f.hint} />
        : f.type === "company" ? <FCompany key={f.name} form={form} name={f.name as never} label={f.label} required={f.required} className={f.full ? "sm:col-span-2" : ""} placeholder={f.placeholder} hint={f.hint} />
        : f.type === "select" ? <FSelect key={f.name} form={form} name={f.name} label={f.label} required={f.required} options={f.options ?? []} className={f.full ? "sm:col-span-2" : ""} hint={f.hint} />
        : <FInput key={f.name} form={form} name={f.name} label={f.label} required={f.required} type={f.type === "url" ? "url" : f.type ?? "text"} className={f.full ? "sm:col-span-2" : ""} placeholder={f.placeholder} hint={f.hint} />,
      )}
      <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="outline" onClick={onDone}>Cancel</Button><Button type="submit" loading={pending}>Save</Button></div>
    </form>
  );
}

/**
 * A list of profile entries with add / edit (in a dialog) / delete.
 * `inline`: for a section on the profile page: a round icon per entry, rows separated by lines, "Add" underneath.
 */
export function SectionEditor({ kind, label, items, schema, fields, render, inline, empty, section, unfinished, min = 1, lead }: {
  kind: SectionKind; label: string; items: Record<string, any>[]; schema: z.ZodTypeAny; fields: FieldDef[];
  render: (item: any) => { title: React.ReactNode; subtitle?: React.ReactNode; body?: React.ReactNode; extra?: React.ReactNode };
  inline?: boolean; empty?: string;
  /** My Profile section id: its profile strength link opens the first `unfinished` entry, or the "Add" form while there are fewer than `min`. */
  section?: string; unfinished?: (item: any) => boolean; min?: number;
  /** Takes the place of the round icon in front of an entry (inline lists). */
  lead?: (item: any) => React.ReactNode;
}) {
  const [editing, setEditing] = React.useState<Record<string, any> | null | undefined>(undefined);
  useOpenSection(section, () => {
    const fix = unfinished && items.find(unfinished);
    if (fix) setEditing(fix);
    else if (items.length < min) setEditing(null);
  });
  const Icon = KIND_ICON[kind];
  const dialog = (
    <Dialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)}>
      <DialogContent wide className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? "Edit" : "Add"} {label.toLowerCase()}</DialogTitle></DialogHeader>
        {editing !== undefined && <ItemForm key={editing?.id ?? "new"} kind={kind} schema={schema} fields={fields} item={editing} onDone={() => setEditing(undefined)} />}
      </DialogContent>
    </Dialog>
  );
  const actions = (it: Record<string, any>) => (
    <div className="flex shrink-0 gap-1.5 transition-opacity sm:opacity-60 sm:group-hover:opacity-100">
      <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => setEditing(it)} aria-label={`Edit ${label.toLowerCase()}`}><Pencil /></Button>
      <ActionButton size="icon" variant="outline" className="h-9 w-9 hover:border-destructive/40 hover:bg-destructive/5" aria-label={`Delete ${label.toLowerCase()}`} confirm={`Delete this ${label.toLowerCase()}?`} action={() => deleteSectionAction(kind, it.id)}><Trash2 className="text-destructive" /></ActionButton>
    </div>
  );
  if (inline)
    return (
      <div>
        {items.length === 0 && <p className="text-sm text-muted-foreground">{empty ?? `No ${label.toLowerCase()} added yet.`}</p>}
        <ul className="divide-y">
          {items.map((it) => {
            const r = render(it);
            return (
              <li key={it.id} className="group flex items-start gap-4 py-5 first:pt-1">
                {lead?.(it) ?? <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card text-primary"><Icon className="h-[18px] w-[18px]" /></span>}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{r.title}</div>
                  {r.subtitle && <div className="mt-0.5 text-sm text-muted-foreground">{r.subtitle}</div>}
                  {r.body && <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{r.body}</div>}
                  {r.extra}
                </div>
                {actions(it)}
              </li>
            );
          })}
        </ul>
        <Button type="button" variant="outline" size="sm" className="mt-2 h-9 font-semibold" onClick={() => setEditing(null)}><Plus /> Add {label.toLowerCase()}</Button>
        {dialog}
      </div>
    );
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><Button size="sm" onClick={() => setEditing(null)}><Plus /> Add {label}</Button></div>
      {items.length === 0 && <p className="rounded-3xl border border-dashed p-8 text-center text-sm text-muted-foreground">No {label.toLowerCase()} added yet.</p>}
      {items.map((it) => {
        const r = render(it);
        return (
          <div key={it.id} className="panel group flex items-start gap-4 p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-card text-primary"><Icon className="h-[18px] w-[18px]" /></span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{r.title}</div>
              {r.subtitle && <div className="text-sm text-muted-foreground">{r.subtitle}</div>}
              {r.body && <div className="mt-1 whitespace-pre-line text-sm">{r.body}</div>}
              {r.extra}
            </div>
            {actions(it)}
          </div>
        );
      })}
      {dialog}
    </div>
  );
}
