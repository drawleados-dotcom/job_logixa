import Image from "next/image";
import Link from "next/link";
import type { ReactElement } from "react";
import { PARTNERS, TOP_IT_COMPANIES, type Partner } from "@/lib/partners";
import { displayItalic } from "./fonts";
import { WRAP } from "./marketing";

/** The hero's words on /dummy, written here rather than in Content & CMS while the design is tried out. */
const HERO_TEXT = {
  eyebrow: "Connecting Talent. Enabling Careers.",
  title: "Where Talent Meets Opportunity",
  text: "One platform for students to launch careers, colleges to manage placements, and employers to hire emerging talent.",
};

/**
 * The whole hero band as in the reference, its words painted out (they are written over it here): light blue,
 * with students, colleges and employers on their platforms on the right, joined through a glass sphere.
 * The illustration starts at `artFrom` of its width; phones show only that part, under the words.
 */
const HERO_ART = { src: "/images/site/dummy-hero-band.webp", width: 2140, height: 773, artFrom: 0.385 };

/** The portal icons, filled, in each card's own colour. */
function StudentIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path fill="currentColor" d="M16 5 1.5 12 16 19l11.5-5.55V21h2v-8.55L30.5 12 16 5Z" />
      <path fill="currentColor" d="M7 16.4v5.1c0 2.1 4 4.5 9 4.5s9-2.4 9-4.5v-5.1l-9 4.35-9-4.35Z" />
      <rect x="26.6" y="20.4" width="3.8" height="4.6" rx="1.1" fill="currentColor" />
    </svg>
  );
}
function CollegeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path fill="currentColor" d="M16 3 3 9.2V12h26V9.2L16 3Zm0 3.3a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4Z" />
      <path fill="currentColor" d="M5.5 14h3.2v10H5.5zM11.4 14h3.2v10h-3.2zM17.4 14h3.2v10h-3.2zM23.3 14h3.2v10h-3.2zM4 25.5h24V28H4zM2.5 28.8h27V31h-27z" />
    </svg>
  );
}
function EmployerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path fill="currentColor" d="M12.5 4h7a2.5 2.5 0 0 1 2.5 2.5V8h5.5A2.5 2.5 0 0 1 30 10.5V16H2v-5.5A2.5 2.5 0 0 1 4.5 8H10V6.5A2.5 2.5 0 0 1 12.5 4Zm0 2.4V8h7V6.4h-7Z" />
      <path fill="currentColor" d="M2 17.6h11.5V20a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-2.4H30v8.9A2.5 2.5 0 0 1 27.5 29h-23A2.5 2.5 0 0 1 2 26.5v-8.9Z" />
    </svg>
  );
}

/**
 * The three portals under the hero: who it is for, a line on what they get, then Log in and Register side by side.
 * Written here, like the hero's words, while the design is tried out. Soft colours: sky blue for students,
 * mint for colleges, light green for employers.
 */
const PORTALS: {
  type: "STUDENT" | "COLLEGE" | "COMPANY"; login: "student" | "college" | "company"; who: string; text: string;
  Icon: (p: { className?: string }) => ReactElement; shell: string; icon: string;
}[] = [
  {
    type: "STUDENT", login: "student", who: "For Students", Icon: StudentIcon,
    text: "Find jobs, internships, and career guidance.",
    shell: "bg-[linear-gradient(120deg,#dcedfb_0%,#e7f3fd_50%,#f0f7fe_100%)] ring-[#cfe4f6]",
    icon: "text-[#127a86]",
  },
  {
    type: "COLLEGE", login: "college", who: "For Colleges", Icon: CollegeIcon,
    text: "Manage campus placements and connect with employers.",
    shell: "bg-[linear-gradient(120deg,#dcf2ee_0%,#e6f6f3_50%,#f0faf8_100%)] ring-[#cbe9e2]",
    icon: "text-[#169a8b]",
  },
  {
    type: "COMPANY", login: "company", who: "For Employers", Icon: EmployerIcon,
    text: "Find emerging talent and manage recruitment.",
    shell: "bg-[linear-gradient(120deg,#e5f3df_0%,#edf7e9_50%,#f5fbf2_100%)] ring-[#d6ebcc]",
    icon: "text-[#2f9455]",
  },
];

