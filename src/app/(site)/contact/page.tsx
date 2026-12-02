import type { Metadata } from "next";
import Link from "next/link";
import { Building2, GraduationCap, LifeBuoy, School } from "lucide-react";
import { ContactForm } from "./form";

export const metadata: Metadata = { title: "Contact us", description: "Get in touch with the Logixa team." };

export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  return (
    <div className="container grid gap-10 py-12 lg:grid-cols-[1fr_380px]">
      <div>
        <h1 className="text-3xl font-bold">Contact us</h1>
        <p className="mt-2 max-w-xl text-muted-foreground">Questions about onboarding your college, hiring on Logixa, partnerships or your account? Send us a message and the team will get back to you.</p>
        <div className="mt-8 max-w-xl rounded-3xl border border-black/[0.05] bg-card p-6"><ContactForm topic={topic} /></div>
      </div>
      <aside className="space-y-4">
        {[
          { icon: GraduationCap, t: "Students", d: "Most answers are in the FAQs and Help center.", h: "/faqs", l: "Read the FAQs" },
          { icon: School, t: "Colleges", d: "We help you import students and set up your first placement drive.", h: "/for-colleges", l: "For colleges" },
          { icon: Building2, t: "Employers", d: "Verification usually takes a few working days.", h: "/for-employers", l: "For employers" },
          { icon: LifeBuoy, t: "Already have an account?", d: "Sign in and raise a ticket under Help & Support for account-specific help.", h: "/login", l: "Sign in" },
        ].map((c) => <div key={c.t} className="flex gap-3 rounded-3xl border border-black/[0.05] bg-card p-4 text-sm"><c.icon className="h-5 w-5 shrink-0 text-primary" /><div><div className="font-semibold">{c.t}</div><p className="text-muted-foreground">{c.d}</p><Link href={c.h} className="font-medium text-primary hover:underline">{c.l} →</Link></div></div>)}
      </aside>
    </div>
  );
}
