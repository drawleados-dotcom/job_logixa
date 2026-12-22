import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, BriefcaseBusiness, Check, GraduationCap, Landmark } from "lucide-react";
import { SITE_IMAGES } from "@/lib/site-images";
import { LogoMark } from "@/components/brand/logo";
import { WRAP } from "./marketing";
import { CompanyStrip } from "./hero";

/**
 * The /home-demo version of the top of the home page: a split hero (headline on the left, the three audiences
 * linked to Talentsphere on the right), then one portal card per audience with its own sign-in and sign-up,
 * the companies marquee, and "Why Talentsphere" (what each audience gets).
 *
 * Reading order, strongest first: the headline, the supporting line, the calls to action; in the cards, who
 * it is for ("I am a Student"), what they get, then Register (filled) beside Log in (outlined).
 */

type Photo = { src: string; alt: string };

/**
 * The illustration is drawn on a 500 × 400 grid: the SVG lines use its units, the scenes, labels and hub sit at
 * the same spots in percent (x / 5, y / 4), so everything stays aligned at every size.
 *
 * Each scene is a cut-out on a round platform: students top left, employers on the right, the college bottom
 * left. Its label sits on the platform's front edge, where its line to the hub (226, 214) starts.
 */
const SCENES: { image: { src: string; width: number; height: number }; box: string; sizes: string }[] = [
  { image: SITE_IMAGES.ecoStudents, box: "left-0 top-0 w-[46%]", sizes: "(min-width: 640px) 280px, 48vw" },
  { image: SITE_IMAGES.ecoEmployers, box: "left-[52.4%] top-[21%] w-[47.6%]", sizes: "(min-width: 640px) 280px, 48vw" },
  { image: SITE_IMAGES.ecoCollege, box: "left-0 top-[70.5%] w-[54%]", sizes: "(min-width: 640px) 320px, 54vw" },
];
/** Where each label's line starts (its joint), and which side of the joint the label sits on. */
const LABELS: { label: string; icon: LucideIcon; tone: string; at: [number, number]; side: "left" | "right" }[] = [
  { label: "Students", icon: GraduationCap, tone: "text-sky-600", at: [120, 150], side: "left" },
  { label: "Employers", icon: BriefcaseBusiness, tone: "text-emerald-600", at: [335, 244], side: "right" },
  { label: "Colleges", icon: Landmark, tone: "text-teal-600", at: [250, 380], side: "left" },
];
/** From each joint to the hub's edge, and the two outer arcs between the scenes (they tuck under the scenes). */
const SPOKES = ["M120 150 Q170 170 194 190", "M335 244 Q292 244 262 228", "M250 380 Q262 300 226 254"];
const ARCS = ["M228 132 Q296 36 350 88", "M268 372 Q446 396 462 250"];

