"use client";
import * as React from "react";
import { useFieldArray } from "react-hook-form";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { brandingSchema, recruitmentSlaSchema, type BrandingInput } from "@/lib/validation/org";
import { SLA_FIELDS, SLA_MAX, SLA_MIN, type RecruitmentSla } from "@/lib/recruitment-sla";
import { NOTIFICATION_KINDS } from "@/lib/notification-prefs";
import { updateBrandingAction, updateNotificationPrefsAction, updateRecruitmentSlaAction } from "@/server/actions/company";
import { Button } from "@/components/ui/button";
import { FInput, FTextarea, useActionForm } from "./form";

/** Settings → Recruitment SLAs. */
export function SlaForm({ sla, canEdit }: { sla: RecruitmentSla; canEdit: boolean }) {
  const { form, onSubmit, pending } = useActionForm(recruitmentSlaSchema, updateRecruitmentSlaAction as never, { defaultValues: sla as never });
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SLA_FIELDS.map((f) => <FInput key={f.key} form={form} name={f.key} label={`${f.label} (days)`} hint={f.hint} type="number" min={SLA_MIN} max={SLA_MAX} disabled={!canEdit} />)}
      </div>
      {canEdit ? <Button type="submit" loading={pending}>Save SLAs</Button> : <p className="text-xs text-muted-foreground">Only company administrators and HR managers can change these.</p>}
    </form>
  );
}

/** Settings → Notifications: what this team member is told about. */
export function NotificationPrefsForm({ muted }: { muted: string[] }) {
  const router = useRouter();
  const [on, setOn] = React.useState<string[]>(NOTIFICATION_KINDS.map((k) => k.key).filter((k) => !muted.includes(k)));
  const [pending, start] = React.useTransition();
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      start(async () => { const r = await updateNotificationPrefsAction(on); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
    }}>
      <ul className="divide-y rounded-2xl border">{NOTIFICATION_KINDS.map((k) => (
        <li key={k.key}>
          <label className="flex cursor-pointer items-start justify-between gap-4 p-4">
            <span className="min-w-0"><span className="block text-sm font-medium">{k.label}</span><span className="block text-xs text-muted-foreground">{k.hint}</span></span>
            <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" checked={on.includes(k.key)} onChange={(e) => setOn((v) => (e.target.checked ? [...v, k.key] : v.filter((x) => x !== k.key)))} />
          </label>
        </li>
      ))}</ul>
      <Button type="submit" loading={pending}>Save notifications</Button>
    </form>
  );
}

const MAX_ITEMS = 6;

function ListSection({ title, hint, add, count, onAdd, children }: { title: string; hint: string; add: string; count: number; onAdd: () => void; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-sm font-semibold">{title}</h3><p className="text-xs text-muted-foreground">{hint}</p></div>
        {count < MAX_ITEMS && <Button type="button" size="sm" variant="outline" onClick={onAdd}><Plus /> {add}</Button>}
      </div>
      {children}
    </section>
  );
}

/** Settings → Company Profile & Branding: the text students read about the company. */
export function BrandingForm({ value }: { value: BrandingInput }) {
  const { form, onSubmit, pending } = useActionForm(brandingSchema, updateBrandingAction as never, { defaultValues: value as never });
  const stories = useFieldArray({ control: form.control as never, name: "employeeStories" as never });
  const programs = useFieldArray({ control: form.control as never, name: "internshipPrograms" as never });
  const remove = (label: string, onClick: () => void) => <Button type="button" size="sm" variant="ghost" className="text-destructive" aria-label={label} onClick={onClick}><Trash2 /> Remove</Button>;
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <FTextarea form={form} name="description" label="About your company" rows={5} required />
      <div className="grid gap-4 lg:grid-cols-2">
        <FTextarea form={form} name="mission" label="Mission & overview" rows={5} />
        <FTextarea form={form} name="culture" label="Culture & benefits" rows={5} />
      </div>
      <ListSection title="Employee stories" hint="What it is like to work with you, in your team's words." add="Add story" count={stories.fields.length} onAdd={() => stories.append({ name: "", role: "", story: "" } as never)}>
        {stories.fields.map((f, i) => (
          <div key={f.id} className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-2">
            <FInput form={form} name={`employeeStories.${i}.name`} label="Name" required />
            <FInput form={form} name={`employeeStories.${i}.role`} label="Job title" />
            <FTextarea form={form} name={`employeeStories.${i}.story`} label="Story" rows={3} className="sm:col-span-2" required />
            <div className="sm:col-span-2">{remove(`Remove story ${i + 1}`, () => stories.remove(i))}</div>
          </div>
        ))}
      </ListSection>
      <ListSection title="Internship programs" hint="Programs you run for students and recent graduates." add="Add program" count={programs.fields.length} onAdd={() => programs.append({ title: "", duration: "", description: "" } as never)}>
        {programs.fields.map((f, i) => (
          <div key={f.id} className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-2">
            <FInput form={form} name={`internshipPrograms.${i}.title`} label="Program" required />
            <FInput form={form} name={`internshipPrograms.${i}.duration`} label="Duration" placeholder="6 months" />
            <FTextarea form={form} name={`internshipPrograms.${i}.description`} label="Description" rows={3} className="sm:col-span-2" />
            <div className="sm:col-span-2">{remove(`Remove program ${i + 1}`, () => programs.remove(i))}</div>
          </div>
        ))}
      </ListSection>
      <Button type="submit" loading={pending}>Save branding</Button>
    </form>
  );
}
