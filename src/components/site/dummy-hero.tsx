import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, GraduationCap, Landmark } from "lucide-react";
import { SITE_IMAGES } from "@/lib/site-images";
import { PARTNERS, TOP_IT_COMPANIES, type Partner } from "@/lib/partners";
import { displayItalic } from "./fonts";
import { WRAP } from "./marketing";
import { LogoMark } from "@/components/brand/logo";

/** The hero's words on /dummy, written here rather than in Content & CMS while the design is tried out. */
const HERO_TEXT = {
  eyebrow: "Connecting Talent. Enabling Careers.",
  title: "Where Talent Meets Opportunity",
  text: "One connected platform empowering students to build careers, colleges to drive placements, and employers to discover the right talent.",
};

/**
 * The three sides of the ecosystem around the brand mark, placed on a square: x, y are the centre and size the width,
 * all as a percentage of the square. Each one is joined to the centre by a line, bent a little by its control point.
 */
const NODES: { photo: { src: string }; focus: string; x: number; y: number; size: number; bend: [number, number]; icon: LucideIcon; badge: string; badgeSpot: string; delay: string }[] = [
  { photo: SITE_IMAGES.hero, focus: "50% 30%", x: 23, y: 22, size: 37, bend: [40, 28], icon: GraduationCap, badge: "bg-[#13204a] text-teal-300", badgeSpot: "left-[4%] top-[4%]", delay: "0s" },
  { photo: SITE_IMAGES.corporateTeam, focus: "55% 40%", x: 82, y: 50, size: 32, bend: [66, 40], icon: BriefcaseBusiness, badge: "bg-emerald-400 text-emerald-950", badgeSpot: "right-[2%] top-[2%]", delay: "0.8s" },
  { photo: SITE_IMAGES.lecture, focus: "50% 50%", x: 28, y: 80, size: 32, bend: [34, 62], icon: Landmark, badge: "bg-teal-700 text-white", badgeSpot: "bottom-[2%] left-[2%]", delay: "1.6s" },
];

/**
 * Students, colleges and employers joined through Talentsphere, with no words: a photo for each around the brand
 * mark, lines running between them, and two small cards (a match, people joining) floating in the gaps.
 */
