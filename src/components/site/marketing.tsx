import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Check, ChevronRight, Plus, Quote } from "lucide-react";
import type { LandingImage } from "@/lib/landing/schema";
import { initials } from "@/lib/utils";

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

type Story = { id: string; body: string; title: string; author: string | null; authorRole: string | null };

function StoryCard({ story: t }: { story: Story }) {
  const name = t.author ?? t.title;
  return (
    <figure className="relative flex h-full w-[19rem] flex-col rounded-2xl bg-card px-6 pb-7 pt-5 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)] sm:w-[25rem]">
      <figcaption className="flex min-h-14 items-center gap-4">
        <span aria-hidden="true" className="-mt-12 flex h-20 w-[4.5rem] shrink-0 items-center justify-center rounded-2xl bg-primary font-display text-2xl font-semibold text-primary-foreground">{initials(name)}</span>
        <span className="min-w-0">
          <span className="block font-display text-lg font-semibold leading-snug">{name}</span>
          {t.authorRole && <span className="block text-sm text-muted-foreground">{t.authorRole}</span>}
        </span>
      </figcaption>
      <blockquote className="mt-5 text-[17px] leading-relaxed">“{t.body}”</blockquote>
    </figure>
  );
}

/**
 * Full-width band: the heading on a teal panel and the stories moving past beside it. They stop under
 * the pointer, while pressed or focused, and for visitors who asked for less motion (who scroll instead).
 */
export function Stories({ id, eyebrow, title, items }: { id: string; eyebrow: string; title: string; items: Story[] }) {
  // One half of the track has to be wider than the window, so a few stories are repeated to fill it.
  const half = Array.from({ length: Math.ceil(6 / items.length) }, () => items).flat();
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 overflow-hidden bg-brand-teal/10 lg:grid lg:grid-cols-[minmax(22rem,32%)_1fr]">
      <div className="relative z-10 flex flex-col justify-center gap-6 bg-brand-teal px-4 py-10 text-white lg:py-24 lg:pl-[max(1rem,calc((100vw-1320px)/2+1rem))] lg:pr-10">
        <span aria-hidden="true" className="flex h-16 w-16 items-center justify-center rounded-full bg-white/25 lg:h-24 lg:w-24"><Quote className="h-7 w-7 rotate-180 fill-current lg:h-10 lg:w-10" /></span>
        <div>
          <p className="font-semibold">{eyebrow}</p>
          <h2 id={`${id}-title`} className="mt-2 text-balance text-3xl font-semibold leading-tight tracking-tight md:text-4xl md:leading-tight">{title}</h2>
        </div>
      </div>
      <div tabIndex={0} role="group" aria-label={title} className="group flex min-w-0 items-center overflow-hidden py-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary motion-reduce:overflow-x-auto lg:py-20">
        <div style={{ animationDuration: `${half.length * 10}s` }} className="flex w-max animate-marquee items-stretch group-hover:[animation-play-state:paused] group-focus:[animation-play-state:paused] group-active:[animation-play-state:paused]">
          {[...half, ...half].map((t, n) => (
            // Only the first copy of each story is read out.
            <div key={n} aria-hidden={n >= items.length || undefined} className={`shrink-0 pl-6 pt-8 lg:pl-8 ${n >= items.length ? "motion-reduce:hidden" : ""}`}><StoryCard story={t} /></div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Closing call to action: light panel with a photo. */
export function CtaBand({ kicker, title, body, href, label, image: photo }: { kicker?: string; title: string; body?: string; href: string; label?: string; image: LandingImage }) {
  return (
    <section aria-labelledby="cta-title" className="bg-card py-16 md:py-20">
      <div className={WRAP}>
        <div className="relative isolate grid overflow-hidden rounded-[32px] bg-gradient-to-br from-[#edfbf7] via-[#f3fbfa] to-[#eef5ff] ring-1 ring-brand-teal/10 lg:grid-cols-2 lg:items-end">
          {/* People standing on the bottom edge, in front of a soft teal circle */}
          <div className="relative order-2 flex justify-center px-6 pt-6 lg:order-1 lg:pt-14">
            <span aria-hidden="true" className="absolute left-1/2 top-[18%] -z-10 aspect-square w-[min(78%,420px)] -translate-x-1/2 rounded-full bg-gradient-to-b from-brand-teal/[0.16] to-brand-teal/0" />
            <span aria-hidden="true" className="absolute left-1/2 top-[8%] -z-10 aspect-square w-[min(96%,520px)] -translate-x-1/2 rounded-full border border-brand-teal/10" />
            <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(min-width: 1024px) 480px, 90vw" className="h-auto w-full max-w-[480px]" />
          </div>
          <div className="order-1 flex flex-col items-start px-7 pt-10 sm:px-12 lg:order-2 lg:py-16 lg:pl-4 lg:pr-14">
            {kicker && <p className="rounded-lg bg-brand-teal/10 px-3 py-1.5 text-xs font-bold uppercase text-brand-teal sm:px-3.5 sm:text-sm sm:tracking-wide">{kicker}</p>}
            <h2 id="cta-title" className="mt-6 text-balance text-4xl font-bold leading-[1.1] tracking-tight text-primary md:text-5xl md:leading-[1.08]">{title}</h2>
            {body && <p className="mt-5 max-w-xl leading-relaxed text-foreground/80 md:text-lg">{body}</p>}
            {label && <Link href={href} className="group mt-8 inline-flex h-14 w-full max-w-sm items-center justify-center gap-2 rounded-xl border-[1.5px] border-brand-teal bg-white text-base font-semibold text-brand-teal transition-colors hover:bg-brand-teal hover:text-white">
              {label} <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
            </Link>}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Long-form text pages (privacy, terms). */
export function ProsePage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <Section>
      <div className="max-w-3xl">
        <Eyebrow>Talentsphere</Eyebrow>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
        {updated && <p className="mt-3 text-sm text-muted-foreground">Last updated {updated}</p>}
        <div className="mt-10 space-y-4 leading-relaxed [&_a]:text-brand-teal [&_a]:underline [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">{children}</div>
      </div>
    </Section>
  );
}
