"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ticketSchema } from "@/lib/validation/org";
import { createTicketAction, replyTicketAction } from "@/server/actions/org";
import { useActionForm, FInput, FSelect, FTextarea } from "./form";
import { TICKET_CATEGORIES, TICKET_CATEGORY_LABEL } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

export function NewTicketForm({ onCreated }: { onCreated?: () => void }) {
  const { form, onSubmit, pending } = useActionForm(ticketSchema, createTicketAction, { defaultValues: { priority: "MEDIUM", category: "GENERAL" } as never, reset: true, onSuccess: onCreated });
  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate>
      <FInput form={form} name="subject" label="Subject" required />
      <FSelect form={form} name="category" label="Topic" options={TICKET_CATEGORIES.map((v) => ({ value: v, label: TICKET_CATEGORY_LABEL[v] }))} />
      <FSelect form={form} name="priority" label="Priority" options={["LOW", "MEDIUM", "HIGH", "URGENT"].map((v) => ({ value: v, label: v.toLowerCase() }))} />
      <FTextarea form={form} name="body" label="Describe the issue" rows={5} required />
      <Button type="submit" loading={pending} className="w-full">Submit ticket</Button>
    </form>
  );
}

export function TicketReply({ ticketId }: { ticketId: string }) {
  const [body, setBody] = React.useState("");
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <div className="flex gap-2">
      <Textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a reply…" />
      <Button loading={pending} disabled={!body.trim()} onClick={() => start(async () => { const r = await replyTicketAction(ticketId, body); if (r.ok) { setBody(""); toast.success(r.message); router.refresh(); } else toast.error(r.error); })}>Send</Button>
    </div>
  );
}
