import Link from "next/link";
import Image from "next/image";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Check, GraduationCap } from "lucide-react";
import { SITE_BRAND } from "@/lib/brand";
import { SITE_IMAGES } from "@/lib/site-images";
import { visibleSections, type LandingContent, type LandingSections, type MovableId } from "@/lib/landing/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CardCarousel } from "./card-carousel";
import { ArrowLink, CtaBand, Eyebrow, Section, WRAP } from "./marketing";
import { SITE_ICONS } from "./site-icons";
import { WhyShowcase } from "./why-showcase";

/** Hero: each audience goes straight to its own sign-in. The cards' texts and photos are content; these links aren't. */
const PORTALS = [
  { login: "/login?as=student", register: "/register?type=STUDENT" },
  { login: "/login?as=college", register: "/register?type=COLLEGE" },
  { login: "/login?as=company", register: "/register?type=COMPANY" },
];

/** Colours by position, repeated when there are more cards. */
const AUDIENCE_LOOKS = [
  { ring: "from-violet-400 to-fuchsia-500", icon: "text-violet-300" },
  { ring: "from-amber-300 to-orange-500", icon: "text-amber-300" },
  { ring: "from-emerald-300 to-teal-500", icon: "text-emerald-300" },
];
const INDUSTRY_TONES = ["from-sky-200 to-sky-50", "from-teal-200 to-teal-50", "from-amber-200 to-amber-50", "from-indigo-200 to-indigo-50", "from-violet-200 to-violet-50", "from-emerald-200 to-emerald-50"];

/** Plus Jakarta Sans italic (the site's heading font) for the accent words in the What We Offer heading. */
const displayItalic = Plus_Jakarta_Sans({ subsets: ["latin"], style: "italic", preload: false });

/** A small laurel branch beside a section eyebrow; mirror it with -scale-x-100. */
function Laurel({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M11 23C6.5 19.5 4.6 14.2 5.6 7.5" />
      <path d="M5.6 7.5C4 6.2 3.6 4.3 4.4 2.6 6 3.6 6.6 5.5 5.6 7.5Z" />
      <path d="M5.2 11.3C3.3 10.6 2.2 8.9 2.3 7 4.1 7.6 5.2 9.3 5.2 11.3Z" />
      <path d="M5.8 15.2C3.8 15 2.3 13.7 1.9 11.8 3.8 12 5.3 13.3 5.8 15.2Z" />
      <path d="M7.6 18.9C5.6 19.1 3.9 18.1 3.1 16.4 5 16.2 6.8 17.2 7.6 18.9Z" />
      <path d="M6.4 10.8C7.9 9.6 9.7 9.4 11.1 10.2 9.8 11.5 7.9 11.7 6.4 10.8Z" />
      <path d="M7.2 14.8C8.8 13.9 10.6 13.9 11.9 14.9 10.4 16 8.6 16 7.2 14.8Z" />
    </svg>
  );
}

/** Text with **bold** parts. */
const withBold = (text: string) => text.split(/\*\*(.+?)\*\*/).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold text-foreground">{part}</strong> : part));

type Props<K extends MovableId> = { s: LandingSections[K] };