/** The three calls to action under the hero's words: pill buttons in blue, green and purple, each with its icon and an arrow. */
const HERO_BUTTONS: { label: string; href: string; Icon: (p: { className?: string }) => ReactElement; shell: string }[] = [
  {
    label: "Join as Student", href: "/register?type=STUDENT", Icon: StudentIcon,
    shell: "bg-[linear-gradient(90deg,#1554d8_0%,#2f7cf6_100%)] shadow-[0_12px_24px_-14px_rgba(21,84,216,0.9)] focus-visible:ring-[#1554d8]",
  },
  {
    label: "Register Your College", href: "/register?type=COLLEGE", Icon: CollegeIcon,
    shell: "bg-[linear-gradient(90deg,#0f8a5f_0%,#22b07c_100%)] shadow-[0_12px_24px_-14px_rgba(15,138,95,0.9)] focus-visible:ring-[#0f8a5f]",
  },
  {
    label: "Hire Talent", href: "/register?type=COMPANY", Icon: EmployerIcon,
    shell: "bg-[linear-gradient(90deg,#6a2bd9_0%,#9147f0_100%)] shadow-[0_12px_24px_-14px_rgba(106,43,217,0.9)] focus-visible:ring-[#6a2bd9]",
  },
];

/**
 * Sized in em from one font size. On computers the band has the picture's fixed proportions, so the buttons scale
 * with the screen like the words above them: the first two (about 30.7em with their icons and padding) share a row
 * in the column (39vw less 55px), Hire Talent goes under them, and nothing spills past the band.
 */