function Ecosystem() {
  return (
    <div aria-hidden="true" className="relative mx-auto aspect-[5/4] w-full max-w-[580px]">
      <svg viewBox="0 0 500 400" className="absolute inset-0 h-full w-full overflow-visible" fill="none">
        <defs>
          <linearGradient id="eco-line" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="hsl(var(--brand-teal))" stopOpacity="0.25" />
            <stop offset="1" stopColor="#2dd4bf" />
          </linearGradient>
        </defs>
        {ARCS.map((d) => <path key={d} d={d} stroke="hsl(var(--brand-teal))" strokeOpacity="0.28" strokeWidth="1.5" />)}
        {SPOKES.map((d) => (
          <g key={d}>
            <path d={d} stroke="url(#eco-line)" strokeWidth="6" strokeOpacity="0.25" strokeLinecap="round" />
            <path d={d} stroke="url(#eco-line)" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 8" className="animate-flow" />
          </g>
        ))}
      </svg>

      {/* The scenes, each with a soft shadow under its platform */}
      {SCENES.map(({ image, box, sizes }) => (
        <div key={image.src} className={`absolute isolate ${box}`}>
          <div className="absolute inset-x-[6%] -bottom-[5%] -z-10 h-[16%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(15,35,90,0.22),transparent)] blur-md" />
          <Image src={image.src} alt="" width={image.width} height={image.height} sizes={sizes} priority className="h-auto w-full drop-shadow-[0_18px_22px_rgba(15,35,90,0.12)]" />
        </div>
      ))}

      {/* The hub: Talentsphere, where the three meet; a glass sphere with a slowly turning orbit */}
      <div className="absolute left-[37.2%] top-[43.5%] aspect-square w-[16%]">
        <div className="absolute -inset-[55%] rounded-full bg-[radial-gradient(closest-side,rgba(45,212,191,0.32),transparent)]" />
        <div className="absolute -inset-[22%] animate-[spin_36s_linear_infinite] rounded-full border border-dashed border-brand-teal/40 motion-reduce:animate-none" />
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_32%_28%,#ffffff_0%,#eafcf8_38%,#b4efe3_72%,#6fd8c6_100%)] shadow-[0_22px_44px_-14px_rgba(2,149,131,0.65),inset_0_-10px_18px_rgba(2,149,131,0.28),inset_0_6px_12px_rgba(255,255,255,0.95)] ring-[3px] ring-white/90">
          <span className="absolute left-[16%] top-[10%] h-[24%] w-[42%] -rotate-[24deg] rounded-full bg-white/75 blur-[3px]" />
          <LogoMark className="relative h-auto w-[56%]" />
        </div>
      </div>

      {/* Each label on its platform's front edge, beside the joint where its line starts */}
      {LABELS.map(({ label, icon: Icon, tone, at: [x, y], side }) => (
        <div key={label} className="absolute z-20" style={{ left: `${x / 5}%`, top: `${y / 4}%` }}>
          <span className={`absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white py-1.5 text-xs font-semibold leading-none text-brand-navy shadow-[0_10px_22px_-12px_rgba(15,35,90,0.55)] ring-1 ring-brand-teal/25 sm:py-2 sm:text-sm ${side === "left" ? "right-[-3px] pl-3 pr-5 sm:pl-3.5" : "left-[-3px] pl-5 pr-3 sm:pr-3.5"}`}>
            <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${tone}`} />{label}
          </span>
        </div>
      ))}

      {/* The joints, on top of everything */}
      <svg viewBox="0 0 500 400" className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible">
        {LABELS.map(({ at: [x, y] }) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="10" fill="#2dd4bf" fillOpacity="0.22" />
            <circle cx={x} cy={y} r="5.5" fill="hsl(var(--brand-teal))" stroke="#fff" strokeWidth="2.5" />
          </g>
        ))}
      </svg>
    </div>
  );
}

const PORTALS: { type: "STUDENT" | "COLLEGE" | "COMPANY"; who: string; kicker: string; text: string; icon: LucideIcon; photo: Photo; focus: string; shell: string; tile: string; kickerTone: string }[] = [
  {
    type: "STUDENT", who: "I am a Student", kicker: "Student portal", icon: GraduationCap, photo: SITE_IMAGES.studying, focus: "50% 45%",
    text: "Find jobs, internships, and career guidance.",
    shell: "bg-[linear-gradient(160deg,#e8f4ff_0%,#f3f9ff_60%,#ffffff_100%)] ring-sky-200/70", tile: "bg-sky-100 text-sky-700", kickerTone: "text-sky-700",
  },
  {
    type: "COLLEGE", who: "I am a College", kicker: "College portal", icon: Landmark, photo: SITE_IMAGES.classroom, focus: "50% 50%",
    text: "Manage campus placements and connect with employers.",
    shell: "bg-[linear-gradient(160deg,#e3f8f3_0%,#f1fbf8_60%,#ffffff_100%)] ring-teal-200/70", tile: "bg-teal-100 text-teal-700", kickerTone: "text-teal-700",
  },
  {
    type: "COMPANY", who: "I am an Employer", kicker: "Employer portal", icon: BriefcaseBusiness, photo: SITE_IMAGES.handshake, focus: "50% 40%",
    text: "Find emerging talent and manage recruitment.",
    shell: "bg-[linear-gradient(160deg,#eaf8e8_0%,#f4fbf2_60%,#ffffff_100%)] ring-emerald-200/70", tile: "bg-emerald-100 text-emerald-700", kickerTone: "text-emerald-700",
  },
];

function Portals({ hiring }: { hiring: number }) {
  return (
    <section id="portals" aria-labelledby="portals-title" className="scroll-mt-24 bg-card py-16 md:py-20">
      <div className={WRAP}>
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="portals-title" className="text-balance font-display text-3xl font-bold tracking-tight text-brand-navy md:text-[2.75rem] md:leading-tight">Three Portals. One Ecosystem.</h2>
          <p className="mt-3 text-muted-foreground md:text-lg">Choose who you are to sign in or create your account.</p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3 lg:gap-6">
          {PORTALS.map((p, i) => (
            <article key={p.type} className={`group flex animate-rise flex-col rounded-[24px] p-6 ring-1 transition-shadow duration-300 hover:shadow-[0_24px_48px_-28px_rgba(15,35,90,0.35)] md:p-7 ${p.shell}`} style={{ animationDelay: `${i * 80}ms` }}>
              {/* Decorative: the heading below already says who the card is for */}
              <div className="relative -mx-2 -mt-2 aspect-[16/10] overflow-hidden rounded-[18px] bg-white shadow-[0_18px_36px_-24px_rgba(15,35,90,0.45)] ring-1 ring-black/5 md:-mx-3 md:-mt-3">
                <Image src={p.photo.src} alt="" fill sizes="(min-width: 1280px) 400px, (min-width: 768px) 33vw, 100vw" style={{ objectPosition: p.focus }} className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
              </div>
              <div className="mt-6 flex items-center gap-3">
                <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${p.tile}`}><p.icon className="h-6 w-6" /></span>
                <p className={`text-xs font-bold uppercase tracking-[0.16em] ${p.kickerTone}`}>{p.kicker}</p>
              </div>
              <h3 className="mt-6 font-display text-2xl font-bold tracking-tight text-brand-navy md:text-[1.75rem]">{p.who}</h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">{p.text}</p>
              {/* At the bottom of every card, so the buttons line up across the row */}
              <div className="mt-auto grid grid-cols-2 gap-3 pt-7">
                <Link href={`/login?as=${p.type}`} className="inline-flex h-12 items-center justify-center rounded-xl border-[1.5px] border-brand-navy/25 bg-white text-[15px] font-semibold text-brand-navy transition-colors hover:border-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2">
                  Log in<span className="sr-only"> to the {p.kicker.toLowerCase()}</span>
                </Link>
                <Link href={`/register?type=${p.type}`} className="inline-flex h-12 items-center justify-center rounded-xl bg-brand-navy text-[15px] font-semibold text-white transition-colors hover:bg-brand-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2">
                  Register<span className="sr-only"> for the {p.kicker.toLowerCase()}</span>
                </Link>
              </div>
            </article>
          ))}
        </div>

        {/* The companies marquee, shared with the home page's hero */}
        <CompanyStrip hiring={hiring} className="mt-16 md:mt-20" />
      </div>
    </section>
  );
}

