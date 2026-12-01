"use client";
import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import { contactSchema } from "@/lib/validation/site";
import { contactAction } from "@/server/actions/site";
import { useActionForm, FInput, FSelect, FTextarea } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { withBase } from "@/lib/base-path";

const TOPICS = [
  { value: "STUDENT", label: "I'm a student" }, { value: "COLLEGE", label: "College / placements" }, { value: "EMPLOYER", label: "Hiring on Logixa" },
  { value: "PARTNERSHIP", label: "Partnership" }, { value: "SUPPORT", label: "Account support" }, { value: "OTHER", label: "Something else" },
];

export function ContactForm({ topic }: { topic?: string }) {
  const [sent, setSent] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(contactSchema, contactAction, {
    defaultValues: { name: "", email: "", phone: "", organization: "", topic: (TOPICS.some((t) => t.value === topic) ? topic : "OTHER") as never, message: "", website: "" },
    onSuccess: () => setSent(true), refresh: false,
  });
  if (sent) return <div className="flex items-start gap-3 text-sm"><CheckCircle2 className="h-5 w-5 shrink-0 text-success" /><div><div className="font-semibold">Thanks — your message has been sent.</div><p className="text-muted-foreground">We&apos;ll reply to the email address you gave us.</p></div></div>;
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="name" label="Your name" autoComplete="name" required />
      <FInput form={form} name="email" label="Email" type="email" autoComplete="email" required />
      <FInput form={form} name="phone" label="Phone (optional)" type="tel" autoComplete="tel" />
      <FInput form={form} name="organization" label="College / company (optional)" autoComplete="organization" />
      <FSelect form={form} name="topic" label="Topic" options={TOPICS} className="sm:col-span-2" />
      <FTextarea form={form} name="message" label="Message" rows={5} className="sm:col-span-2" required />
      {/* Honeypot: hidden from people, filled in by bots */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" {...form.register("website")} />
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>Send message</Button></div>
      <p className="text-xs text-muted-foreground sm:col-span-2">We use your details only to answer your message. See our <a href={withBase("/privacy")} className="underline">Privacy Policy</a>.</p>
    </form>
  );
}
