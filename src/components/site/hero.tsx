import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { Award, BriefcaseBusiness, Check, Code, FolderKanban, GraduationCap, Landmark, Rocket, School } from "lucide-react";
import { SITE_IMAGES } from "@/lib/site-images";
import { PARTNERS } from "@/lib/partners";
import { displayItalic } from "./fonts";
import type { LandingSections } from "@/lib/landing/schema";
import { WRAP } from "./marketing";

type Photo = { src: string; alt: string };

/** People floating around the headline (wide screens only), each with a small trust card. */
const FLOATERS: { photo: Photo; focus: string; circle: string; size: string; spot: string; card: string; icon: LucideIcon; tile: string; t: string; d: string; delay: string }[] = [
  { photo: SITE_IMAGES.heroStudent, focus: "object-[50%_0%]", circle: "from-rose-200 to-pink-300", size: "h-32 w-32", spot: "left-[3%] top-[6%]", card: "left-[72%] -top-6", icon: GraduationCap, tile: "from-violet-500 to-fuchsia-500", t: "Students", d: "Job-ready talent", delay: "0s" },
  { photo: SITE_IMAGES.sectorBanking, focus: "object-[50%_0%]", circle: "from-sky-200 to-cyan-300", size: "h-20 w-20", spot: "left-0 top-[47%]", card: "left-[62%] top-[58%]", icon: Rocket, tile: "from-amber-400 to-orange-500", t: "Internships", d: "Learn on the job", delay: "1.2s" },
  { photo: SITE_IMAGES.heroGraduate, focus: "object-[72%_0%]", circle: "from-sky-300 to-blue-500", size: "h-40 w-40", spot: "left-[5%] bottom-[2%]", card: "left-[52%] top-[70%]", icon: Award, tile: "from-sky-500 to-indigo-500", t: "Campus Placements", d: "Placement-ready batches", delay: "0.6s" },
  { photo: SITE_IMAGES.sectorBusiness, focus: "object-[58%_0%]", circle: "from-amber-200 to-amber-400", size: "h-36 w-36", spot: "right-[4%] top-[3%]", card: "right-[52%] top-[66%]", icon: BriefcaseBusiness, tile: "from-emerald-500 to-teal-500", t: "Recruiters", d: "Hiring freshers", delay: "0.3s" },
  { photo: SITE_IMAGES.sectorPharma, focus: "object-[40%_0%]", circle: "from-violet-200 to-indigo-300", size: "h-20 w-20", spot: "right-0 top-[44%]", card: "right-[62%] top-[58%]", icon: FolderKanban, tile: "from-rose-500 to-pink-500", t: "Live Projects", d: "Industry experience", delay: "1.6s" },
  { photo: SITE_IMAGES.sectorIt, focus: "object-[52%_0%]", circle: "from-rose-300 to-rose-500", size: "h-40 w-40", spot: "right-[6%] bottom-[2%]", card: "right-[62%] top-[70%]", icon: School, tile: "from-teal-500 to-cyan-500", t: "Colleges", d: "Verified institutions", delay: "0.9s" },
];

/**
 * Looks of the three audience cards, by position. Their texts are content (Content & CMS → Landing page); the
 * small panels are illustrations of the product, not real records.
 */
