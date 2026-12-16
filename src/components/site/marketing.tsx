import Link from "next/link";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, CheckCircle2, Plus, Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicContent } from "@/lib/services/platform";
import { DEFAULT_FAQS } from "@/lib/site-content";
import { SITE_IMAGES } from "@/lib/site-images";

type Photo = (typeof SITE_IMAGES)[keyof typeof SITE_IMAGES];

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

/** Small label above a section heading. */
export function Eyebrow({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] ${light ? "bg-white/10 text-white/85" : "bg-card text-muted-foreground shadow-sm ring-1 ring-black/[0.04]"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-brand-teal" />{children}
    </span>
  );
}

/** Page hero for the About and audience pages: big type on the left, a photo panel on the right. */
export function PageHero({ eyebrow, title, intro, actions, image }: { eyebrow: string; title: string; intro: string; actions?: React.ReactNode; image?: Photo }) {
  return (
    <section className="mx-auto max-w-[1320px] px-3 pt-6 sm:px-4">
      <div className="grid items-stretch gap-3 lg:grid-cols-[1.15fr_1fr]">
        <div className="dot-grid relative flex flex-col justify-center overflow-hidden rounded-[2.5rem] bg-card px-8 py-14 shadow-sm ring-1 ring-black/[0.04] md:px-14 md:py-20">
          <div className="animate-rise"><Eyebrow>{eyebrow}</Eyebrow></div>
          <h1 className="mt-5 max-w-2xl animate-rise text-balance font-display text-4xl font-medium leading-[1.05] tracking-tight [animation-delay:80ms] md:text-6xl">{title}</h1>
          <p className="mt-5 max-w-xl animate-rise text-lg text-muted-foreground [animation-delay:160ms]">{intro}</p>
          {actions && <div className="mt-8 flex animate-rise flex-wrap items-center gap-3 [animation-delay:240ms]">{actions}</div>}
        </div>
        {image && (
          <div className="relative min-h-[18rem] overflow-hidden rounded-[2.5rem] bg-primary">
            <Image src={image.src} alt={image.alt} fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-primary/60 via-transparent to-transparent" />
          </div>
        )}
      </div>
    </section>
  );
}

type Feature = { icon: LucideIcon; title: string; body: string };

const AUDIENCE_IMAGE = { STUDENT: SITE_IMAGES.graduate, COLLEGE: SITE_IMAGES.campus, EMPLOYER: SITE_IMAGES.handshake } as const;
const AUDIENCE_SIDE = { STUDENT: SITE_IMAGES.studying, COLLEGE: SITE_IMAGES.lecture, EMPLOYER: SITE_IMAGES.teamCafe } as const;

