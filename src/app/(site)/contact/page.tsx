import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Building2, GraduationCap, LifeBuoy, School } from "lucide-react";
import { Eyebrow } from "@/components/site/marketing";
import { ContactForm } from "./form";

export const metadata: Metadata = { title: "Contact us", description: "Get in touch with the Grad2Prof team." };

/** Where each kind of visitor can often find an answer without writing to us. */
const ROUTES = [
  { icon: GraduationCap, title: "Students", body: "Most answers are in the FAQs and Help center.", href: "/faqs", label: "Read the FAQs" },
  { icon: School, title: "Colleges", body: "We help you import students and set up your first placement drive.", href: "/for-colleges", label: "For colleges" },
  { icon: Building2, title: "Corporates", body: "Verification usually takes a few working days.", href: "/for-employers", label: "For corporates" },
  { icon: LifeBuoy, title: "Already have an account?", body: "Sign in and raise a ticket under Help & Support for account-specific help.", href: "/login", label: "Sign in" },
];

export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  return (
    <section className="mx-auto max-w-[1320px] px-3 pt-6 sm:px-4">
      <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_1.2fr]">
        <div className="relative flex flex-col overflow-hidden rounded-[2.5rem] bg-primary px-7 py-12 text-primary-foreground md:px-12 md:py-14">
          <div aria-hidden className="pointer-events-none absolute -bottom-32 -right-24 h-80 w-80 rounded-full bg-brand-teal/25 blur-3xl" />
          <div className="relative animate-rise"><Eyebrow light>Contact us</Eyebrow></div>
          <h1 className="relative mt-5 animate-rise text-balance font-display text-4xl font-medium leading-[1.05] tracking-tight [animation-delay:80ms] md:text-6xl">Let&apos;s talk.</h1>
          <p className="relative mt-5 max-w-md animate-rise text-lg text-primary-foreground/75 [animation-delay:160ms]">
            Questions about onboarding your college, hiring on Grad2Prof, partnerships or your account? Send us a message and the team will get back to you.
          </p>
          <ul className="relative mt-10 space-y-2.5">
            {ROUTES.map((r) => (
              <li key={r.title}>
                <Link href={r.href} className="group flex items-start gap-4 rounded-3xl bg-white/[0.06] p-4 ring-1 ring-white/10 transition-colors hover:bg-white/[0.12]">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal text-white"><r.icon className="h-[18px] w-[18px]" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.title}</span>
                    <span className="mt-0.5 block text-sm text-primary-foreground/70">{r.body}</span>
                    <span className="mt-1.5 block text-sm font-medium text-teal-300">{r.label}</span>
                  </span>
                  <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-primary-foreground/50 transition-transform group-hover:rotate-45 group-hover:text-primary-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel rounded-[2.5rem] px-7 py-12 md:px-12 md:py-14">
          <Eyebrow>Send a message</Eyebrow>
          <h2 className="mt-4 font-display text-3xl font-medium tracking-tight md:text-4xl">How can we help?</h2>
          <p className="mt-2 text-muted-foreground">Fill in the form and we&apos;ll reply to the email address you give us.</p>
          <div className="mt-8"><ContactForm topic={topic} /></div>
        </div>
      </div>
    </section>
  );
}
