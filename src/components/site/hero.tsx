import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, Award, BriefcaseBusiness, Code, GraduationCap, Landmark, School } from "lucide-react";
import { SITE_IMAGES } from "@/lib/site-images";
import { PARTNERS, TOP_IT_COMPANIES, type Partner } from "@/lib/partners";
import { displayItalic } from "./fonts";
import type { LandingSections } from "@/lib/landing/schema";
import { WRAP } from "./marketing";

type Photo = { src: string; alt: string };

/**
 * People floating around the headline (wide screens only), each with a small label. Three sizes, large to small,
 * each at a different height, so the eye moves from the biggest photo across the headline.
 */
const FLOATERS: { photo: Photo; focus: string; circle: string; size: string; spot: string; card: string; icon: LucideIcon; tone: string; t: string; delay: string }[] = [
  { photo: SITE_IMAGES.heroStudent, focus: "object-[50%_0%]", circle: "from-rose-200 to-pink-300", size: "h-32 w-32", spot: "left-[7%] top-0", card: "left-[84%] top-3", icon: GraduationCap, tone: "text-violet-600", t: "Students", delay: "0s" },
  { photo: SITE_IMAGES.sectorBusiness, focus: "object-[58%_0%]", circle: "from-amber-200 to-amber-400", size: "h-20 w-20", spot: "right-[10%] top-12", card: "left-[84%] top-1/2 -translate-y-1/2", icon: BriefcaseBusiness, tone: "text-emerald-600", t: "Recruiters", delay: "0.3s" },
  { photo: SITE_IMAGES.heroGraduate, focus: "object-[72%_0%]", circle: "from-sky-300 to-blue-500", size: "h-14 w-14", spot: "left-[16%] bottom-10", card: "right-[84%] top-1/2 -translate-y-1/2", icon: Award, tone: "text-blue-600", t: "Campus Placements", delay: "0.6s" },
  { photo: SITE_IMAGES.sectorIt, focus: "object-[52%_0%]", circle: "from-rose-300 to-rose-500", size: "h-24 w-24", spot: "right-[5%] bottom-0", card: "right-[80%] bottom-2", icon: School, tone: "text-teal-600", t: "Colleges", delay: "0.9s" },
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
    cta: "bg-teal-300 text-[#0f1a3b] hover:bg-teal-200 focus-visible:ring-teal-300 focus-visible:ring-offset-[#0f1a3b]", ctaDot: "bg-[#0f1a3b] text-teal-300",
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
    cta: "bg-teal-700 text-white hover:bg-teal-800 focus-visible:ring-teal-700", ctaDot: "bg-white/20 text-white",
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
    cta: "bg-fuchsia-600 text-white hover:bg-fuchsia-700 focus-visible:ring-fuchsia-600", ctaDot: "bg-white/20 text-white",
    panel: "bg-white/90 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.35)] ring-1 ring-black/[0.05]", label: "text-muted-foreground", rowT: "text-foreground", rowD: "text-muted-foreground", line: "border-black/[0.06]",
    panelTitle: "Hiring pipeline · Today",
    rows: [
      { photo: SITE_IMAGES.heroStudent, focus: "object-[50%_0%]", tile: "bg-pink-100", t: "B.Tech CSE fresher", d: "Software Engineer role", pill: "Shortlisted", pillTone: "bg-emerald-100 text-emerald-700" },
      { photo: SITE_IMAGES.heroGraduate, focus: "object-[72%_0%]", tile: "bg-sky-100", t: "MBA Finance fresher", d: "Business Analyst role", pill: "Interview", pillTone: "bg-violet-100 text-violet-700" },
    ],
  },
];

function Floater({ f }: { f: (typeof FLOATERS)[number] }) {
  return (
    <div className={`absolute ${f.spot} animate-float`} style={{ animationDelay: f.delay }}>
      <div className={`relative ${f.size}`}>
        <div className={`h-full w-full overflow-hidden rounded-full bg-gradient-to-br shadow-[0_12px_24px_-14px_rgba(15,35,90,0.45)] ring-[3px] ring-white/80 ${f.circle}`}>
          <Image src={f.photo.src} alt="" width={256} height={256} sizes="128px" className={`h-full w-full object-cover ${f.focus} pt-1`} />
        </div>
        <span className={`absolute ${f.card} flex w-max items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[13px] font-semibold leading-none text-foreground shadow-[0_8px_18px_-12px_rgba(15,35,90,0.45)] ring-1 ring-black/[0.05]`}>
          <f.icon className={`h-4 w-4 ${f.tone}`} aria-hidden="true" />{f.t}
        </span>
      </div>
    </div>
  );
}

