import type { Metadata } from "next";
import Link from "next/link";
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
    <div className="container max-w-3xl py-12">
      <h1 className="text-3xl font-bold">Frequently asked questions</h1>
      <p className="mt-2 text-muted-foreground">Can&apos;t find an answer? <Link href="/contact" className="text-primary underline">Contact us</Link> or visit the <Link href="/help" className="text-primary underline">Help center</Link>.</p>
      <div className="mt-8 space-y-8">
        {GROUPS.map((g) => {
          const list = faqs.filter((f) => f.audience === g.key);
          if (!list.length) return null;
          return (
            <section key={g.key} aria-labelledby={`faq-${g.key}`}>
              <h2 id={`faq-${g.key}`} className="mb-3 text-lg font-semibold">{g.label}</h2>
              <div className="divide-y rounded-3xl border border-black/[0.05] bg-card">
                {list.map((f) => <details key={f.q} className="p-4"><summary className="cursor-pointer font-medium">{f.q}</summary><p className="mt-2 text-sm text-muted-foreground">{f.a}</p></details>)}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
