"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { eventSchema } from "@/lib/validation/college";
import { upsertEventAction } from "@/server/actions/college";
import { useActionForm, FInput, FSelect, FTextarea } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const local = (v?: string | null) => (v ? new Date(new Date(v).getTime() - new Date(v).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export function EventDialog({ event }: { event?: any }) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { form, onSubmit, pending } = useActionForm(eventSchema, (v) => upsertEventAction(event?.id ?? null, v), {
    defaultValues: { title: event?.title ?? "", type: event?.type ?? "SEMINAR", description: event?.description ?? "", startsAt: local(event?.startsAt), endsAt: local(event?.endsAt), venue: event?.venue ?? "", meetingLink: event?.meetingLink ?? "", capacity: event?.capacity ?? "" } as never,
    onSuccess: (r) => { setOpen(false); if (!event && r?.id) router.push(`/college/events/${r.id}`); },
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{event ? <Button variant="outline"><Pencil /> Edit</Button> : <Button><Plus /> New event</Button>}</DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>{event ? "Edit event" : "New event"}</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FInput form={form} name="title" label="Title" required className="sm:col-span-2" />
          <FSelect form={form} name="type" label="Type" options={[{ value: "SEMINAR", label: "Seminar" }, { value: "WORKSHOP", label: "Workshop" }, { value: "WEBINAR", label: "Webinar" }]} />
          <FInput form={form} name="capacity" label="Capacity" type="number" />
          <FInput form={form} name="startsAt" label="Starts" type="datetime-local" required />
          <FInput form={form} name="endsAt" label="Ends" type="datetime-local" />
          <FInput form={form} name="venue" label="Venue" />
          <FInput form={form} name="meetingLink" label="Meeting link (webinars)" />
          <FTextarea form={form} name="description" label="Description" rows={3} className="sm:col-span-2" />
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Save</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