const AUDIENCE_LOOKS = [
  {
    shell: "bg-[linear-gradient(155deg,#13204a_0%,#0f1a3b_55%,#0a1129_100%)] text-white shadow-[0_32px_64px_-32px_rgba(15,26,61,0.7)]",
    glow: "bg-[radial-gradient(60%_45%_at_100%_0%,rgba(45,212,191,0.26),transparent_70%),radial-gradient(55%_40%_at_0%_100%,rgba(139,92,246,0.28),transparent_70%)]",
    kicker: "text-teal-300", accent: "text-teal-300", body: "text-white/70",
    panel: "bg-white/[0.06] ring-1 ring-white/10", label: "text-white/50", rowT: "text-white", rowD: "text-white/50", line: "border-white/10",
    panelTitle: "Matched to you · Today",
    rows: [
      { icon: Code, tile: "bg-sky-400/15 text-sky-300", t: "Software Developer Intern", d: "IT · Internship", pill: "New", pillTone: "bg-teal-400/15 text-teal-300" },
      { icon: Landmark, tile: "bg-amber-400/15 text-amber-300", t: "Graduate Trainee, Finance", d: "Banking · Full-time", pill: "New", pillTone: "bg-teal-400/15 text-teal-300" },
    ],
  },
  {
    shell: "bg-[linear-gradient(160deg,#dff8ef_0%,#effaf6_50%,#fbfffd_100%)] ring-1 ring-teal-700/10 shadow-[0_32px_64px_-40px_rgba(13,148,136,0.45)]",
    glow: "bg-[radial-gradient(55%_45%_at_100%_0%,rgba(45,212,191,0.3),transparent_70%)]",
    kicker: "text-teal-700", accent: "text-brand-teal", body: "text-muted-foreground",
    panel: "bg-white/90 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.35)] ring-1 ring-black/[0.05]", label: "text-muted-foreground", rowT: "text-foreground", rowD: "text-muted-foreground", line: "border-black/[0.06]",
    panelTitle: "Placement drive · This week",
    rows: [
      { mono: "CS", tile: "bg-teal-100 text-teal-700", t: "B.Tech CSE batch", d: "Final year · Campus drive", pill: "Shortlisted", pillTone: "bg-emerald-100 text-emerald-700" },
      { mono: "EC", tile: "bg-sky-100 text-sky-700", t: "B.E. ECE batch", d: "Pre-final · Internships", pill: "Interviewing", pillTone: "bg-amber-100 text-amber-700" },
    ],
  },
  {
    shell: "bg-[linear-gradient(160deg,#fde8f3_0%,#f8eefb_50%,#fefcff_100%)] ring-1 ring-fuchsia-600/10 shadow-[0_32px_64px_-40px_rgba(192,38,211,0.4)]",
    glow: "bg-[radial-gradient(55%_45%_at_100%_0%,rgba(244,114,182,0.28),transparent_70%)]",
    kicker: "text-fuchsia-700", accent: "text-fuchsia-600", body: "text-muted-foreground",
    panel: "bg-white/90 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.35)] ring-1 ring-black/[0.05]", label: "text-muted-foreground", rowT: "text-foreground", rowD: "text-muted-foreground", line: "border-black/[0.06]",
    panelTitle: "Hiring pipeline · Today",
    rows: [
      { photo: SITE_IMAGES.heroStudent, focus: "object-[50%_0%]", tile: "bg-pink-100", t: "B.Tech CSE fresher", d: "Software Engineer role", pill: "Shortlisted", pillTone: "bg-emerald-100 text-emerald-700" },
      { photo: SITE_IMAGES.heroGraduate, focus: "object-[72%_0%]", tile: "bg-sky-100", t: "MBA Finance fresher", d: "Business Analyst role", pill: "Interview", pillTone: "bg-violet-100 text-violet-700" },
    ],
  },
];

