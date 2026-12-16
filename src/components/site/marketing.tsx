import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Check, Plus } from "lucide-react";
import { SITE_IMAGES } from "@/lib/site-images";

/** Pill-shaped link with a round arrow at the end (the site's main call to action). */
export function ArrowLink({ href, children, tone = "navy", className = "" }: { href: string; children: React.ReactNode; tone?: "navy" | "teal" | "light"; className?: string }) {
  const body = { navy: "bg-primary text-primary-foreground hover:bg-primary/90", teal: "bg-brand-teal text-white hover:bg-brand-teal/90", light: "bg-card text-foreground hover:bg-muted" }[tone];
  const dot = { navy: "bg-brand-teal text-white", teal: "bg-white/20 text-white", light: "bg-primary text-primary-foreground" }[tone];
  return (
    <Link href={href} className={`group inline-flex h-12 items-center gap-3 rounded-full pl-6 pr-1.5 text-sm font-medium transition-colors ${body} ${className}`}>
      {children}
      <span className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform group-hover:rotate-45 ${dot}`}><ArrowUpRight className="h-4 w-4" /></span>
    </Link>
  );
}

/** Page width shared by the header, the sections and the footer. */
export const WRAP = "mx-auto w-full max-w-[1320px] px-4";

/** Full-width band of the page. Bands alternate between white and a light blue tint. */
export function Section({ tone = "white", id, labelledBy, className = "", children }: { tone?: "white" | "tint"; id?: string; labelledBy?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={`scroll-mt-20 py-16 md:py-20 ${tone === "tint" ? "bg-tint" : "bg-card"}`}>
      <div className={`${WRAP} ${className}`}>{children}</div>
    </section>
  );
}

/** Small label above a section heading. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold text-brand-teal">{children}</p>;
}

/** Label, heading and optional introduction, with an optional link on the right. */
export function SectionHeading({ id, eyebrow, title, intro, action }: { id?: string; eyebrow?: string; title: string; intro?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="max-w-3xl">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 id={id} className="mt-2 scroll-mt-28 text-balance text-3xl font-semibold leading-tight tracking-tight md:text-4xl md:leading-tight">{title}</h2>
        {intro && <p className="mt-3 max-w-2xl text-muted-foreground md:text-lg">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

/** Plain text link with an arrow, for secondary actions. */
export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="group inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-primary hover:underline">{children}<ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link>;
}

export function CheckList({ items, className = "sm:grid-cols-2" }: { items: string[]; className?: string }) {
  return (
    <ul className={`grid gap-x-8 gap-y-3.5 ${className}`}>
      {items.map((o) => <li key={o} className="flex gap-3 text-[15px]"><Check aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-brand-teal" strokeWidth={3} />{o}</li>)}
    </ul>
  );
}

/** Questions that open in place, separated by lines. */
export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y border-y">
      {items.map((f) => (
        <details key={f.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium hover:text-primary [&::-webkit-details-marker]:hidden">
            {f.q}<Plus aria-hidden="true" className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-45" />
          </summary>
          <p className="pb-5 pr-9 text-[15px] leading-relaxed text-muted-foreground">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

type Quoted = { id: string; body: string; title: string; author: string | null; authorRole: string | null };
export function Testimonials({ items }: { items: Quoted[] }) {
  return (
    <div className="grid gap-10 md:grid-cols-3">
      {items.map((t) => (
        <figure key={t.id} className="border-l-2 border-brand-teal pl-5">
          <blockquote className="text-[17px] leading-relaxed">{t.body}</blockquote>
          <figcaption className="mt-4 text-sm"><div className="font-semibold">{t.author ?? t.title}</div>{t.authorRole && <div className="text-muted-foreground">{t.authorRole}</div>}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Closing call to action: light panel with a photo. */
export function CtaBand({ title, body, href, label }: { title: string; body?: string; href: string; label: string }) {
  const photo = SITE_IMAGES.friends;
  return (
    <Section>
      <div className="grid overflow-hidden rounded-2xl bg-brand-teal/10 lg:grid-cols-2">
        <div className="flex flex-col items-start justify-center gap-5 p-8 md:p-14">
          <h2 className="max-w-lg text-balance text-3xl font-semibold leading-tight tracking-tight md:text-4xl md:leading-tight">{title}</h2>
          {body && <p className="max-w-lg leading-relaxed text-foreground/75">{body}</p>}
          <ArrowLink href={href} className="mt-2">{label}</ArrowLink>
        </div>
        <div className="relative min-h-[15rem] md:min-h-[20rem]">
          <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
      </div>
    </Section>
  );
}

/** Long-form text pages (privacy, terms). */
export function ProsePage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <Section>
      <div className="max-w-3xl">
        <Eyebrow>Grad2Prof</Eyebrow>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
        {updated && <p className="mt-3 text-sm text-muted-foreground">Last updated {updated}</p>}
        <div className="mt-10 space-y-4 leading-relaxed [&_a]:text-brand-teal [&_a]:underline [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">{children}</div>
      </div>
    </Section>
  );
}
