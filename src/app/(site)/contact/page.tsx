import type { Metadata } from "next";
import { ContactForm } from "@/components/site/contact-form";
import { Eyebrow, Section, TextLink } from "@/components/site/marketing";

export const metadata: Metadata = { title: "Contact us" };

/** Contact Us, in the header and footer: a message to the team (handled in admin under Contact messages). */
export default async function Contact({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { topic } = await searchParams;
  return (
    <Section tone="tint" labelledBy="contact-title" className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
      <div>
        <Eyebrow>Contact us</Eyebrow>
        <h1 id="contact-title" className="mt-2 text-balance text-4xl font-semibold leading-tight tracking-tight md:text-5xl">Let&apos;s talk.</h1>
        <p className="mt-4 max-w-md leading-relaxed text-muted-foreground md:text-lg">Questions about onboarding your college, hiring on Talentsphere, partnerships or your account? Send us a message and the team will get back to you.</p>
        <h2 className="mt-8 font-semibold">Already have an account?</h2>
        <p className="mb-1 mt-1 max-w-md text-[15px] text-muted-foreground">Sign in and raise a ticket under Help &amp; Support for account-specific help.</p>
        <TextLink href="/login">Sign in</TextLink>
      </div>
      <div className="h-fit rounded-2xl border bg-card p-6 sm:p-10">
        <h2 className="text-2xl font-semibold tracking-tight">How can we help?</h2>
        <p className="mb-8 mt-2 text-muted-foreground">Fill in the form and we&apos;ll reply to the email address you give us.</p>
        <ContactForm topic={typeof topic === "string" ? topic : undefined} />
      </div>
    </Section>
  );
}