/** One scrolling row, repeated so it always fills the screen. Hover pauses it. */
function Marquee({ items }: { items: Partner[] }) {
  const run = Array.from({ length: Math.max(1, Math.ceil(12 / items.length)) }, () => items).flat();
  return (
    <div aria-hidden="true" className="group relative mt-10 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <ul className="flex w-max animate-marquee items-center gap-14 pr-14 group-hover:[animation-play-state:paused] md:gap-20 md:pr-20">
        {[...run, ...run].map((p, i) => (
          <li key={i} className="flex h-14 shrink-0 items-center">
            {p.logo
              ? <Image src={p.logo} alt="" width={180} height={56} className="h-10 w-auto object-contain opacity-70 grayscale transition duration-300 hover:opacity-100 hover:grayscale-0 md:h-12" />
              : <span className="whitespace-nowrap font-display text-2xl font-bold tracking-tight text-foreground/45 transition-colors duration-300 hover:text-foreground/80 md:text-[1.75rem]">{p.name}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Under the audience cards: partner logos once there are partners (lib/partners.ts); until then the leading
 * Indian IT companies students prepare for, by name, with a note that they are not affiliated.
 */
/** The hiring count shows under the names only from this many companies up. */
const MIN_HIRING_SHOWN = 10;

function CompanyStrip({ hiring }: { hiring: number }) {
  const partners = PARTNERS.length > 0;
  const items = partners ? PARTNERS : TOP_IT_COMPANIES.map((name) => ({ name }));
  return (
    <div className="mt-20 md:mt-24">
      {partners
        ? <h2 className="mx-auto max-w-3xl text-balance text-center text-2xl font-medium tracking-tight text-foreground/85 md:text-[2rem] md:leading-tight">Colleges and companies growing with <em className={displayItalic.className}>Talentsphere.</em></h2>
        : <h2 className="mx-auto max-w-3xl text-balance text-center text-2xl font-medium tracking-tight text-foreground/85 md:text-[2rem] md:leading-tight">Build the skills <em className={displayItalic.className}>India’s top IT companies</em> hire for.</h2>}
      <p className="sr-only">{items.map((p) => p.name).join(", ")}</p>
      <Marquee items={items} />
      {hiring >= MIN_HIRING_SHOWN && (
        <p className="mt-8 text-center font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground md:text-sm">
          + <span className="font-bold text-brand-teal">{hiring.toLocaleString("en-IN")}</span> {hiring === 1 ? "company" : "companies"} hiring on Talentsphere today
        </p>
      )}
      {!partners && <p className={`${hiring >= MIN_HIRING_SHOWN ? "mt-3 text-[10px] opacity-80 md:text-[11px]" : "mt-8 text-[11px] md:text-xs"} text-balance text-center font-mono uppercase tracking-[0.18em] text-muted-foreground`}>Company names belong to their owners<span className="hidden sm:inline"> · </span><br className="sm:hidden" /><span className="text-brand-teal">Not affiliated with Talentsphere</span></p>}
    </div>
  );
}

/** Home page hero: headline among floating people, the three audiences, then partner logos. */
export function Hero({ s, hiring = 0, first }: { s: LandingSections["home"]; hiring?: number; first: boolean }) {
  return (
    <div id="home" className={`relative isolate overflow-hidden bg-[linear-gradient(180deg,#eaf1ff_0%,#f3f7ff_40%,#f6f8fc_75%,hsl(var(--tint))_100%)] ${first ? "-mt-[4.75rem] pt-[4.75rem] lg:-mt-[6.5rem] lg:pt-[6.5rem]" : "scroll-mt-20"}`}>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(50%_32%_at_12%_10%,rgba(59,108,240,0.14),transparent_70%),radial-gradient(45%_30%_at_90%_12%,rgba(2,150,130,0.14),transparent_70%),radial-gradient(40%_22%_at_50%_62%,rgba(236,72,153,0.08),transparent_70%)]" />
      <div aria-hidden="true" className="dot-grid absolute inset-x-0 top-0 -z-10 h-[720px] [mask-image:radial-gradient(60%_60%_at_50%_30%,black,transparent)]" />

      <section className={`${WRAP} pb-14 pt-10 md:pb-16 md:pt-14`}>
        {/* Headline among floating people */}
        <div className="relative mx-auto max-w-[1120px] xl:pb-14 xl:pt-20">
          <div aria-hidden="true" className="hidden xl:block">
            {FLOATERS.map((f) => <Floater key={f.t} f={f} />)}
          </div>

          <div className="relative mx-auto flex flex-col items-center text-center">
            {/* Two lines at every width: the size follows the screen on phones */}
            <h1 className="animate-rise text-balance font-display text-[min(8vw,2.5rem)] font-semibold leading-[1.25] tracking-tight sm:text-[2.75rem] md:text-[3.5rem] lg:text-[4rem]">
              <span className="block">
                {s.title}{s.highlight && <> <span className="inline-block whitespace-nowrap rounded-full bg-gradient-to-r from-brand-teal to-teal-600 px-[0.4em] pb-[0.08em] leading-[1.15] text-white">{s.highlight}</span></>}
              </span>
              {s.titleEnd && <> <span className="block">{s.titleEnd}</span></>}
            </h1>
            {s.text && <p className="mt-6 max-w-[540px] animate-rise text-balance text-lg text-muted-foreground [animation-delay:80ms] md:text-xl">{s.text}</p>}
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
              {/* Pushed to the bottom of the space above the panel, so the buttons line up across a row of cards */}
              {c.button && c.href && (
                <div className="mt-auto pt-6">
                  <Link href={c.href} className={`group inline-flex h-12 w-fit items-center gap-3 rounded-full pl-6 pr-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${c.cta}`}>
                    {c.button}
                    <span aria-hidden="true" className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform group-hover:rotate-45 ${c.ctaDot}`}><ArrowUpRight className="h-4 w-4" /></span>
                  </Link>
                </div>
              )}

              {/* A glimpse of the product, bleeding off the bottom edge */}
              <div aria-hidden="true" className={`pt-9 ${c.button && c.href ? "" : "mt-auto"}`}>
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

        <CompanyStrip hiring={hiring} />
      </section>
    </div>
  );
}