/** Hero: one full-width gradient behind the header, flowing into the next section. */
function Home({ s, banner, first }: Props<"home"> & { banner?: string; first: boolean }) {
  return (
    <div id="home" className={`relative isolate overflow-hidden bg-[linear-gradient(180deg,#eaf1ff_0%,#f1f7ff_45%,hsl(var(--tint))_100%)] ${first ? "-mt-[4.75rem] pt-[4.75rem]" : "scroll-mt-20"}`}>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(55%_45%_at_12%_8%,rgba(59,108,240,0.16),transparent_70%),radial-gradient(45%_40%_at_90%_12%,rgba(2,150,130,0.16),transparent_70%)]" />
      <div aria-hidden="true" className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(70%_60%_at_50%_25%,black,transparent)]" />

      <section className={`${WRAP} pb-14 pt-10 md:pb-20 md:pt-16`}>
        <div className="flex flex-col items-center text-center">
          {banner && (
            <p className="mb-7 inline-flex max-w-full animate-rise flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full bg-white/70 px-4 py-2 text-sm shadow-sm ring-1 ring-primary/10 backdrop-blur">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-brand-teal" />
              <span>{banner}</span>
            </p>
          )}
          <h1 className="max-w-4xl animate-rise text-balance font-display text-4xl font-medium leading-[1.2] tracking-tight md:text-6xl md:leading-[1.15]">
            {s.title}{s.highlight && <> <span className="inline-block whitespace-nowrap rounded-full bg-brand-teal px-4 pb-[0.1em] text-white">{s.highlight}</span></>}
          </h1>
          {s.text && <p className="mt-5 max-w-3xl animate-rise text-balance text-lg text-muted-foreground [animation-delay:80ms] md:text-xl">{s.text}</p>}
        </div>

        <div className="mt-12 grid gap-5 md:mt-14 md:grid-cols-3 lg:gap-6">
          {s.portals.map((p, i) => (
            <article key={i} className="flex animate-rise flex-col items-center text-center" style={{ animationDelay: `${160 + i * 80}ms` }}>
              <div className="relative z-10 h-32 w-32 overflow-hidden rounded-full bg-primary shadow-lg ring-[6px] ring-white md:h-36 md:w-36">
                <Image src={p.image.src} alt={p.image.alt} fill priority sizes="144px" className="object-cover" style={{ objectPosition: p.image.focus }} />
              </div>
              <div className="-mt-16 flex w-full flex-1 flex-col items-center rounded-3xl bg-white/80 px-6 pb-6 pt-20 shadow-[0_18px_40px_-24px_rgba(15,35,90,0.35)] ring-1 ring-primary/[0.07] backdrop-blur transition-shadow duration-300 hover:shadow-[0_24px_50px_-22px_rgba(15,35,90,0.45)]">
                <h2 className="font-display text-2xl font-semibold">{p.title}</h2>
                {p.text && <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>}
                <div className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-5">
                  <ArrowLink href={PORTALS[i]!.login}>{p.button}</ArrowLink>
                  <Link href={PORTALS[i]!.register} aria-label={`Register: ${p.title}`} className="py-2 text-sm font-semibold text-brand-teal hover:underline">Register</Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {(s.strip || s.button || s.button2) && (
          <div className="mt-10 flex animate-rise flex-col items-center justify-between gap-5 rounded-3xl bg-gradient-to-r from-white/90 via-white/75 to-teal-50/80 px-6 py-7 text-center shadow-[0_18px_40px_-28px_rgba(15,35,90,0.35)] ring-1 ring-primary/[0.07] backdrop-blur [animation-delay:400ms] md:px-10 lg:flex-row lg:py-6 lg:text-left">
            <p className="max-w-3xl text-balance text-lg font-medium md:text-xl">{s.strip}</p>
            <div className="flex flex-wrap items-center justify-center gap-3 lg:shrink-0 lg:flex-nowrap">
              {s.button && <ArrowLink href={s.href} tone="teal">{s.button}</ArrowLink>}
              {s.button2 && <ArrowLink href={s.href2} tone="light" className="ring-1 ring-primary/15">{s.button2}</ArrowLink>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/** Who we serve: soft gradient, one card per audience. */
function Who({ s }: Props<"who">) {
  return (
    <section id="who" aria-labelledby="who-title" className="relative isolate scroll-mt-20 overflow-hidden bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#f4f5f8_25%,#f6f4f2_62%,#ffffff_90%)] py-16 md:py-24">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(38%_24%_at_12%_68%,rgba(253,214,150,0.36),transparent_70%),radial-gradient(34%_22%_at_88%_70%,rgba(253,196,170,0.3),transparent_70%)]" />
      <div className={WRAP}>
        <CardCarousel label={s.title} heading={<>
          <h2 id="who-title" className="text-balance text-3xl font-medium leading-tight tracking-tight md:text-5xl md:leading-[1.1]">{s.title}</h2>
          {s.text && <p className="mt-3 font-semibold text-muted-foreground">{s.text}</p>}
        </>}>
          {s.cards.map((c, i) => {
            const look = AUDIENCE_LOOKS[i % AUDIENCE_LOOKS.length]!;
            const Icon = SITE_ICONS[c.icon];
            return (
            <article key={i} role="listitem" className="relative isolate flex w-[85%] shrink-0 snap-start flex-col items-center overflow-hidden rounded-[28px] bg-white/60 px-7 pb-9 pt-14 text-center shadow-[0_24px_48px_-36px_rgba(15,23,42,0.35)] ring-1 ring-black/[0.06] backdrop-blur sm:w-[calc(50%-10px)] lg:w-[calc((100%-40px)/3)]">
              <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[62%] bg-[linear-gradient(rgba(15,23,42,0.055)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.055)_1px,transparent_1px)] bg-[size:46px_46px] bg-[position:center_top] [mask-image:linear-gradient(to_bottom,black_30%,transparent)]" />
              <div className={`relative rounded-full bg-gradient-to-br p-[3px] shadow-lg ${look.ring}`}>
                <div className="flex h-32 w-32 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#262a3d,#06070d_70%)]">
                  <Icon className={`h-14 w-14 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)] ${look.icon}`} strokeWidth={1.6} aria-hidden="true" />
                </div>
              </div>
              <h3 className="mt-12 text-2xl font-semibold uppercase leading-tight tracking-tight">{/^for /i.test(c.title) ? <>{c.title.slice(0, 3)}<br />{c.title.slice(4)}</> : c.title}</h3>
              {c.text && <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{c.text}</p>}
              {c.tag && <p className="mt-3 text-sm font-semibold text-brand-teal">{c.tag}</p>}
              {c.button && <div className="mt-auto pt-7">
                <Link href={c.href} className="inline-flex items-center rounded-full border-[1.5px] border-primary px-5 py-2 text-[13px] font-bold uppercase tracking-wide text-primary sm:text-sm shadow-[0_3px_0_hsl(var(--primary))] transition-[transform,box-shadow,background-color,color] hover:translate-y-[1px] hover:bg-primary hover:text-primary-foreground hover:shadow-[0_2px_0_hsl(var(--primary))]">{c.button}</Link>
              </div>}
            </article>
            );
          })}
        </CardCarousel>
      </div>
    </section>
  );
}

/** What we offer: six glass cards on a soft blurred gradient. */
function Offer({ s }: Props<"offer">) {
  return (
    <section id="offer" aria-labelledby="offer-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,#ffffff_0%,#f7f6fa_16%,#f6f4fa_84%,hsl(var(--tint))_100%)] py-20 md:py-28">
      {/* Blurred photos at the edges and soft colour glows behind the glass */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-[16%] -z-20 h-[64%] w-[36%] opacity-35 [mask-image:radial-gradient(closest-side,black,transparent)]">
        <Image src={SITE_IMAGES.campus.src} alt="" fill sizes="36vw" className="scale-110 object-cover blur-2xl brightness-125 saturate-125" />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-[26%] -z-20 h-[60%] w-[36%] opacity-35 [mask-image:radial-gradient(closest-side,black,transparent)]">
        <Image src={SITE_IMAGES.classroom.src} alt="" fill sizes="36vw" className="scale-110 object-cover blur-2xl brightness-125 saturate-125" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(34%_22%_at_28%_40%,rgba(196,181,253,0.38),transparent_70%),radial-gradient(32%_22%_at_74%_56%,rgba(240,171,252,0.26),transparent_70%),radial-gradient(30%_20%_at_50%_72%,rgba(165,180,252,0.3),transparent_70%)]" />

      <div className={WRAP}>
        <div className="mx-auto max-w-6xl text-center">
          {s.eyebrow && <p className="flex items-center justify-center gap-3 text-xs font-semibold uppercase tracking-[0.35em] text-foreground sm:text-sm">
            <Laurel className="h-6 w-4 shrink-0" /><span className="pl-[0.35em]">{s.eyebrow}</span><Laurel className="h-6 w-4 shrink-0 -scale-x-100" />
          </p>}
          <h2 id="offer-title" className="mt-4 text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl md:leading-[1.1]">{s.title}{s.highlight && <> <em className={displayItalic.className}>{s.highlight}</em></>}</h2>
          {s.text && <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">{s.text}</p>}
        </div>

        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {s.cards.map((o, i) => (
            <li key={i} className="group relative isolate flex flex-col overflow-hidden rounded-[22px] bg-gradient-to-br from-white/75 via-white/45 to-violet-100/40 p-2.5 text-center shadow-[0_30px_60px_-44px_rgba(76,29,149,0.5)] ring-1 ring-white/90 backdrop-blur-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_36px_70px_-40px_rgba(76,29,149,0.6)]">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl">
                <Image src={o.image.src} alt={o.image.alt} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 48vw, 100vw" style={{ objectPosition: o.image.focus }} className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                <span aria-hidden="true" className="absolute right-0 top-0 h-28 w-40 bg-[linear-gradient(rgba(255,255,255,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.5)_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:radial-gradient(100%_100%_at_100%_0%,black,transparent_75%)]" />
              </div>
              <div className="flex flex-1 flex-col items-center px-5 pb-8 pt-7">
                <h3 className="max-w-[16rem] text-balance text-xl font-semibold uppercase leading-tight tracking-tight">{o.title}</h3>
                {o.text && <p className="mt-3 max-w-[19rem] text-[15px] leading-relaxed text-foreground/75">{o.text}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** How it works: deep navy band, glass tabs and a five-step journey. */
function How({ s }: Props<"how">) {
  return (
    <section id="how" aria-labelledby="how-title" className="relative isolate scroll-mt-20 overflow-clip py-20 text-white md:py-28">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(45%_40%_at_12%_8%,rgba(2,149,131,0.38),transparent_70%),radial-gradient(40%_40%_at_92%_28%,rgba(124,58,237,0.3),transparent_70%),radial-gradient(55%_45%_at_50%_100%,rgba(37,99,235,0.32),transparent_70%),linear-gradient(180deg,#06133a,#0a2266)]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(60%_55%_at_50%_0%,black,transparent)]" />
      <div className={WRAP}>
        <Tabs defaultValue="0">
          <div className="mx-auto max-w-3xl text-center">
            {s.eyebrow && <p className="text-sm font-semibold text-teal-300">{s.eyebrow}</p>}
            <h2 id="how-title" className="mt-3 text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl md:leading-[1.1]">{s.title}</h2>
          </div>
          <div className="mt-10 flex justify-center">
            <TabsList aria-label="How it works for" className="h-auto bg-white/10 p-1.5 text-white/75 ring-1 ring-white/15 backdrop-blur">
              {s.tabs.map((g, i) => (
                <TabsTrigger key={i} value={String(i)} className="h-11 gap-2.5 px-4 before:hidden hover:text-white sm:pl-1.5 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:before:hidden sm:pr-5">
                  <span className="relative hidden h-8 w-8 shrink-0 overflow-hidden rounded-full ring-2 ring-white/30 sm:block"><Image src={g.image.src} alt="" fill sizes="32px" className="object-cover" style={{ objectPosition: g.image.focus }} /></span>
                  {g.title}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {s.tabs.map((g, i) => (
            // Every tab stays in the page, so search engines find its text.
            <TabsContent key={i} value={String(i)} forceMount className="mt-14 data-[state=inactive]:hidden data-[state=active]:animate-in data-[state=active]:fade-in-0">
              <ol className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
                <span aria-hidden="true" className="absolute left-[8%] right-[8%] top-14 hidden h-px bg-gradient-to-r from-teal-300/0 via-teal-300/60 to-violet-300/0 lg:block" />
                {g.steps.map((st, n) => (
                  <li key={n} className="relative flex items-center gap-4 rounded-3xl bg-white/[0.06] p-5 ring-1 ring-white/10 backdrop-blur-md transition-colors hover:bg-white/[0.1] lg:flex-col lg:gap-0 lg:px-5 lg:pb-7 lg:pt-7 lg:text-center">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-300 via-sky-400 to-violet-500 p-[2px] shadow-[0_0_32px_-6px_rgba(45,212,191,0.7)]">
                      <span className="flex h-full w-full items-center justify-center rounded-full bg-[#0b1d52] font-display text-lg font-semibold tabular-nums">{String(n + 1).padStart(2, "0")}</span>
                    </span>
                    <p className="font-medium leading-relaxed text-white/90 lg:mt-5">{st}</p>
                  </li>
                ))}
              </ol>
              {g.button && <div className="mt-12 flex justify-center"><ArrowLink href={g.href} tone="teal">{g.button}</ArrowLink></div>}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}

/** Why choose us: pinned intro, reasons scrolling past, on a soft premium gradient. */
function Why({ s }: Props<"why">) {
  return (
    <section id="why" aria-labelledby="why-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#f6f4fb_14%,#f8f6fa_86%,hsl(var(--tint))_100%)] py-20 md:py-28">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(38%_26%_at_82%_22%,rgba(167,139,250,0.24),transparent_70%),radial-gradient(32%_24%_at_12%_55%,rgba(45,212,191,0.14),transparent_70%),radial-gradient(34%_22%_at_70%_80%,rgba(251,191,146,0.2),transparent_70%)]" />
      <div className={WRAP}>
        <WhyShowcase items={s.cards} intro={<>
          {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
          <h2 id="why-title" className="mt-3 text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl md:leading-[1.1]">{s.title}</h2>
          {s.text && <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">{withBold(s.text)}</p>}
        </>} />
      </div>
    </section>
  );
}

/** Our industry connect. */
function Industries({ s }: Props<"industries">) {
  return (
    <Section tone="tint" id="industries" labelledBy="industries-title">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
        <div className="pb-4 sm:col-span-2 lg:col-span-3 xl:col-span-2 xl:self-center xl:pb-0 xl:pr-10">
          {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
          <h2 id="industries-title" className="mt-2 text-balance text-4xl font-semibold leading-[1.15] tracking-tight md:text-5xl md:leading-[1.15]">{s.title}</h2>
          {s.text && <p className="mt-4 max-w-md text-muted-foreground md:text-lg">{s.text}</p>}
        </div>
        {s.cards.map(({ image, title }, i) => (
            <div key={i} className="group relative isolate flex h-48 flex-col overflow-hidden rounded-3xl border bg-card p-6 transition-[border-color,box-shadow] duration-300 hover:border-primary/40 hover:shadow-xl focus-visible:border-primary sm:h-64 lg:h-72">
              <h3 className="text-xl font-semibold leading-snug transition-colors group-hover:text-primary">{title}</h3>
              {/* A soft circle in the industry's colour behind the people */}
              <span aria-hidden="true" className={`absolute -bottom-10 -right-10 -z-20 aspect-square h-[78%] rounded-full bg-gradient-to-tr ${INDUSTRY_TONES[i % INDUSTRY_TONES.length]} transition-transform duration-500 group-hover:scale-110`} />
              <span aria-hidden="true" className="absolute -bottom-20 -right-20 -z-20 aspect-square h-[115%] rounded-full border border-primary/[0.06]" />
              <Image src={image.src} alt="" width={image.width} height={image.height} className="absolute bottom-0 right-0 -z-10 h-[70%] w-auto max-w-[63%] sm:h-[62%] object-contain object-right-bottom transition-transform duration-300 group-hover:scale-105 [transform-origin:bottom_right]" />
            </div>
        ))}
      </div>
    </Section>
  );
}

/** Training & skill development: mint gradient, glass chips, framed photo with floating glass. */
function Training({ s }: Props<"training">) {
  return (
    <section id="training" aria-labelledby="training-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#eefaf6_30%,#f2f9f8_70%,#f8f7fb_100%)] py-20 md:py-28">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(34%_26%_at_86%_32%,rgba(45,212,191,0.22),transparent_70%),radial-gradient(30%_24%_at_8%_68%,rgba(125,211,252,0.24),transparent_70%)]" />
      <div className={`${WRAP} grid items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16`}>
        <div>
          {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
          <h2 id="training-title" className="mt-3 text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl md:leading-[1.1]">{s.title}{s.highlight && <> <span className="text-brand-teal">{s.highlight}</span></>}</h2>
          {s.lead && <p className="mt-5 text-lg leading-relaxed text-foreground/80">{s.lead}</p>}
          {s.text && <p className="mt-3 leading-relaxed text-muted-foreground">{s.text}</p>}
          {s.listTitle && <h3 className="mt-9 text-xs font-semibold uppercase tracking-[0.2em] text-foreground/60">{s.listTitle}</h3>}
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {s.cards.map(({ title, icon }, i) => {
              const Icon = SITE_ICONS[icon];
              return (
              <li key={i} className="inline-flex items-center gap-2.5 rounded-full bg-white/70 py-1.5 pl-1.5 pr-4 text-sm font-medium shadow-[0_12px_24px_-18px_rgba(15,23,42,0.5)] ring-1 ring-white backdrop-blur">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-teal to-sky-500 text-white"><Icon aria-hidden="true" className="h-4 w-4" /></span>
                {title}
              </li>
              );
            })}
          </ul>
          {s.button && <ArrowLink href={s.href} className="mt-9">{s.button}</ArrowLink>}
        </div>
        <div className="relative mx-2 sm:mx-6 lg:mx-0">
          <div className="rounded-[32px] bg-white/50 p-2.5 shadow-[0_40px_80px_-50px_rgba(15,60,80,0.55)] ring-1 ring-white backdrop-blur">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[26px] lg:aspect-[5/4]"><Image src={s.image.src} alt={s.image.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" style={{ objectPosition: s.image.focus }} /></div>
          </div>
          <div aria-hidden="true" className="absolute -right-2 -top-6 rounded-full bg-gradient-to-br from-teal-200 via-emerald-400 to-teal-600 p-[3px] shadow-[0_16px_32px_-14px_rgba(0,0,0,0.55)] sm:-right-5">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_28%,#2d3148,#07080f_68%)] ring-1 ring-inset ring-white/10"><GraduationCap className="h-9 w-9 text-teal-200" strokeWidth={1.7} /></div>
          </div>
          {s.badge && <div className="absolute -bottom-7 left-3 max-w-[12.5rem] rounded-2xl bg-white/80 px-4 py-3 sm:max-w-[16rem] sm:px-5 sm:py-4 shadow-[0_24px_48px_-24px_rgba(15,23,42,0.45)] ring-1 ring-white backdrop-blur-xl sm:-left-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-teal">{SITE_BRAND.name}</p>
            <p className="mt-1 font-display text-[15px] font-semibold leading-snug sm:text-lg">{s.badge}</p>
          </div>}
        </div>
      </div>
    </section>
  );
}

/** For corporates: the team photo fills the panel, a frosted glass card holds the pitch. */
function Corporates({ s }: Props<"corporates">) {
  return (
    <section id="corporates" aria-labelledby="corporates-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,#f8f7fb_0%,#f6f4fb_50%,#ffffff_100%)] py-20 md:py-28">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(34%_26%_at_12%_30%,rgba(167,139,250,0.18),transparent_70%),radial-gradient(30%_24%_at_88%_70%,rgba(251,191,146,0.2),transparent_70%)]" />
      <div className={WRAP}>
        <div className="relative overflow-hidden rounded-[36px] bg-card shadow-[0_50px_100px_-60px_rgba(15,23,42,0.6)] ring-1 ring-black/[0.04]">
          <div className="relative aspect-[16/10] lg:absolute lg:inset-0 lg:aspect-auto">
            <Image src={s.image.src} alt={s.image.alt} fill sizes="(min-width: 1024px) 1320px, 100vw" className="object-cover" style={{ objectPosition: s.image.focus }} />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#071a4d]/35 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-[#071a4d]/10 lg:to-[#071a4d]/50" />
          </div>
          <div className="relative lg:flex lg:min-h-[640px] lg:items-center lg:justify-end lg:p-8">
            <div className="p-7 sm:p-10 lg:max-w-[580px] lg:rounded-[28px] lg:bg-white/75 lg:shadow-[0_30px_60px_-30px_rgba(7,26,77,0.6)] lg:ring-1 lg:ring-white/70 lg:backdrop-blur-2xl">
              {s.eyebrow && <Eyebrow>{s.eyebrow}</Eyebrow>}
              <h2 id="corporates-title" className="mt-3 text-balance text-3xl font-semibold leading-[1.12] tracking-tight md:text-4xl">{s.title}</h2>
              {s.text && <p className="mt-4 leading-relaxed text-foreground/75">{s.text}</p>}
              {s.listTitle && <h3 className="mt-7 text-xs font-semibold uppercase tracking-[0.2em] text-foreground/60">{s.listTitle}</h3>}
              <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {s.points.map((b, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-snug">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-teal to-sky-500 text-white"><Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} /></span>
                    {b}
                  </li>
                ))}
              </ul>
              {s.button && <ArrowLink href={s.href} className="mt-8">{s.button}</ArrowLink>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The landing page: its visible sections in the order an admin put them (lib/landing/schema.ts). Their ids are
 * the website menu's links. `banner` is the published home page banner, shown in the hero.
 */
export function LandingPage({ content, banner }: { content: LandingContent; banner?: string }) {
  const c = content.sections;
  const draw: Record<MovableId, (first: boolean) => React.ReactNode> = {
    home: (first) => <Home key="home" s={c.home} banner={banner} first={first} />,
    who: () => <Who key="who" s={c.who} />,
    offer: () => <Offer key="offer" s={c.offer} />,
    how: () => <How key="how" s={c.how} />,
    why: () => <Why key="why" s={c.why} />,
    industries: () => <Industries key="industries" s={c.industries} />,
    training: () => <Training key="training" s={c.training} />,
    corporates: () => <Corporates key="corporates" s={c.corporates} />,
    cta: () => <CtaBand key="cta" kicker={c.cta.eyebrow} title={c.cta.title} body={c.cta.text} href={c.cta.href} label={c.cta.button} image={c.cta.image} />,
  };
  return <>{visibleSections(content).map((id, i) => draw[id](i === 0))}</>;
}
