import type { Metadata } from "next";
import Link from "next/link";
import { FaqList, Section } from "@/components/site/marketing";
import { publicContent } from "@/lib/services/platform";
import { DEFAULT_FAQS } from "@/lib/site-content";

export const metadata: Metadata = { title: "FAQs", description: "Frequently asked questions about Grad2Prof." };

const GROUPS = [
  { key: "GENERAL", label: "General" },
  { key: "STUDENT", label: "Students" },
  { key: "COLLEGE", label: "Colleges" },
  { key: "EMPLOYER", label: "Corporates" },
] as const;

export default async function Faqs() {
  const items = await publicContent("FAQ");
  const faqs = items.length ? items.map((f) => ({ q: f.title, a: f.body, audience: f.audience ?? "GENERAL" })) : DEFAULT_FAQS;
  return (
    <Section>
      <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Frequently asked questions</h1>
      <p className="mt-4 text-lg text-muted-foreground">Can&apos;t find an answer? <Link href="/contact" className="text-primary underline">Contact us</Link> or visit the <Link href="/help" className="text-primary underline">Help center</Link>.</p>
      <div className="mt-12 space-y-12">
        {GROUPS.map((g) => {
          const list = faqs.filter((f) => f.audience === g.key);
          if (!list.length) return null;
          return (
            <section key={g.key} aria-labelledby={`faq-${g.key}`} className="grid gap-4 lg:grid-cols-[1fr_3fr] lg:gap-12">
              <h2 id={`faq-${g.key}`} className="text-2xl font-semibold">{g.label}</h2>
              <FaqList items={list} />
            </section>
          );
        })}
      </div>
    </Section>
  );
}
