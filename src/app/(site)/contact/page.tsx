import type { Metadata } from "next";
import { Eyebrow, Section, TextLink } from "@/components/site/marketing";
import { ContactForm } from "./form";

export const metadata: Metadata = { title: "Contact us", description: "Get in touch with the Grad2Prof team." };

/** Where each kind of visitor can often find an answer without writing to us. */
const ROUTES = [
  { title: "Students", body: "Most answers are in the FAQs and Help center.", href: "/faqs", label: "Read the FAQs" },
  { title: "Colleges", body: "We help you import students and set up your first placement drive.", href: "/for-colleges", label: "For colleges" },
  { title: "Corporates", body: "Verification usually takes a few working days.", href: "/for-employers", label: "For corporates" },
  { title: "Already have an account?", body: "Sign in and raise a ticket under Help & Support for account-specific help.", href: "/login", label: "Sign in" },
];

export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  return (
    <Section first tone="tint" className="grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
      <div>
        <Eyebrow>Contact us</Eyebrow>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">Let&apos;s talk.</h1>
        <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
          Questions about onboarding your college, hiring on Grad2Prof, partnerships or your account? Send us a message and the team will get back to you.
        </p>
        <ul className="mt-8 divide-y border-y">
          {ROUTES.map((r) => (
            <li key={r.title} className="py-5">
              <h2 className="font-semibold">{r.title}</h2>
              <p className="mb-1 mt-0.5 text-[15px] text-muted-foreground">{r.body}</p>
              <TextLink href={r.href}>{r.label}</TextLink>
            </li>
          ))}
        </ul>
      </div>
      <div className="h-fit rounded-2xl border bg-card p-6 sm:p-10">
        <Eyebrow>Send a message</Eyebrow>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">How can we help?</h2>
        <p className="mt-2 text-muted-foreground">Fill in the form and we&apos;ll reply to the email address you give us.</p>
        <div className="mt-8"><ContactForm topic={topic} /></div>
      </div>
    </Section>
  );
}