/** Why Talentsphere: one card per audience, what each gets, and a link to its page. */
const EMPOWER: { title: string; tagline: [string, string]; points: string[]; button: string; href: string; icon: LucideIcon; panel: string; glow: string; tone: string }[] = [
  {
    title: "For Students", tagline: ["Build Skills. Discover Opportunities.", "Launch Your Career."], icon: GraduationCap,
    points: ["Jobs and internships", "AI Career Copilot", "Career Readiness Score", "Resume building and optimization", "Skill gap analysis", "Application and interview tracking"],
    button: "Explore Student Portal", href: "/for-students",
    panel: "bg-[linear-gradient(160deg,#e3f1ff_0%,#eef7ff_100%)]", glow: "bg-sky-300/40", tone: "text-sky-700",
  },
  {
    title: "For Colleges", tagline: ["Empower Students.", "Accelerate Placements."], icon: Landmark,
    points: ["Student placement management", "Employer and campus-drive connections", "College Placement Health Score", "AI Placement Copilot", "Placement analytics", "Student career readiness monitoring"],
    button: "Explore College Solutions", href: "/for-colleges",
    panel: "bg-[linear-gradient(160deg,#ddf6f0_0%,#ecfaf6_100%)]", glow: "bg-teal-300/40", tone: "text-teal-700",
  },
  {
    title: "For Employers", tagline: ["Discover Talent. Simplify Hiring.", "Build Stronger Teams."], icon: BriefcaseBusiness,
    points: ["Job and internship posting", "AI-assisted candidate matching", "Campus recruitment", "Recruitment Health Score", "Hiring Bottleneck Detector", "Recruitment pipeline analytics"],
    button: "Explore Employer Solutions", href: "/for-employers",
    panel: "bg-[linear-gradient(160deg,#e6f7e4_0%,#f1fbef_100%)]", glow: "bg-emerald-300/40", tone: "text-emerald-700",
  },
];

