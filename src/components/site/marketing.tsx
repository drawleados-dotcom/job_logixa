import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CheckCircle2, Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicContent } from "@/lib/services/platform";
import { DEFAULT_FAQS } from "@/lib/site-content";

/** Page hero used by the About and audience pages. */
export function PageHero({ eyebrow, title, intro, actions }: { eyebrow: string; title: string; intro: string; actions?: React.ReactNode }) {
  return (
    <section className="border-b bg-gradient-to-br from-brand-navy via-brand-blue to-brand-teal text-white">
      <div className="container py-14 md:py-20">
        <p className="text-sm font-medium uppercase tracking-wider text-white/75">{eyebrow}</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-white/85">{intro}</p>
        {actions && <div className="mt-8 flex flex-wrap gap-3">{actions}</div>}
      </div>
    </section>
  );
}

type Feature = { icon: LucideIcon; title: string; body: string };

/** For Students / For Colleges / For Employers. */
export async function AudiencePage({ audience, eyebrow, title, intro, cta, features, checklist }: {
  audience: "STUDENT" | "COLLEGE" | "EMPLOYER"; eyebrow: string; title: string; intro: string; cta: { href: string; label: string }; features: Feature[]; checklist: string[];
}) {
  const [faqItems, testimonials] = await Promise.all([publicContent("FAQ", audience), publicContent("TESTIMONIAL", audience)]);
  const faqs = faqItems.length ? faqItems.map((f) => ({ q: f.title, a: f.body })) : DEFAULT_FAQS.filter((f) => f.audience === audience || f.audience === "GENERAL");
  return (
    <>
      <PageHero eyebrow={eyebrow} title={title} intro={intro} actions={<><Button asChild size="lg" variant="secondary"><Link href={cta.href}>{cta.label}</Link></Button><Button asChild size="lg" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/contact">Talk to us</Link></Button></>} />
      <section className="container py-14">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => <div key={f.title} className="rounded-xl border bg-card p-6"><f.icon className="h-6 w-6 text-brand-teal" /><h2 className="mt-3 font-semibold">{f.title}</h2><p className="mt-1 text-sm text-muted-foreground">{f.body}</p></div>)}
        </div>
      </section>
      <section className="border-y bg-muted/40 py-14">
        <div className="container grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-semibold">What you get</h2>
            <ul className="mt-4 space-y-2">{checklist.map((c) => <li key={c} className="flex gap-2 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />{c}</li>)}</ul>
          </div>
          <div>
            <h2 className="text-2xl font-semibold">Common questions</h2>
            <div className="mt-4 divide-y rounded-xl border bg-card">
              {faqs.slice(0, 6).map((f) => <details key={f.q} className="group p-4"><summary className="cursor-pointer list-none font-medium marker:hidden">{f.q}</summary><p className="mt-2 text-sm text-muted-foreground">{f.a}</p></details>)}
            </div>
            <Link href="/faqs" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">All FAQs →</Link>
          </div>
        </div>
      </section>
      {testimonials.length > 0 && (
        <section className="container py-14">
          <div className="grid gap-4 md:grid-cols-3">
            {testimonials.slice(0, 3).map((t) => <figure key={t.id} className="rounded-xl border bg-card p-6"><Quote className="h-5 w-5 text-brand-teal" /><blockquote className="mt-2 text-sm">{t.body}</blockquote><figcaption className="mt-3 text-sm font-semibold">{t.author ?? t.title}{t.authorRole && <span className="block font-normal text-muted-foreground">{t.authorRole}</span>}</figcaption></figure>)}
          </div>
        </section>
      )}
      <section className="container pb-4 pt-10">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-r from-brand-navy to-brand-blue p-8 text-white md:flex-row md:items-center">
          <h2 className="text-xl font-semibold">{cta.label} on Logixa — it takes a few minutes.</h2>
          <Button asChild size="lg" variant="secondary"><Link href={cta.href}>{cta.label}</Link></Button>
        </div>
      </section>
    </>
  );
}

/** Long-form text pages (privacy, terms, help). */
export function ProsePage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="container max-w-3xl py-12">
      <h1 className="text-3xl font-bold">{title}</h1>
      {updated && <p className="mt-1 text-sm text-muted-foreground">Last updated {updated}</p>}
      <div className="mt-8 space-y-4 text-sm leading-relaxed [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_a]:text-primary [&_a]:underline">{children}</div>
    </div>
  );
}
