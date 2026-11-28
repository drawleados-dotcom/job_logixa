"use client";
import * as React from "react";
import { Plus } from "lucide-react";
import { contentSchema } from "@/lib/validation/site";
import { announcementSchema } from "@/lib/validation/placement";
import { saveContentAction, platformAnnouncementAction } from "@/server/actions/admin";
import { useActionForm, FInput, FTextarea, FSelect, FCheckbox } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Item = { id: string; kind: string; title: string; body: string; author: string | null; authorRole: string | null; audience: string | null; sortOrder: number; published: boolean };
const LABEL: Record<string, { title: string; body: string }> = {
  FAQ: { title: "Question", body: "Answer" },
  TESTIMONIAL: { title: "Headline", body: "Quote" },
  BANNER: { title: "Banner text", body: "Link (e.g. /register?type=COLLEGE) or a short description" },
};

export function ContentDialog({ kind, item }: { kind: "FAQ" | "TESTIMONIAL" | "BANNER" | string; item?: Item }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(contentSchema, (v) => saveContentAction(item?.id ?? null, v), {
    defaultValues: { kind: kind as never, title: item?.title ?? "", body: item?.body ?? "", author: item?.author ?? "", authorRole: item?.authorRole ?? "", audience: (item?.audience ?? (kind === "FAQ" ? "GENERAL" : "")) as never, sortOrder: item?.sortOrder ?? 0, published: item?.published ?? true },
    onSuccess: () => setOpen(false),
  });
  const l = LABEL[kind] ?? LABEL.FAQ!;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{item ? <Button size="sm" variant="outline">Edit</Button> : <Button size="sm"><Plus /> Add</Button>}</DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>{item ? "Edit" : "Add"} {kind.toLowerCase()}</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FInput form={form} name="title" label={l.title} className="sm:col-span-2" required />
          <FTextarea form={form} name="body" label={l.body} rows={kind === "BANNER" ? 2 : 5} className="sm:col-span-2" required />
          {kind === "TESTIMONIAL" && <><FInput form={form} name="author" label="Name" /><FInput form={form} name="authorRole" label="Role / organization" /></>}
          {kind !== "BANNER" && <FSelect form={form} name="audience" label="Audience" placeholder="General" options={[{ value: "GENERAL", label: "Everyone" }, { value: "STUDENT", label: "Students" }, { value: "COLLEGE", label: "Colleges" }, { value: "EMPLOYER", label: "Employers" }]} />}
          <FInput form={form} name="sortOrder" label="Order" type="number" min={0} />
          <FCheckbox form={form} name="published" label="Published" className="sm:col-span-2" />
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Save</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PlatformAnnouncementForm() {
  const { form, onSubmit, pending } = useActionForm(announcementSchema, platformAnnouncementAction, { defaultValues: { title: "", body: "", notify: false }, reset: true });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <FInput form={form} name="title" label="Title" required />
      <FTextarea form={form} name="body" label="Message" rows={4} required />
      <Button type="submit" loading={pending} className="w-full">Publish to all students</Button>
    </form>
  );
}