/** Under the companies marquee; its id is the website menu's "Ecosystem" link. */
function Empower() {
  return (
    <section id="who" aria-labelledby="who-title" className="relative isolate scroll-mt-24 overflow-hidden bg-[linear-gradient(180deg,#ffffff_0%,#f3f8ff_35%,#eefaf7_100%)] py-16 md:py-24">
      {/* Soft layered glow at the top right: a wide teal haze, a brighter mint core, a faint sky edge */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-48 -top-48 -z-10 h-[34rem] w-[34rem] rounded-full bg-teal-200/50 blur-[90px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 -z-10 h-[20rem] w-[20rem] rounded-full bg-emerald-100/80 blur-[60px]" />
      <div aria-hidden="true" className="pointer-events-none absolute right-24 top-16 -z-10 h-[14rem] w-[14rem] rounded-full bg-sky-200/40 blur-[70px]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(40%_30%_at_8%_70%,rgba(59,108,240,0.08),transparent_70%)]" />
      <div className={WRAP}>
        <div className="mx-auto max-w-3xl text-center lg:max-w-none">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-brand-teal">Why Talentsphere</p>
          {/* One line from laptops up: the size follows the screen's width so it always fits */}
          <h2 id="who-title" className="mt-4 text-balance font-display text-3xl font-bold tracking-tight text-brand-navy md:text-[2.75rem] md:leading-tight lg:whitespace-nowrap lg:text-[length:min(3.5vw,2.75rem)]">One Platform. Endless Career Possibilities.</h2>
          <p className="mt-3 text-muted-foreground md:text-lg">Everything students, colleges and employers need to move forward, together.</p>
        </div>

        <div className="mx-auto mt-12 grid max-w-xl gap-6 lg:max-w-none lg:grid-cols-3">
          {EMPOWER.map((a) => (
            <article key={a.title} className="group flex flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_24px_48px_-32px_rgba(15,35,90,0.35)] ring-1 ring-black/[0.05] transition-shadow duration-300 hover:shadow-[0_28px_56px_-28px_rgba(15,35,90,0.4)]">
              {/* Decorative: the heading below says who the card is for */}
              <div aria-hidden="true" className={`relative isolate flex h-48 items-center justify-center overflow-hidden md:h-56 ${a.panel}`}>
                <div className="dot-grid absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(60%_70%_at_50%_50%,black,transparent)]" />
                <div className={`absolute h-40 w-40 rounded-full blur-2xl ${a.glow}`} />
                <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-white shadow-[0_18px_36px_-16px_rgba(15,35,90,0.45)] ring-8 ring-white/60 transition-transform duration-500 ease-out group-hover:scale-105 md:h-32 md:w-32">
                  <a.icon className={`h-14 w-14 md:h-16 md:w-16 ${a.tone}`} strokeWidth={1.6} />
                </div>
              </div>

              <div className="flex flex-1 flex-col px-6 pb-7 pt-7 md:px-8">
                <h3 className="text-center font-display text-2xl font-bold tracking-tight text-brand-navy md:text-[1.75rem]">{a.title}</h3>
                <p className="mt-3 text-center text-[15px] font-semibold leading-snug text-brand-teal">
                  <span className="block">{a.tagline[0]}</span><span className="block">{a.tagline[1]}</span>
                </p>
                <hr className="my-6 border-border" />
                <ul className="space-y-3.5">
                  {a.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-3 text-[15px] leading-snug text-foreground/80">
                      <span aria-hidden="true" className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
                      {pt}
                    </li>
                  ))}
                </ul>
                {/* At the bottom of every card, so the buttons line up across the row */}
                <div className="mt-auto pt-8">
                  <Link href={a.href} className="group/btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-navy text-[15px] font-semibold text-white transition-colors hover:bg-brand-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2">
                    {a.button}<ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function EcosystemHero({ hiring = 0 }: { hiring?: number }) {
  return (
    <>
      <div id="home" className="relative isolate scroll-mt-32 overflow-hidden bg-[linear-gradient(180deg,#eaf1ff_0%,#f1f7ff_45%,#eefaf7_100%)]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(45%_40%_at_8%_15%,rgba(59,108,240,0.14),transparent_70%),radial-gradient(45%_45%_at_80%_45%,rgba(2,150,130,0.16),transparent_70%)]" />
        <div aria-hidden="true" className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(55%_70%_at_75%_45%,black,transparent)]" />

        <section className={`${WRAP} grid items-center gap-12 pb-16 pt-12 md:pb-20 md:pt-16 lg:grid-cols-[1.1fr_1fr] lg:gap-8 lg:pb-24`}>
          <div className="animate-rise">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-brand-teal">Connecting Talent. Enabling Careers.</p>
            {/* Two lines from tablets up: "Where Talent Meets" is about 12.4em wide, so the size follows the
                column's width (the whole screen below lg, about half of it beside the picture) */}
            <h1 className="mt-5 font-display text-[2.5rem] font-extrabold leading-[1.08] tracking-tight text-brand-navy sm:text-[length:min(7.4vw,3.75rem)] lg:text-[length:min(3.8vw,3.25rem)]">
              <span className="block sm:whitespace-nowrap">Where Talent Meets</span>
              <span className="block">Opportunity</span>
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-foreground/70 md:text-xl md:leading-relaxed">
              One connected platform empowering students to build careers, colleges to drive placements, and employers to discover the right talent.
            </p>
            {/* Same look as the portal cards' buttons: filled navy first, outlined second. Get started leads to the
                portal cards, where visitors choose who they are before signing up. */}
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="#portals" className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-navy px-7 text-[15px] font-semibold text-white shadow-[0_14px_28px_-14px_rgba(15,35,90,0.6)] transition-colors hover:bg-brand-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2">
                Get Started<ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/jobs" className="inline-flex h-12 items-center justify-center rounded-xl border-[1.5px] border-brand-navy/25 bg-white px-7 text-[15px] font-semibold text-brand-navy transition-colors hover:border-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2">
                Browse Jobs
              </Link>
            </div>
          </div>

          {/* Decorative: the same three audiences are named in the text and the cards below */}
          <div className="hidden animate-rise [animation-delay:120ms] sm:block">
            <Ecosystem />
          </div>
        </section>
      </div>
      <Portals hiring={hiring} />
      <Empower />
    </>
  );
}