/** For Students / For Colleges / For Employers. */
export async function AudiencePage({ audience, eyebrow, title, intro, cta, features, checklist }: {
  audience: "STUDENT" | "COLLEGE" | "EMPLOYER"; eyebrow: string; title: string; intro: string; cta: { href: string; label: string }; features: Feature[]; checklist: string[];
}) {
  const [faqItems, testimonials] = await Promise.all([publicContent("FAQ", audience), publicContent("TESTIMONIAL", audience)]);
  const faqs = faqItems.length ? faqItems.map((f) => ({ q: f.title, a: f.body })) : DEFAULT_FAQS.filter((f) => f.audience === audience || f.audience === "GENERAL");
  const side = AUDIENCE_SIDE[audience];
  return (
    <>
      <PageHero eyebrow={eyebrow} title={title} intro={intro} image={AUDIENCE_IMAGE[audience]}
        actions={<><ArrowLink href={cta.href}>{cta.label}</ArrowLink><Button asChild size="lg" variant="outline"><Link href="/contact">Talk to us</Link></Button></>} />

      <section className="mx-auto max-w-[1320px] px-3 py-20 sm:px-4">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4 px-2">
          <div><Eyebrow>What you can do</Eyebrow><h2 className="mt-4 max-w-xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">Everything in one place.</h2></div>
          <p className="max-w-sm text-muted-foreground">{intro}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <div key={f.title} className={`group rounded-[2rem] p-7 transition-colors ${i === 0 ? "bg-primary text-primary-foreground" : "panel hover:bg-card"}`}>
              <span className={`flex h-12 w-12 items-center justify-center rounded-full ${i === 0 ? "bg-brand-teal text-white" : "bg-brand-teal/10 text-brand-teal"}`}><f.icon className="h-5 w-5" /></span>
              <h3 className="mt-6 text-lg font-semibold">{f.title}</h3>
              <p className={`mt-2 text-sm leading-relaxed ${i === 0 ? "text-primary-foreground/75" : "text-muted-foreground"}`}>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-3 sm:px-4">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="relative min-h-[22rem] overflow-hidden rounded-[2.5rem]">
            <Image src={side.src} alt={side.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            <div className="absolute inset-x-5 bottom-5 rounded-3xl bg-card/95 p-6 shadow-xl backdrop-blur">
              <h2 className="font-display text-xl font-semibold">What you get</h2>
              <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{checklist.map((c) => <li key={c} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" />{c}</li>)}</ul>
            </div>
          </div>
          <div className="panel p-7 md:p-10">
            <Eyebrow>FAQ</Eyebrow>
            <h2 className="mt-4 font-display text-3xl font-medium tracking-tight">Common questions</h2>
            <div className="mt-6 divide-y">
              {faqs.slice(0, 6).map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                    {f.q}<span className="icon-btn h-8 w-8 shrink-0 transition-transform group-open:rotate-45"><Plus /></span>
                  </summary>
                  <p className="mt-2 pr-12 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
            <Link href="/faqs" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-teal hover:underline">All FAQs <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="mx-auto max-w-[1320px] px-3 pt-20 sm:px-4">
          <div className="grid gap-3 md:grid-cols-3">
            {testimonials.slice(0, 3).map((t) => <figure key={t.id} className="panel p-7"><Quote className="h-6 w-6 text-brand-teal" /><blockquote className="mt-3 text-[15px] leading-relaxed">{t.body}</blockquote><figcaption className="mt-5 text-sm font-semibold">{t.author ?? t.title}{t.authorRole && <span className="block font-normal text-muted-foreground">{t.authorRole}</span>}</figcaption></figure>)}
          </div>
        </section>
      )}

      <CtaBand title={`${cta.label} on Grad2Prof. It takes a few minutes.`} href={cta.href} label={cta.label} />
    </>
  );
}

/** Closing call to action: navy panel with a photo. */
export function CtaBand({ title, body, href, label }: { title: string; body?: string; href: string; label: string }) {
  const photo = SITE_IMAGES.friends;
  return (
    <section className="mx-auto max-w-[1320px] px-3 pt-20 sm:px-4">
      <div className="relative grid overflow-hidden rounded-[2.5rem] bg-primary text-primary-foreground lg:grid-cols-[1.1fr_1fr]">
        <div className="relative z-10 flex flex-col items-start justify-center gap-6 p-8 md:p-14">
          <h2 className="max-w-lg text-balance font-display text-3xl font-medium leading-tight tracking-tight md:text-5xl">{title}</h2>
          {body && <p className="max-w-md text-primary-foreground/75">{body}</p>}
          <ArrowLink href={href} tone="teal">{label}</ArrowLink>
        </div>
        <div className="relative min-h-[16rem]">
          <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary/20 to-transparent" />
        </div>
      </div>
    </section>
  );
}

/** Long-form text pages (privacy, terms, help). */
export function ProsePage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[1320px] px-3 pt-6 sm:px-4">
      <div className="panel mx-auto max-w-4xl px-7 py-12 md:px-14">
        <Eyebrow>Grad2Prof</Eyebrow>
        <h1 className="mt-4 font-display text-4xl font-medium tracking-tight md:text-5xl">{title}</h1>
        {updated && <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>}
        <div className="mt-10 space-y-4 text-[15px] leading-relaxed [&_a]:text-brand-teal [&_a]:underline [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">{children}</div>
      </div>
    </div>
  );
}
