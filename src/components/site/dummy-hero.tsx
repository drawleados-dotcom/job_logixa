import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Code, Compass, Landmark, Rocket, UsersRound } from "lucide-react";
import type { ReactElement } from "react";
import { SITE_IMAGES } from "@/lib/site-images";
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

/** A filled badge with a white tick, in the card's colour. */
function Tick({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path fill="currentColor" d="M12 1.5l2.6 1.9 3.2-.1 1 3 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3-3.2-.1L12 22.5l-2.6-1.9-3.2.1-1-3L2.6 15.8l1-3.1-1-3.1 2.6-1.9 1-3 3.2.1L12 1.5Z" />
      <path fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="m7.6 12.2 3 3 5.8-6" />
    </svg>
  );
}

/**
 * The three audiences under the hero, as in the reference: a white card each, a photo on the left, then an icon
 * beside who it is for, a bold line, three ticks and a link. All three in the logo's colours (PORTAL_COLOURS).
 * Written here, like the hero's words, while the design is tried out.
 */
const PORTALS: {
  key: string; who: string; line: [string, string?]; points: string[]; link: string; href: string;
  Icon: (p: { className?: string }) => ReactElement;
  photo: { src: string; cutout: boolean; focus: string; panel: string };
}[] = [
  {
    key: "students", who: "For Students", line: ["Your career journey starts here."], Icon: StudentIcon,
    points: ["Find jobs & internships", "Access industry training", "Get career guidance"],
    link: "Explore Opportunities", href: "/jobs",
    photo: { src: SITE_IMAGES.heroStudent.src, cutout: true, focus: "50% 0%", panel: "bg-[radial-gradient(90%_70%_at_30%_20%,#f4f7fb_0%,#e4ebf3_55%,#d5dee9_100%)]" },
  },
  {
    key: "colleges", who: "For Colleges", line: ["Empower your students", "with industry exposure."], Icon: CollegeIcon,
    points: ["Partner with corporates", "Manage student profiles", "Enhance placements"],
    link: "Register Your College", href: "/register?type=COLLEGE",
    photo: { src: SITE_IMAGES.campus.src, cutout: false, focus: "38% 50%", panel: "bg-[#dfe9f2]" },
  },
  {
    key: "corporates", who: "For Corporates", line: ["Discover talent. Build", "your future workforce."], Icon: EmployerIcon,
    points: ["Post jobs & internships", "Connect with colleges", "Hire top talent"],
    link: "Hire Talent", href: "/register?type=COMPANY",
    photo: { src: SITE_IMAGES.sectorBanking.src, cutout: true, focus: "50% 0%", panel: "bg-[radial-gradient(90%_70%_at_30%_20%,#f4f7fb_0%,#e4ebf3_55%,#d5dee9_100%)]" },
  },
];

/**
 * The logo's colours (brand-navy and brand-teal, globals.css): navy headings, teal icons on white circles, teal
 * ticks, and navy links with a teal underline (teal text would be too faint at this size). The cards themselves are
 * a pale wash of the logo's blue into its teal, top left to bottom right.
 */
const PORTAL_COLOURS = { title: "text-brand-navy", tile: "bg-white text-brand-teal shadow-[0_4px_12px_-6px_rgba(2,120,110,0.35)]", tick: "text-brand-teal", link: "text-brand-navy decoration-brand-teal" };