function Swoosh() {
  return (
    <svg aria-hidden="true" viewBox="0 0 300 24" preserveAspectRatio="none" className="absolute -bottom-3 left-[-2%] h-4 w-[104%] md:-bottom-4 md:h-5">
      <path d="M4 16 C 70 6, 190 2, 296 9" fill="none" stroke="#fbbf24" strokeWidth="7" strokeLinecap="round" />
      <path d="M40 21 C 110 14, 200 12, 262 15" fill="none" stroke="#fcd34d" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function Floater({ f }: { f: (typeof FLOATERS)[number] }) {
  return (
    <div className={`absolute ${f.spot} animate-float`} style={{ animationDelay: f.delay }}>
      <div className={`relative ${f.size}`}>
        <div className={`h-full w-full overflow-hidden rounded-full bg-gradient-to-br shadow-[0_20px_40px_-18px_rgba(15,35,90,0.45)] ring-4 ring-white/80 ${f.circle}`}>
          <Image src={f.photo.src} alt="" width={320} height={320} sizes="160px" className={`h-full w-full object-cover ${f.focus} pt-2`} />
        </div>
        <div className={`absolute ${f.card} flex w-max items-center gap-3 rounded-2xl bg-white/90 py-2.5 pl-2.5 pr-5 shadow-[0_18px_36px_-18px_rgba(15,35,90,0.4)] ring-1 ring-black/[0.05] backdrop-blur`}>
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm ${f.tile}`}><f.icon className="h-5 w-5" aria-hidden="true" /></span>
          <span className="text-left leading-tight">
            <span className="block text-sm font-semibold text-foreground">{f.t}</span>
            <span className="block text-xs text-muted-foreground">{f.d}</span>
          </span>
          <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white"><Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" /></span>
        </div>
      </div>
    </div>
  );
}

function PartnerStrip() {
  if (!PARTNERS.length) return null;
  // Repeat short lists so the strip always fills the screen while it scrolls.
  const run = Array.from({ length: Math.max(1, Math.ceil(10 / PARTNERS.length)) }, () => PARTNERS).flat();
  return (
    <div className="mt-20 md:mt-24">
      <p className="text-center font-mono text-xs font-bold uppercase tracking-[0.28em] text-brand-teal">Our Partners</p>
      <h2 id="partners-title" className="mx-auto mt-3 max-w-3xl text-balance text-center text-2xl font-medium tracking-tight text-foreground/85 md:text-[2rem] md:leading-tight">
        Colleges and companies growing with <em className={displayItalic.className}>Talentsphere.</em>
      </h2>
      <p className="sr-only">{PARTNERS.map((p) => p.name).join(", ")}</p>
      <div aria-hidden="true" className="group relative mt-10 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
        <ul className="flex w-max animate-marquee items-center gap-16 pr-16 group-hover:[animation-play-state:paused]">
          {[...run, ...run].map((p, i) => (
            <li key={i} className="flex h-14 shrink-0 items-center">
              {p.logo
                ? <Image src={p.logo} alt="" width={180} height={56} className="h-10 w-auto object-contain opacity-70 grayscale transition duration-300 hover:opacity-100 hover:grayscale-0 md:h-12" />
                : <span className="whitespace-nowrap font-display text-2xl font-bold tracking-tight text-foreground/55">{p.name}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Home page hero: headline among floating people, the three audiences, then partner logos. */
export function Hero({ s, banner, first }: { s: LandingSections["home"]; banner?: string; first: boolean }) {
  return (
    <div id="home" className={`relative isolate overflow-hidden bg-[linear-gradient(180deg,#eaf1ff_0%,#f3f7ff_40%,#f6f8fc_75%,hsl(var(--tint))_100%)] ${first ? "-mt-[4.75rem] pt-[4.75rem]" : "scroll-mt-20"}`}>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(50%_32%_at_12%_10%,rgba(59,108,240,0.14),transparent_70%),radial-gradient(45%_30%_at_90%_12%,rgba(2,150,130,0.14),transparent_70%),radial-gradient(40%_22%_at_50%_62%,rgba(236,72,153,0.08),transparent_70%)]" />
      <div aria-hidden="true" className="dot-grid absolute inset-x-0 top-0 -z-10 h-[720px] [mask-image:radial-gradient(60%_60%_at_50%_30%,black,transparent)]" />

      <section className={`${WRAP} pb-16 pt-10 md:pb-24 md:pt-14`}>
        {/* Headline among floating people */}
        <div className="relative xl:min-h-[560px]">
          <div aria-hidden="true" className="hidden xl:block">
            {FLOATERS.map((f) => <Floater key={f.t} f={f} />)}
          </div>

          <div className="relative mx-auto flex max-w-[620px] flex-col items-center text-center xl:pt-16">
            {banner && (
              <p className="mb-7 inline-flex max-w-full animate-rise flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full bg-white/75 px-4 py-2 text-sm shadow-sm ring-1 ring-primary/10 backdrop-blur">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-brand-teal" />
                <span>{banner}</span>
              </p>
            )}
            <h1 className="animate-rise text-balance font-display text-[2.75rem] font-semibold leading-[1.08] tracking-tight sm:text-6xl md:text-7xl">
              {s.title}{s.highlight && <> <span className="relative inline-block whitespace-nowrap">{s.highlight}<Swoosh /></span></>}
            </h1>
            {s.text && <p className="mt-8 animate-rise text-balance text-lg text-muted-foreground [animation-delay:80ms] md:text-xl">{s.text}</p>}
            {s.strip && <div className="mt-9 flex animate-rise flex-col items-center gap-3 rounded-3xl bg-white/75 px-5 py-3 shadow-[0_14px_30px_-22px_rgba(15,35,90,0.45)] ring-1 ring-primary/[0.08] backdrop-blur [animation-delay:160ms] sm:flex-row sm:rounded-full sm:py-2 sm:pl-2">
              <span aria-hidden="true" className="flex shrink-0 -space-x-2.5">
                {[["from-rose-200 to-pink-300", SITE_IMAGES.heroStudent, "object-[50%_0%]"], ["from-sky-300 to-blue-500", SITE_IMAGES.heroGraduate, "object-[72%_0%]"], ["from-amber-200 to-amber-400", SITE_IMAGES.sectorBusiness, "object-[58%_0%]"]].map(([tone, img, focus], i) => (
                  <span key={i} className={`h-9 w-9 overflow-hidden rounded-full bg-gradient-to-br ring-2 ring-white ${tone as string}`}>
                    <Image src={(img as Photo).src} alt="" width={72} height={72} className={`h-full w-full object-cover pt-0.5 ${focus as string}`} />
                  </span>
                ))}
              </span>
              <span className="text-sm font-medium text-foreground/80 sm:max-w-md sm:text-left md:text-[15px]">{s.strip}</span>
            </div>}
          </div>
        </div>

        {/* The three audiences */}
        <div className="mt-14 grid gap-5 lg:grid-cols-2 lg:gap-6 xl:grid-cols-3 xl:mt-10">
          {s.cards.map((card, i) => ({ ...card, ...AUDIENCE_LOOKS[i % AUDIENCE_LOOKS.length]! })).map((c, i) => (
            <article key={i} className={`relative isolate flex animate-rise flex-col overflow-hidden rounded-[28px] px-7 pt-8 md:px-9 md:pt-10 ${i === 2 ? "lg:col-span-2 xl:col-span-1" : ""} ${c.shell}`} style={{ animationDelay: `${220 + i * 80}ms` }}>
              <div aria-hidden="true" className={`absolute inset-0 -z-10 ${c.glow}`} />
              <p className={`font-mono text-xs font-bold uppercase tracking-[0.24em] ${c.kicker}`}>{c.eyebrow}</p>
              <h2 className="mt-4 text-[2rem] font-semibold leading-[1.1] tracking-tight md:text-[2.4rem]">
                {c.title}{c.highlight && <> <em className={`${displayItalic.className} whitespace-nowrap font-semibold ${c.accent}`}>{c.highlight}</em></>}
              </h2>
              {c.text && <p className={`mt-4 text-[15px] leading-relaxed ${c.body}`}>{c.text}</p>}

              {/* A glimpse of the product, bleeding off the bottom edge */}
              <div aria-hidden="true" className="mt-auto pt-9">
                <div className={`rounded-t-2xl px-5 pb-3 pt-4 backdrop-blur ${c.panel}`}>
                  <p className={`font-mono text-[11px] font-bold uppercase tracking-[0.18em] ${c.label}`}>{c.panelTitle}</p>
                  <ul className="mt-2">
                    {c.rows.map((r) => (
                      <li key={r.t} className={`flex items-center gap-3 border-t py-3 ${c.line}`}>
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl text-xs font-bold ${r.tile} ${"photo" in r ? "rounded-full" : ""}`}>
                          {"icon" in r && r.icon && <r.icon className="h-[18px] w-[18px]" />}
                          {"mono" in r && r.mono}
                          {"photo" in r && r.photo && <Image src={r.photo.src} alt="" width={72} height={72} className={`h-full w-full object-cover pt-0.5 ${r.focus}`} />}
                        </span>
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className={`block text-sm font-semibold ${c.rowT}`}>{r.t}</span>
                          <span className={`block text-xs ${c.rowD}`}>{r.d}</span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${r.pillTone}`}>{r.pill}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>

        <PartnerStrip />
      </section>
    </div>
  );
}
