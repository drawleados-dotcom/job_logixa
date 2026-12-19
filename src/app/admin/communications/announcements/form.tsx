"use client";
import { announcementSchema } from "@/lib/validation/placement";
import { platformAnnouncementAction } from "@/server/actions/admin";
import { useActionForm, FInput, FTextarea, FSelect } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { AUDIENCES } from "./audiences";

export function PlatformAnnouncementForm() {
  const { form, onSubmit, pending } = useActionForm(announcementSchema, platformAnnouncementAction, { defaultValues: { title: "", body: "", audience: "ALL" }, reset: true });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <FSelect form={form} name="audience" label="Send to" options={AUDIENCES} />
      <FInput form={form} name="title" label="Title" required />
      <FTextarea form={form} name="body" label="Message" rows={5} required />
      <Button type="submit" loading={pending} className="w-full">Publish announcement</Button>
    </form>
  );
}
