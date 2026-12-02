"use client";
import { announcementSchema } from "@/lib/validation/placement";
import { createAnnouncementAction } from "@/server/actions/college";
import { useActionForm, FInput, FTextarea, FCheckbox, Field } from "@/components/app/form";
import { Button } from "@/components/ui/button";

export function AnnouncementForm({ departments }: { departments: { id: string; label: string }[] }) {
  const { form, onSubmit, pending } = useActionForm(announcementSchema, createAnnouncementAction, { defaultValues: { title: "", body: "", departmentIds: [], graduationYears: "" as never, notify: true }, reset: true });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <FInput form={form} name="title" label="Title" required />
      <FTextarea form={form} name="body" label="Message" rows={5} required />
      {departments.length > 0 && (
        <Field label="Departments" hint="Leave all unticked to send to every department">
          <div className="grid max-h-40 gap-1 overflow-y-auto rounded-xl border p-2">{departments.map((d) => <label key={d.id} className="flex items-center gap-2 text-sm"><input type="checkbox" value={d.id} {...form.register("departmentIds")} />{d.label}</label>)}</div>
        </Field>
      )}
      <FInput form={form} name="graduationYears" label="Batches (optional)" placeholder="2026, 2027" />
      <FCheckbox form={form} name="notify" label="Also send an in-app notification" />
      <Button type="submit" loading={pending} className="w-full">Post announcement</Button>
    </form>
  );
}
