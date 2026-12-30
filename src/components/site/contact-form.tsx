"use client";
import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import { contactFormSchema } from "@/lib/validation/site";
import { contactAction } from "@/server/actions/site";
import { useActionForm } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";

const ROLES = [{ value: "STUDENT", label: "Student" }, { value: "COLLEGE", label: "College" }, { value: "EMPLOYER", label: "Employer" }, { value: "OTHER", label: "Other" }];
const BOX = "h-12 rounded-lg border-[#9aa7ba] text-base placeholder:text-[#56677a] aria-[invalid=true]:border-destructive";

/** A label tied to its field, with the hint or what's wrong under it. */
function Row({ id, label, error, hint, className, children }: { id: string; label: string; error?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold text-[#0f1a3a]">{label}</label>
      {children}
      {(error || hint) && <p id={`${id}-note`} className={error ? "mt-1.5 text-sm font-semibold text-destructive" : "mt-1.5 text-sm"}>{error ?? hint}</p>}
    </div>
  );
}

/** `topic`: a role to start with, or SUPPORT (the refund policy's link), which starts the subject instead. */
export function ContactForm({ topic }: { topic?: string }) {
  const [sent, setSent] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(contactFormSchema, contactAction, {
    defaultValues: { name: "", email: "", topic: (ROLES.some((r) => r.value === topic) ? topic : "") as never, subject: topic === "SUPPORT" ? "Account support" : "", message: "", consent: false, website: "" },
    onSuccess: () => setSent(true), refresh: false,
  });
  if (sent) {
    return (
      <div className="mt-6 flex flex-col items-center rounded-2xl bg-[#eef8f6] px-6 py-14 text-center" role="status">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-teal text-white"><CheckCircle2 className="h-7 w-7" /></span>
        <h3 className="mt-5 text-2xl text-[#0f1a3a]">Thanks, your message has been sent.</h3>
        <p className="mt-2 max-w-sm">We&apos;ll reply to the email address you gave us.</p>
      </div>
    );
  }
  const errors = form.formState.errors;
  /** What a field needs besides its own attributes. */
  const field = (name: "name" | "email" | "topic" | "subject" | "message") => ({ id: `contact-${name}`, "aria-invalid": !!errors[name], "aria-describedby": errors[name] ? `contact-${name}-note` : undefined, ...form.register(name) });
  return (
    <form onSubmit={onSubmit} className="mt-6 grid gap-5 sm:grid-cols-2" noValidate>
      <Row id="contact-name" label="Full Name" error={errors.name?.message}><Input {...field("name")} autoComplete="name" placeholder="Enter your full name" className={BOX} /></Row>
      <Row id="contact-email" label="Work Email" error={errors.email?.message}><Input {...field("email")} type="email" autoComplete="email" placeholder="Enter your work email" className={BOX} /></Row>
      <Row id="contact-topic" label="I am a" error={errors.topic?.message} hint="Student, College, Employer, or Other" className="sm:col-span-2">
        <NativeSelect {...field("topic")} defaultValue={form.getValues("topic") ?? ""} className={`${BOX} [&_span]:!font-normal ${form.watch("topic") ? "" : "text-[#56677a]"} ${errors.topic ? "border-destructive" : ""}`}>
          <option value="">Select your role</option>
          {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </NativeSelect>
      </Row>
      <Row id="contact-subject" label="Subject" error={errors.subject?.message} className="sm:col-span-2"><Input {...field("subject")} placeholder="Enter a subject" className={BOX} /></Row>
      <Row id="contact-message" label="Message" error={errors.message?.message} className="sm:col-span-2"><Textarea {...field("message")} rows={5} placeholder="Type your message here..." className={`${BOX} h-auto py-3`} /></Row>
      {/* Honeypot: hidden from people, filled in by bots */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" {...form.register("website")} />
      <div className="sm:col-span-2">
        <div className="flex items-start gap-3">
          <input id="contact-consent" type="checkbox" aria-invalid={!!errors.consent} aria-describedby={errors.consent ? "contact-consent-note" : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--brand-teal))]" {...form.register("consent")} />
          <label htmlFor="contact-consent" className="text-[15px] leading-snug">I agree to the <a href="/privacy" target="_blank" className="font-semibold text-brand-teal underline underline-offset-2">Privacy Policy</a> and consent to being contacted about my inquiry.</label>
        </div>
        {errors.consent && <p id="contact-consent-note" className="mt-1.5 text-sm font-semibold text-destructive">{errors.consent.message}</p>}
      </div>
      <Button type="submit" size="lg" loading={pending} className="h-12 w-full rounded-xl bg-[#0c2350] text-lg hover:bg-[#13306e] sm:w-[260px]">Send Message</Button>
    </form>
  );
}