function HeroButtons() {
  return (
    <div className="mt-7 flex flex-wrap gap-[0.7em] text-[15px] lg:mt-[2.2vw] lg:gap-[0.6em] lg:text-[length:min(15px,calc((39vw-55px)/32))]">
      {HERO_BUTTONS.map(({ label, href, Icon, shell }) => (
        <Link key={href} href={href} className={`group inline-flex h-[3.2em] items-center gap-[0.6em] rounded-full px-[1.2em] font-bold text-white transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${shell}`}>
          <Icon className="h-[1.3em] w-[1.3em] shrink-0" />
          {label}
          <svg viewBox="0 0 20 20" aria-hidden="true" className="h-[1em] w-[1em] shrink-0 transition-transform group-hover:translate-x-0.5">
            <path d="M3.5 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      ))}
    </div>
  );
}

/** "Three Portals. One Ecosystem.": side-by-side cards, each with Log in (outlined) beside Register (filled). */
function Portals() {
  return (
    <div id="portals" className="scroll-mt-24 pt-[50px]">
      <h2 className="animate-rise text-balance text-center font-display text-3xl font-bold tracking-tight text-[#0b1f4d] [animation-delay:200ms] md:text-[2.6rem] md:leading-tight">Three Portals. One Ecosystem.</h2>
      <div className="mt-8 grid gap-5 md:mt-10 md:grid-cols-2 xl:grid-cols-3 xl:gap-6">
        {PORTALS.map((p, i) => (
          <article key={p.type} className={`flex animate-rise flex-col rounded-[20px] p-6 shadow-[0_16px_36px_-30px_rgba(15,35,90,0.35)] ring-1 md:p-7 ${i === 2 ? "md:col-span-2 xl:col-span-1" : ""} ${p.shell}`} style={{ animationDelay: `${260 + i * 80}ms` }}>
            <div className="flex items-center gap-3.5">
              <p.Icon className={`h-9 w-9 shrink-0 ${p.icon}`} />
              <h3 className="font-display text-[1.4rem] font-bold leading-tight tracking-tight text-[#0b1f4d]">{p.who}</h3>
            </div>
            <p className="mt-4 text-pretty text-[16px] leading-relaxed text-[#1e2a3d]">{p.text}</p>
            {/* At the bottom of every card, so the buttons line up across the row */}
            <div className="mt-auto grid grid-cols-2 gap-3 pt-6">
              <Link href={`/login?as=${p.login}`} className="inline-flex h-12 items-center justify-center rounded-xl border-[1.5px] border-[#0b1f4d] bg-white text-[15px] font-bold text-[#0b1f4d] transition-colors hover:bg-[#0b1f4d]/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f4d] focus-visible:ring-offset-2">
                Log in<span className="sr-only"> as {p.who.replace("For ", "").toLowerCase().replace(/s$/, "")}</span>
              </Link>
              <Link href={`/register?type=${p.type}`} className="inline-flex h-12 items-center justify-center rounded-xl bg-[#0b1f4d] text-[15px] font-bold text-white shadow-[0_10px_20px_-12px_rgba(11,31,77,0.8)] transition hover:bg-[#13306e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f4d] focus-visible:ring-offset-2">
                Register<span className="sr-only"> as {p.who.replace("For ", "").toLowerCase().replace(/s$/, "")}</span>
              </Link>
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
    <div className="mt-[50px]">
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

/** The /dummy hero: words beside the illustration on a light blue band, then the three portals and the company names. */
export function DummyHero({ hiring = 0, first }: { hiring?: number; first: boolean }) {
  return (
    <div id="home" className={`relative isolate overflow-hidden bg-[linear-gradient(180deg,#eaf3fc_0%,#f3f7fd_30%,#f6f8fc_75%,hsl(var(--tint))_100%)] ${first ? "scroll-mt-32" : "scroll-mt-20"}`}>
      {/* The band: pale on the left, sky blue on the right, with a soft light across it, as in the illustration */}
      {/* Colours sampled from the reference: light blue at the left's top and bottom, a whiter streak through the middle behind the words */}
      {/* 30px above and below. On computers the picture keeps the reference's proportions between them, the words on
          the left over it; the 30px strips carry on its top and bottom edges' colours (sampled from it) */}
      <div className="relative isolate overflow-hidden bg-[linear-gradient(100deg,#e3f0fc_0%,#e1f0fc_32%,#cde9fb_56%,#b6e1fa_78%,#a1d8f8_100%)] lg:bg-[linear-gradient(90deg,#e6f0fb_0%,#e6f1fc_20%,#d2ebfc_35%,#c6e6f9_55%,#b8e2f8_75%,#9fdbfc_90%,#90d3f9_100%),linear-gradient(90deg,#def4f9_0%,#d0ebfa_25%,#bde2f6_45%,#b6e0f7_60%,#b4e1fa_85%,#aedffa_100%)] lg:bg-[length:100%_50%] lg:bg-no-repeat lg:py-[30px] lg:[background-position:top,bottom]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(172deg,transparent_6%,rgba(255,255,255,0.7)_30%,rgba(255,255,255,0.55)_50%,transparent_68%),linear-gradient(155deg,transparent_58%,rgba(255,255,255,0.22)_68%,transparent_76%,transparent_82%,rgba(255,255,255,0.16)_88%,transparent_94%)] lg:hidden" />
        <div className="relative lg:aspect-[2140/773]">
        <section className={`${WRAP} grid items-center gap-8 py-[30px] lg:h-full lg:grid-cols-[39fr_61fr] lg:gap-0 lg:pb-[3.2vw] lg:pt-0`}>
          {/* Arial throughout the hero's words: bold heading, regular description (set here too, so it holds wherever the hero is used) */}
          <div className="animate-rise lg:pr-4 [&_*]:![font-family:Arial,Helvetica,sans-serif]">
            {/* Colours taken from the reference illustration: teal eyebrow, deep navy heading, dark slate description */}
            <p className="text-lg font-bold text-[#1a7f7a] sm:text-xl lg:text-[1.7vw]">{HERO_TEXT.eyebrow}</p>
            {/* Sizes from the reference, in vw so they keep its proportions: "Where Talent Meets" (about 9 times the font size in Arial Bold) spans 35% of the band.
                Never wider than the column, which is 39% of the band less 55px of margins on computers, the screen less 34px on phones */}
            <h1 className="mt-6 text-[length:min(2.5rem,calc((100vw-34px)/9.25))] !font-bold leading-[1.06] [&_*]:!font-bold tracking-[-0.025em] text-[#0f1a3a] sm:text-[3.25rem] lg:mt-[2.3vw] lg:text-[length:min(3.85vw,calc((39vw-55px)/9.25))] lg:leading-[1.1]">
              <span className="block sm:whitespace-nowrap">Where Talent Meets</span>
              <span className="block">Opportunity</span>
            </h1>
            {/* Breaks after "careers," and "employers", as in the reference: 23.6em at most, and small enough that the 22.7em second line fits the column */}
            <p className="mt-5 max-w-[31rem] text-lg leading-relaxed text-[#2a2d40] lg:mt-[2.4vw] lg:max-w-[23.6em] lg:text-[length:min(1.6vw,calc((39vw-55px)/22.8))] lg:leading-[1.4]">{HERO_TEXT.text}</p>
            <HeroButtons />
          </div>

          {/* Decorative: the same three audiences are named in the words beside it and the cards below.
              Phones: the illustration's part of the picture, its edges faded into the band.
              Computers: the whole picture behind the words, its top and bottom edges faded into the strips */}
          <div className="animate-rise [animation-delay:120ms] [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent),linear-gradient(to_bottom,transparent,#000_6%,#000_94%,transparent)] lg:absolute lg:inset-0 lg:-z-10 lg:[animation-delay:0ms] lg:[mask-image:linear-gradient(to_bottom,transparent,#000_3%,#000_96%,transparent)]">
            <Image
              src={HERO_ART.src} alt="" width={HERO_ART.width} height={HERO_ART.height} priority
              sizes={`(min-width: 1024px) 100vw, ${Math.ceil(100 / (1 - HERO_ART.artFrom))}vw`}
              className="aspect-[1316/773] h-auto w-full object-cover object-right lg:aspect-auto lg:h-full"
            />
          </div>
        </section>
        </div>
      </div>

      <section className={`${WRAP} pb-[50px]`}>
        <Portals />

        <CompanyStrip hiring={hiring} />
      </section>
    </div>
  );
}
