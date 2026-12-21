"use client";
import * as React from "react";
import { Pencil, Plus } from "lucide-react";
import { previewTemplateAction, saveTemplateAction } from "@/server/actions/plans";
import { DEFAULT_RESUME_TEMPLATE, LAYOUT_COLORS, RESUME_KINDS, RESUME_TEMPLATES, layoutInfo, resumeTemplateSchema, type ResumeLayout, type ResumeTemplateId, type ResumeTemplateRow } from "@/lib/resume-templates";
import { ResumeSheet } from "@/app/student/resumes/resume-sheet";
import { useActionForm, Field, FInput, FSelect } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type StudentPlan = { id: string; name: string; active: boolean };
const LAYOUTS = RESUME_TEMPLATES.map((t) => ({ value: t.id, label: `${t.name} · ${t.kinds.length > 1 ? "Resume & CV" : RESUME_KINDS.find((k) => k.id === t.kinds[0])!.name}${t.photo ? " · with photo" : ""}` }));

/** Adds a template from one of the layouts, or edits `template`. */
export function TemplateDialog({ plans, template }: { plans: StudentPlan[]; template?: ResumeTemplateRow }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{template ? <Button size="sm"><Pencil /> Edit</Button> : <Button><Plus /> Add template</Button>}</DialogTrigger>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{template ? `Edit the ${template.name} template` : "Add a resume template"}</DialogTitle>
          <DialogDescription>{template ? "Changes apply to resumes made from now on." : "Start from a layout, then give it a name and your own colours."}</DialogDescription>
        </DialogHeader>
        <TemplateForm plans={plans} template={template} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function TemplateForm({ plans, template, onDone }: { plans: StudentPlan[]; template?: ResumeTemplateRow; onDone: () => void }) {
  const fixed = template?.id === DEFAULT_RESUME_TEMPLATE;
  const first = template?.layout ?? "executive";
  const { form, onSubmit, pending } = useActionForm(resumeTemplateSchema, (v) => saveTemplateAction(template?.id ?? null, v), {
    defaultValues: {
      layout: first, name: template?.name ?? "", description: template?.description ?? "", color: template?.color ?? LAYOUT_COLORS[first].color, bandColor: template?.bandColor ?? LAYOUT_COLORS[first].band ?? null,
      everyPlan: template?.everyPlan ?? true, planIds: template?.planIds ?? [],
    },
    onSuccess: onDone,
  });
  const { setValue } = form;
  const [layout, color, bandColor, everyPlan, planIds = []] = form.watch(["layout", "color", "bandColor", "everyPlan", "planIds"]);
  const own = LAYOUT_COLORS[layout as ResumeTemplateId];

  // Another layout starts in its own colours.
  const shown = React.useRef(first);
  React.useEffect(() => {
    if (shown.current === layout) return;
    shown.current = layout as ResumeTemplateId;
    setValue("color", own.color, { shouldValidate: true });
    setValue("bandColor", own.band ?? null);
  }, [layout, own, setValue]);

  // Redrawn shortly after the last change; an answer to an older choice is dropped.
  const [preview, setPreview] = React.useState<{ layout: ResumeLayout | null; error?: string }>({ layout: null });
  React.useEffect(() => {
    let current = true;
    const t = setTimeout(async () => {
      const res = await previewTemplateAction({ layout: layout as ResumeTemplateId, color, bandColor });
      if (current) setPreview((p) => (res.ok ? { layout: res.data } : { ...p, error: res.error }));
    }, 250);
    return () => { current = false; clearTimeout(t); };
  }, [layout, color, bandColor]);

  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  const swatch = (name: "color" | "bandColor", label: string, hint: string, value: string | null | undefined, original: string) => (
    <Field label={label} hint={hint} error={errors[name]?.message}>
      <span className="flex items-center gap-3">
        <input type="color" aria-label={label} value={value ?? original} onChange={(e) => setValue(name, e.target.value, { shouldValidate: true })} className="h-10 w-14 shrink-0 cursor-pointer rounded-xl border bg-card p-1" />
        <span className="text-sm uppercase tabular-nums text-muted-foreground">{value ?? original}</span>
        {value && value !== original && <button type="button" onClick={() => setValue(name, original, { shouldValidate: true })} className="text-xs font-semibold text-brand-teal hover:underline">Reset</button>}
      </span>
    </Field>
  );
  return (
    <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_14rem]" noValidate>
      <div className="grid content-start gap-4">
        {!fixed && <FSelect form={form} name="layout" label="Layout" options={LAYOUTS} hint={layoutInfo(layout as ResumeTemplateId).description} />}
        <FInput form={form} name="name" label="Template name" placeholder="e.g. Ocean" required />
        <FInput form={form} name="description" label="Short description" placeholder="Shown to students under the name" required />
        <div className="grid gap-4 sm:grid-cols-2">
          {swatch("color", "Main colour", "Headings and lines", color, own.color)}
          {own.band && swatch("bandColor", layout === "corporate" ? "Header colour" : "Side column colour", "The text on it turns white or dark by itself", bandColor, own.band)}
        </div>
        {fixed ? <p className="text-sm text-muted-foreground">Every student gets this template, whatever their plan.</p> : (
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-medium">Who can use it</legend>
            {([[true, "Every student", "Free plan included"], [false, "Only these plans", "Others see it with a lock"]] as const).map(([value, label, hint]) => (
              <label key={label} className={cn("flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-sm", everyPlan === value && "border-primary bg-primary/[0.04]")}>
                <input type="radio" name="who" checked={everyPlan === value} onChange={() => setValue("everyPlan", value, { shouldValidate: form.formState.isSubmitted })} className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" />
                <span><span className="font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
              </label>
            ))}
            {!everyPlan && (
              <div className="grid gap-2 pl-3 pt-1 sm:grid-cols-2">
                {plans.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={planIds.includes(p.id)} className="h-4 w-4 accent-[hsl(var(--primary))]"
                      onChange={(e) => setValue("planIds", e.target.checked ? [...planIds, p.id] : planIds.filter((x) => x !== p.id), { shouldValidate: form.formState.isSubmitted })} />
                    {p.name}{!p.active && <span className="text-xs text-muted-foreground">(hidden)</span>}
                  </label>
                ))}
              </div>
            )}
            {errors.planIds?.message && <p className="text-xs text-destructive">{errors.planIds.message}</p>}
          </fieldset>
        )}
      </div>
      <div className="order-first sm:order-none">
        <p className="mb-2 text-sm font-medium">Preview</p>
        {preview.layout ? <ResumeSheet layout={preview.layout} label="The template with sample details" className="mx-auto block w-full max-w-[14rem] rounded-md shadow-md ring-1 ring-black/10" />
          : <div className="mx-auto aspect-[595/842] w-full max-w-[14rem] animate-pulse rounded-md bg-foreground/[0.06]" />}
        {preview.error && <p className="mt-2 text-xs text-destructive">{preview.error}</p>}
      </div>
      <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>{template ? "Save template" : "Add template"}</Button></div>
    </form>
  );
}
