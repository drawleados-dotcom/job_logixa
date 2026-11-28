"use client";
import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { z } from "zod";
import { useActionForm, FInput, FTextarea, FCheckbox } from "@/components/app/form";
import { ActionButton } from "@/components/app/action-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { deleteSectionAction, upsertSectionAction } from "@/server/actions/student";
import type { SectionKind } from "@/lib/services/student";

export type FieldDef = { name: string; label: string; type?: "text" | "number" | "date" | "url" | "textarea" | "checkbox"; required?: boolean; full?: boolean; placeholder?: string; hint?: string };

const toDefault = (item: Record<string, any> | null, fields: FieldDef[]) => {
  const out: Record<string, unknown> = { id: item?.id ?? "" };
  for (const f of fields) {
    const v = item?.[f.name];
    if (f.type === "date") out[f.name] = v ? String(v).slice(0, 10) : "";
    else if (f.type === "checkbox") out[f.name] = !!v;
    else if (Array.isArray(v)) out[f.name] = v.join(", ");
    else out[f.name] = v ?? "";
  }
  return out;
};

function ItemForm({ kind, schema, fields, item, onDone }: { kind: SectionKind; schema: z.ZodTypeAny; fields: FieldDef[]; item: Record<string, any> | null; onDone: () => void }) {
  const { form, onSubmit, pending } = useActionForm(schema, (v) => upsertSectionAction(kind, v), { defaultValues: toDefault(item, fields) as never, onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
      {fields.map((f) =>
        f.type === "textarea" ? <FTextarea key={f.name} form={form} name={f.name} label={f.label} required={f.required} rows={4} className="sm:col-span-2" placeholder={f.placeholder} />
        : f.type === "checkbox" ? <FCheckbox key={f.name} form={form} name={f.name} label={f.label} className="sm:col-span-2" />
        : <FInput key={f.name} form={form} name={f.name} label={f.label} required={f.required} type={f.type === "url" ? "url" : f.type ?? "text"} className={f.full ? "sm:col-span-2" : ""} placeholder={f.placeholder} hint={f.hint} />,
      )}
      <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="outline" onClick={onDone}>Cancel</Button><Button type="submit" loading={pending}>Save</Button></div>
    </form>
  );
}

export function SectionEditor({ kind, label, items, schema, fields, render }: {
  kind: SectionKind; label: string; items: Record<string, any>[]; schema: z.ZodTypeAny; fields: FieldDef[];
  render: (item: any) => { title: React.ReactNode; subtitle?: React.ReactNode; body?: React.ReactNode; extra?: React.ReactNode };
}) {
  const [editing, setEditing] = React.useState<Record<string, any> | null | undefined>(undefined);
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><Button size="sm" onClick={() => setEditing(null)}><Plus /> Add {label}</Button></div>
      {items.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No {label.toLowerCase()} added yet.</p>}
      {items.map((it) => {
        const r = render(it);
        return (
          <div key={it.id} className="flex items-start justify-between gap-3 rounded-lg border bg-card p-4">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{r.title}</div>
              {r.subtitle && <div className="text-sm text-muted-foreground">{r.subtitle}</div>}
              {r.body && <div className="mt-1 whitespace-pre-line text-sm">{r.body}</div>}
              {r.extra}
            </div>
            <div className="flex shrink-0 gap-1">
              <Button size="icon" variant="ghost" onClick={() => setEditing(it)} aria-label="Edit"><Pencil /></Button>
              <ActionButton size="icon" variant="ghost" aria-label="Delete" confirm={`Delete this ${label.toLowerCase()}?`} action={() => deleteSectionAction(kind, it.id)}><Trash2 className="text-destructive" /></ActionButton>
            </div>
          </div>
        );
      })}
      <Dialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)}>
        <DialogContent wide>
          <DialogHeader><DialogTitle>{editing ? "Edit" : "Add"} {label.toLowerCase()}</DialogTitle></DialogHeader>
          {editing !== undefined && <ItemForm key={editing?.id ?? "new"} kind={kind} schema={schema} fields={fields} item={editing} onDone={() => setEditing(undefined)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
