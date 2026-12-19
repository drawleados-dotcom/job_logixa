"use client";
import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import { contactSchema } from "@/lib/validation/site";
import { contactAction } from "@/server/actions/site";
import { useActionForm, FInput, FSelect, FTextarea } from "@/components/app/form";
import { Button } from "@/components/ui/button";

const TOPICS = [
  { value: "STUDENT", label: "I'm a student" }, { value: "COLLEGE", label: "College / placements" }, { value: "EMPLOYER", label: "Hiring on Talentsphere" },
  { value: "PARTNERSHIP", label: "Partnership" }, { value: "SUPPORT", label: "Account support" }, { value: "OTHER", label: "Something else" },
];

export function ContactForm({ topic }: { topic?: string }) {
  const [sent, setSent] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(contactSchema, contactAction, {
    defaultValues: { name: "", email: "", phone: "", organization: "", topic: (TOPICS.some((t) => t.value === topic) ? topic : "OTHER") as never, message: "", website: "" },
    onSuccess: () => setSent(true), refresh: false,
  });
  if (sent) {
    return (
      <div className="flex flex-col items-center rounded-3xl bg-muted/60 px-6 py-14 text-center" role="status">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal text-white"><CheckCircle2 className="h-7 w-7" /></span>
        <div className="mt-5 font-display text-2xl font-medium">Thanks — your message has been sent.</div>
        <p className="mt-2 max-w-sm text-muted-foreground">We&apos;ll reply to the email address you gave us.</p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="name" label="Your name" autoComplete="name" required />
      <FInput form={form} name="email" label="Email" type="email" autoComplete="email" required />
      <FInput form={form} name="phone" label="Phone (optional)" type="tel" autoComplete="tel" />
      <FInput form={form} name="organization" label="College / company (optional)" autoComplete="organization" />
      <FSelect form={form} name="topic" label="Topic" options={TOPICS} className="sm:col-span-2" />
      <FTextarea form={form} name="message" label="Message" rows={8} className="sm:col-span-2" required />
      {/* Honeypot: hidden from people, filled in by bots */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" {...form.register("website")} />
      <div className="mt-2 flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xs text-xs text-muted-foreground">We use your details only to answer your message. See our <a href="/privacy" target="_blank" className="underline">Privacy Policy</a>.</p>
        <Button type="submit" size="lg" loading={pending} className="sm:min-w-44">Send message</Button>
      </div>
    </form>
  );
}