function EcosystemPicture() {
  return (
    <div role="img" aria-label="Students, colleges and employers connected through Talentsphere" className="relative mx-auto aspect-square w-full max-w-[600px] animate-rise [animation-delay:160ms]">
      {/* Soft light behind it all, and two slowly turning orbits */}
      <div aria-hidden="true" className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.24),rgba(59,108,240,0.12)_45%,transparent_70%)] blur-2xl" />
      <div aria-hidden="true" className="absolute inset-[12%] rounded-full border border-dashed border-primary/15 motion-safe:animate-[spin_90s_linear_infinite]">
        <span className="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-teal shadow-[0_0_12px_2px_rgba(45,212,191,0.6)]" />
      </div>
      <div aria-hidden="true" className="absolute inset-[29%] rounded-full border border-brand-teal/20 motion-safe:animate-[spin_60s_linear_infinite_reverse]">
        <span className="absolute bottom-0 left-1/2 h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-[#3b6cf0] shadow-[0_0_10px_2px_rgba(59,108,240,0.5)]" />
      </div>

      {/* The lines from the centre to each side: a faint track, and dashes running along it */}
      <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id="eco-line" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#14b8a6" />
            <stop offset="100%" stopColor="#3b6cf0" />
          </linearGradient>
        </defs>
        {NODES.map((n, i) => {
          const d = `M50 50 Q${n.bend[0]} ${n.bend[1]} ${n.x} ${n.y}`;
          return (
            <g key={i}>
              <path d={d} fill="none" stroke="url(#eco-line)" strokeOpacity={0.35} strokeWidth={7} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
              <path d={d} fill="none" stroke="url(#eco-line)" strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeDasharray="4 8" className="animate-flow" />
            </g>
          );
        })}
      </svg>

      {/* The brand mark in a glass ball at the centre */}
      <div aria-hidden="true" className="absolute left-1/2 top-1/2 w-[20%] -translate-x-1/2 -translate-y-1/2">
        <div className="flex aspect-square items-center justify-center rounded-full bg-[radial-gradient(circle_at_32%_26%,#ffffff_0%,#effcf9_45%,#c7f0e6_100%)] shadow-[0_0_0_10px_rgba(255,255,255,0.5),0_0_70px_14px_rgba(45,212,191,0.35),inset_0_-10px_24px_rgba(13,148,136,0.18)] ring-1 ring-white">
          <LogoMark className="h-auto w-[58%]" />
        </div>
      </div>

      {/* Students, employers, colleges */}
      {NODES.map((n, i) => (
        <div key={i} aria-hidden="true" className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${n.x}%`, top: `${n.y}%`, width: `${n.size}%` }}>
          <div className="relative animate-float" style={{ animationDelay: n.delay }}>
            <div className="aspect-square rounded-full bg-white/70 p-[5%] shadow-[0_30px_60px_-28px_rgba(15,35,90,0.5)] ring-1 ring-white backdrop-blur">
              <div className="relative h-full w-full overflow-hidden rounded-full">
                <Image src={n.photo.src} alt="" fill priority={i === 0} sizes="(min-width: 1024px) 240px, 40vw" style={{ objectPosition: n.focus }} className="object-cover" />
              </div>
            </div>
            <span className={`absolute ${n.badgeSpot} flex h-9 w-9 items-center justify-center rounded-full shadow-[0_10px_20px_-10px_rgba(15,35,90,0.6)] ring-[3px] ring-white sm:h-11 sm:w-11 ${n.badge}`}>
              <n.icon className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
          </div>
        </div>
      ))}

      {/* A match: a tick and two lines standing for a profile (wide enough screens only) */}
      <div aria-hidden="true" className="absolute left-[56%] top-[13%] hidden animate-float sm:block" style={{ animationDelay: "0.4s" }}>
        <div className="flex items-center gap-2.5 rounded-2xl bg-white/90 py-2.5 pl-2.5 pr-4 shadow-[0_18px_36px_-18px_rgba(15,35,90,0.45)] ring-1 ring-black/[0.04] backdrop-blur">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white"><BadgeCheck className="h-4 w-4" /></span>
          <span className="flex flex-col gap-1.5"><span className="h-1.5 w-16 rounded-full bg-foreground/15" /><span className="h-1.5 w-10 rounded-full bg-brand-teal/40" /></span>
        </div>
      </div>

      {/* People joining: three faces and a plus */}
      <div aria-hidden="true" className="absolute bottom-[10%] right-[6%] hidden animate-float sm:block" style={{ animationDelay: "1.2s" }}>
        <div className="flex items-center rounded-full bg-white/90 p-1.5 pr-2 shadow-[0_18px_36px_-18px_rgba(15,35,90,0.45)] ring-1 ring-black/[0.04] backdrop-blur">
          {[SITE_IMAGES.heroStudent, SITE_IMAGES.heroGraduate, SITE_IMAGES.sectorBanking].map((p, i) => (
            <span key={i} className="-ml-2 h-9 w-9 overflow-hidden rounded-full bg-gradient-to-br from-sky-200 to-teal-200 ring-2 ring-white first:ml-0">
              <Image src={p.src} alt="" width={72} height={72} className="h-full w-full object-cover object-top" />
            </span>
          ))}
          <span className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full bg-brand-teal text-lg font-semibold leading-none text-white ring-2 ring-white">+</span>
        </div>
      </div>
    </div>
  );
}

/**
 * The three portals under the hero: a photo on the left, then who it is for, a line on what they get, their way in
 * and Log in. Written here, like the hero's words, while the design is tried out. Soft faded colours: mint for
 * students, light green for colleges, the brand's blue for corporates.
 */
const PORTALS: {
  type: "STUDENT" | "COLLEGE" | "COMPANY"; who: string; text: string;
  button: string; href: string; photo: { src: string; alt: string }; focus: string;
  shell: string; kicker: string; cta: string; login: string;
}[] = [
  {
    type: "STUDENT", who: "I’m Student",
    text: "Develop skills, find jobs and internships, and get career guidance.",
    button: "Explore Jobs", href: "/student/jobs", photo: SITE_IMAGES.studying, focus: "55% 30%",
    shell: "bg-[linear-gradient(135deg,#e4f5ef_0%,#eef9f5_55%,#f8fcfb_100%)] ring-[#cdebe0]",
    kicker: "text-[#2f7a60]",
    cta: "bg-[linear-gradient(135deg,#2f7d62,#3b9373)] hover:brightness-110 focus-visible:ring-[#2f7d62]",
    login: "border-[#2f7d62]/35 text-[#256a52] hover:border-[#2f7d62] focus-visible:ring-[#2f7d62]",
  },
  {
    type: "COLLEGE", who: "I’m College",
    text: "Manage campus placements and connect with employers.",
    button: "Register Institution", href: "/register?type=COLLEGE", photo: SITE_IMAGES.campus, focus: "60% 60%",
    shell: "bg-[linear-gradient(135deg,#ebf5e6_0%,#f2f9ee_55%,#fafdf8_100%)] ring-[#d8ebcf]",
    kicker: "text-[#2b6a4b]",
    cta: "bg-[linear-gradient(135deg,#21573f,#2d6e51)] hover:brightness-110 focus-visible:ring-[#21573f]",
    login: "border-[#21573f]/35 text-[#21573f] hover:border-[#21573f] focus-visible:ring-[#21573f]",
  },
  {
    type: "COMPANY", who: "I’m Corporate",
    text: "Find emerging talent and manage recruitment.",
    button: "Start Hiring", href: "/register?type=COMPANY", photo: SITE_IMAGES.interview, focus: "38% 40%",
    shell: "bg-[linear-gradient(135deg,#e8effd_0%,#f1f5fe_55%,#fafcff_100%)] ring-[#d6e1f7]",
    kicker: "text-brand-blue",
    cta: "bg-[linear-gradient(135deg,hsl(var(--brand-navy)),hsl(var(--brand-blue)))] hover:brightness-125 focus-visible:ring-brand-navy",
    login: "border-[hsl(var(--brand-blue)/0.3)] text-brand-navy hover:border-brand-blue focus-visible:ring-brand-blue",
  },
];

/** "Three Portals. One Ecosystem.": side-by-side cards, each with its way in (filled) above Log in (outlined). */
function Portals() {
  return (
    <div id="portals" className="mt-14 scroll-mt-24 lg:mt-20">
      <h2 className="animate-rise text-balance text-center font-display text-3xl font-semibold tracking-tight text-foreground [animation-delay:200ms] md:text-[2.6rem] md:leading-tight">Three Portals. One Ecosystem.</h2>
      <div className="mt-8 grid gap-5 md:mt-10 md:grid-cols-2 xl:grid-cols-3 xl:gap-6">
        {PORTALS.map((p, i) => (
          <article key={p.type} className={`flex animate-rise gap-4 rounded-[26px] p-3 shadow-[0_24px_48px_-34px_rgba(15,35,90,0.35)] ring-1 transition duration-300 hover:-translate-y-1 hover:shadow-[0_30px_56px_-32px_rgba(15,35,90,0.4)] sm:gap-5 ${i === 2 ? "md:col-span-2 xl:col-span-1" : ""} ${p.shell}`} style={{ animationDelay: `${260 + i * 80}ms` }}>
            {/* The photo with a rounded, bulging right side */}
            <div className="relative w-[43%] max-w-[240px] shrink-0 xl:w-[40%] overflow-hidden rounded-[20px] rounded-r-[48%_50%] bg-white/50 sm:min-h-[220px]">
              <Image src={p.photo.src} alt={p.photo.alt} fill sizes="(min-width: 1280px) 180px, 43vw" style={{ objectPosition: p.focus }} className="object-cover" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center py-4 pr-2">
              <h3 className={`font-display text-[1.6rem] font-bold leading-tight tracking-tight sm:text-[1.75rem] xl:text-[1.5rem] min-[1340px]:text-[1.65rem] ${p.kicker}`}>{p.who}</h3>
              <p className="mt-2 text-pretty text-[15px] leading-relaxed text-foreground/65">{p.text}</p>
              <div className="mt-5 grid w-full max-w-[220px] gap-2.5">
                <Link href={p.href} className={`group inline-flex h-11 items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-5 text-[13.5px] xl:px-4 font-semibold text-white shadow-[0_12px_22px_-14px_rgba(15,35,90,0.7)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${p.cta}`}>
                  {p.button}<ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link href={`/login?as=${p.type}`} className={`inline-flex h-11 items-center justify-center rounded-full border-[1.5px] bg-white/70 text-[13.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${p.login}`}>
                  Log in<span className="sr-only"> as a {p.who.replace("I’m ", "").toLowerCase()}</span>
                </Link>
              </div>
            </div>
          </article>
        ))}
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

/** The /dummy hero: words beside a picture of the ecosystem, then the three portals and the company names. */
export function DummyHero({ hiring = 0, first }: { hiring?: number; first: boolean }) {
  return (
    <div id="home" className={`relative isolate overflow-hidden bg-[linear-gradient(180deg,#eaf1ff_0%,#f3f7ff_40%,#f6f8fc_75%,hsl(var(--tint))_100%)] ${first ? "scroll-mt-32" : "scroll-mt-20"}`}>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(50%_32%_at_12%_10%,rgba(59,108,240,0.14),transparent_70%),radial-gradient(45%_30%_at_90%_12%,rgba(2,150,130,0.14),transparent_70%),radial-gradient(40%_22%_at_50%_62%,rgba(236,72,153,0.08),transparent_70%)]" />
      <div aria-hidden="true" className="dot-grid absolute inset-x-0 top-0 -z-10 h-[720px] [mask-image:radial-gradient(60%_60%_at_50%_30%,black,transparent)]" />

      <section className={`${WRAP} pb-14 pt-10 md:pb-16 md:pt-14 lg:pt-12`}>
        {/* Words on the left, the ecosystem on the right; one above the other on phones and tablets */}
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-8 xl:grid-cols-[1.1fr_1fr] xl:gap-14">
          <div className="mx-auto max-w-[580px] text-center lg:mx-0 lg:max-w-none lg:text-left">
            <p className="inline-flex animate-rise items-center gap-2.5 rounded-full bg-white/75 px-4 py-2 text-sm font-semibold text-brand-teal xl:px-5 xl:py-2.5 xl:text-[15px] shadow-[0_8px_20px_-14px_rgba(15,35,90,0.4)] ring-1 ring-brand-teal/15 backdrop-blur">
              <span aria-hidden="true" className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-brand-teal/60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-teal" />
              </span>
              {HERO_TEXT.eyebrow}
            </p>
            {/* Two lines on computers: as large as the column allows, "Meets Opportunity" being 8.8 times the font size wide */}
            <h1 className="mt-6 animate-rise text-balance font-display text-[2.6rem] font-semibold leading-[1.06] tracking-tight text-foreground [animation-delay:60ms] sm:text-5xl md:text-[3.5rem] lg:text-[calc(5.4vw-4px)] xl:mt-7 xl:text-[4.25rem] min-[1400px]:text-[4.5rem]">
              {HERO_TEXT.title}
            </h1>
            <p className="mt-6 max-w-[620px] animate-rise text-pretty text-lg leading-relaxed text-muted-foreground [animation-delay:120ms] md:text-xl lg:mx-0 xl:mt-8 xl:text-[1.4rem] xl:leading-[1.6]">{HERO_TEXT.text}</p>
          </div>

          <EcosystemPicture />
        </div>

        <Portals />

        <CompanyStrip hiring={hiring} />
      </section>
    </div>
  );
}