/** The audience cards under the hero, in Arial like the rest of the page. */
function Portals() {
  return (
    <div id="portals" className="grid scroll-mt-24 gap-4 pt-[30px] md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
      {PORTALS.map((p, i) => (
        <article key={p.key} className={`flex animate-rise overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#e9f0fe_0%,#e5f2f9_50%,#dff4ee_100%)] shadow-[0_10px_30px_-18px_rgba(15,35,90,0.28)] ring-1 ring-[#cfe2ec] ${i === 2 ? "md:col-span-2 xl:col-span-1" : ""}`} style={{ animationDelay: `${200 + i * 80}ms` }}>
          {/* Decorative: the heading beside it says who the card is for */}
          <div aria-hidden="true" className={`relative w-[36%] max-w-[240px] shrink-0 overflow-hidden ${p.photo.panel}`}>
            <div className={`absolute inset-x-0 bottom-0 ${p.photo.cutout ? "top-3" : "top-0"}`}>
              <Image src={p.photo.src} alt="" fill sizes="(min-width: 1280px) 180px, (min-width: 768px) 240px, 36vw" style={{ objectPosition: p.photo.focus }} className="object-cover" />
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col px-4 py-4 sm:px-6 sm:py-5 md:px-5 xl:px-6">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${PORTAL_COLOURS.tile}`}><p.Icon className="h-5 w-5" /></span>
              <h3 className={`text-lg font-bold leading-tight tracking-tight sm:text-[1.25rem] ${PORTAL_COLOURS.title}`}>{p.who}</h3>
            </div>
            <p className="mt-3 text-[14px] font-bold leading-snug text-[#0f1a3a] sm:text-[15px]">
              {p.line[0]}{p.line[1] && <> <span className="sm:block">{p.line[1]}</span></>}
            </p>
            <ul className="mt-3 space-y-1.5">
              {p.points.map((pt) => (
                <li key={pt} className="flex items-center gap-2.5 text-[13.5px] leading-snug text-[#2a3145] sm:text-[14px]">
                  <Tick className={`h-[17px] w-[17px] shrink-0 ${PORTAL_COLOURS.tick}`} />{pt}
                </li>
              ))}
            </ul>
            {/* At the bottom of every card, so the links line up across the row */}
            <div className="mt-auto pt-4">
              <Link href={p.href} className={`group inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] font-bold underline decoration-[1.5px] underline-offset-[5px] transition-opacity hover:opacity-80 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2 sm:text-[15px] md:text-[14px] xl:text-[15px] ${PORTAL_COLOURS.link}`}>
                {p.link}<ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.5} />
              </Link>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

/**
 * The strip under the audience cards, as in the reference: six pale cards in a row, each a coloured icon over a
 * bold name and a short line. Written here, like the hero's words, while the design is tried out.
 */
const SERVICE_ICON = "h-6 w-6";
const SERVICES: { title: string; text: string; icon: ReactElement; card: string; tint: string }[] = [
  { title: "Jobs & Internships", text: "Find the right opportunities", icon: <EmployerIcon className={SERVICE_ICON} />, card: "bg-[#eaf3fd] ring-[#d3e5f8]", tint: "text-[#1f6fe0]" },
  { title: "Industry Training", text: "Build job-ready skills", icon: <Rocket className={SERVICE_ICON} fill="currentColor" strokeWidth={1.5} />, card: "bg-[#e8f7f0] ring-[#cdeedd]", tint: "text-[#17a05d]" },
  { title: "Live Projects", text: "Gain hands-on experience", icon: <Code className={SERVICE_ICON} strokeWidth={2.75} />, card: "bg-[#f2eefd] ring-[#e1d8f8]", tint: "text-[#7c3aed]" },
  { title: "Campus Recruitment", text: "Connect with top companies", icon: <Landmark className={SERVICE_ICON} strokeWidth={2.25} />, card: "bg-[#fff6e8] ring-[#fbe5c4]", tint: "text-[#f08a0c]" },
  { title: "Talent Discovery", text: "Find and hire the best talent", icon: <UsersRound className={SERVICE_ICON} fill="currentColor" strokeWidth={1.5} />, card: "bg-[#e8f5fb] ring-[#cfe8f4]", tint: "text-[#2189c9]" },
  { title: "Career Guidance", text: "Plan your career path", icon: <Compass className={SERVICE_ICON} strokeWidth={2.5} />, card: "bg-[#fdecf0] ring-[#f8d5de]", tint: "text-[#e0284f]" },
];

/** The six-card strip: two across on phones, three on tablets, all six in one row on computers. */
function Services() {
  return (
    <ul aria-label="What we offer" className="grid grid-cols-2 gap-3 pt-[30px] md:grid-cols-3 xl:grid-cols-6 xl:gap-4">
      {SERVICES.map((s, i) => (
        <li key={s.title} className={`flex animate-rise flex-col items-center justify-center rounded-xl px-2 py-2.5 text-center shadow-[0_8px_24px_-20px_rgba(15,35,90,0.3)] ring-1 transition duration-300 hover:-translate-y-0.5 ${s.card}`} style={{ animationDelay: `${440 + i * 60}ms` }}>
          <span aria-hidden="true" className={s.tint}>{s.icon}</span>
          {/* One line each on computers, so no card makes the row taller */}
          <h3 className="mt-1.5 text-[14px] font-bold leading-tight tracking-tight text-[#0f1a3a] sm:text-[15px] xl:whitespace-nowrap">{s.title}</h3>
          <p className="mt-0.5 text-[12px] leading-snug text-[#2a3145] sm:text-[13px]">{s.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** The /dummy hero: words beside the illustration on a light blue band, then the three audience cards and the six-card strip. */
export function DummyHero({ first }: { first: boolean }) {
  return (
    <div id="home" data-bg="tint" className={`relative isolate overflow-hidden bg-[linear-gradient(180deg,#eaf3fc_0%,#f3f7fd_30%,#f6f8fc_75%,hsl(var(--tint))_100%)] ${first ? "scroll-mt-32" : "scroll-mt-20"}`}>
      {/* The band: pale on the left, sky blue on the right, with a soft light across it, as in the illustration */}
      {/* Colours sampled from the reference: light blue at the left's top and bottom, a whiter streak through the middle behind the words */}
      {/* 30px above and below. On computers the picture keeps the reference's proportions between them, the words on
          the left over it; the 30px strips carry on its top and bottom edges' colours (sampled from it) */}
      <div className="relative isolate overflow-hidden bg-[linear-gradient(100deg,#e3f0fc_0%,#e1f0fc_32%,#cde9fb_56%,#b6e1fa_78%,#a1d8f8_100%)] lg:bg-[linear-gradient(90deg,#e6f0fb_0%,#e6f1fc_20%,#d2ebfc_35%,#c6e6f9_55%,#b8e2f8_75%,#9fdbfc_90%,#90d3f9_100%),linear-gradient(90deg,#def4f9_0%,#d0ebfa_25%,#bde2f6_45%,#b6e0f7_60%,#b4e1fa_85%,#aedffa_100%)] lg:bg-[length:100%_50%] lg:bg-no-repeat lg:py-[30px] lg:[background-position:top,bottom]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(172deg,transparent_6%,rgba(255,255,255,0.7)_30%,rgba(255,255,255,0.55)_50%,transparent_68%),linear-gradient(155deg,transparent_58%,rgba(255,255,255,0.22)_68%,transparent_76%,transparent_82%,rgba(255,255,255,0.16)_88%,transparent_94%)] lg:hidden" />
        <div className="relative lg:aspect-[2140/773]">
        <section className={`${WRAP} grid items-center gap-[30px] py-[30px] lg:h-full lg:grid-cols-[39fr_61fr] lg:gap-0 lg:pb-[3.2vw] lg:pt-0`}>
          {/* In Arial, like the rest of the page (globals.css) */}
          <div className="animate-rise lg:pr-4">
            {/* Colours taken from the reference illustration: teal eyebrow, deep navy heading, dark slate description */}
            <p className="text-lg font-bold text-[#1a7f7a] sm:text-xl lg:text-[1.7vw]">{HERO_TEXT.eyebrow}</p>
            {/* Sizes from the reference, in vw so they keep its proportions: "Where Talent Meets" (9.2 times the font size) spans 35% of the band.
                Never wider than the column, which is 39% of the band less 55px of margins on computers, the screen less 34px on phones */}
            <h1 className="mt-6 text-[length:min(2.5rem,calc((100vw-34px)/9.25))] !font-bold leading-[1.06] [&_*]:!font-bold tracking-[-0.025em] text-[#0f1a3a] sm:text-[3.25rem] lg:mt-[2.3vw] lg:text-[length:min(3.85vw,calc((39vw-55px)/9.25))] lg:leading-[1.1]">
              <span className="block sm:whitespace-nowrap">Where Talent Meets</span>
              <span className="block">Opportunity</span>
            </h1>
            {/* Breaks after "careers," and "employers", as in the reference: 23.6em at most, and small enough that the 22.7em second line fits the column */}
            <p className="mt-5 max-w-[31rem] text-lg leading-relaxed text-[#2a2d40] lg:mt-[2.4vw] lg:max-w-[23.6em] lg:text-[length:min(1.6vw,calc((39vw-55px)/22.8))] lg:leading-[1.4]">{HERO_TEXT.text}</p>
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

      {/* 30px above the band's edge, like every section (dummy-landing-page.tsx) */}
      <section className={`${WRAP} pb-[30px]`}>
        <Portals />
        <Services />
      </section>
    </div>
  );
}
