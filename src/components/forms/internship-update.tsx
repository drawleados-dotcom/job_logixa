"use client";
import { internshipUpdateSchema } from "@/lib/validation/college";
import { internshipUpdateAction } from "@/server/actions/company";
import { useActionForm, FInput, FSelect, FTextarea } from "@/components/app/form";
import { Button } from "@/components/ui/button";

const LABEL = { PROGRESS: "Progress update", MENTOR_FEEDBACK: "Mentor feedback", NOTE: "Note" } as const;

export function ProgressUpdate({ id, kinds }: { id: string; kinds: (keyof typeof LABEL)[] }) {
  const { form, onSubmit, pending } = useActionForm(internshipUpdateSchema, (v) => internshipUpdateAction(id, v), { defaultValues: { kind: kinds[0], body: "" } as never, reset: true });
  const kind = form.watch("kind");
  return (
    <form onSubmit={onSubmit} className="grid gap-2 rounded-lg border bg-muted/30 p-3 sm:grid-cols-4" noValidate>
      <FSelect form={form} name="kind" label="Type" options={kinds.map((k) => ({ value: k, label: LABEL[k] }))} />
      <FInput form={form} name="progress" label="Progress %" type="number" min={0} max={100} />
      {kind === "MENTOR_FEEDBACK" ? <FInput form={form} name="rating" label="Rating (1–5)" type="number" min={1} max={5} /> : <div />}
      <div />
      <FTextarea form={form} name="body" label="Update" rows={2} className="sm:col-span-3" required />
      <div className="flex items-end"><Button type="submit" size="sm" loading={pending} className="w-full">Post</Button></div>
    </form>
  );
}
