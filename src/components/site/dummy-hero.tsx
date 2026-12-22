import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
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
 * The illustration beside the hero's words: students, colleges and employers on their platforms, joined through a
 * glass sphere. One picture (1216 × 720) on the same light blue as the band behind it, its edges faded into it.
 */
const HERO_ART = { src: "/images/site/dummy-hero-ecosystem.webp", width: 1216, height: 720 };

/**
 * The three portals under the hero: who it is for, a line on what they get, their way in and Log in. Written here, like the hero's words, while the design is tried out. Soft faded colours: mint for
 * students, light green for colleges, the brand's blue for corporates.
 */
const PORTALS: {
  type: "STUDENT" | "COLLEGE" | "COMPANY"; who: string; text: string;
  button: string; href: string;
  shell: string; kicker: string; cta: string; login: string;
}[] = [
  {
    type: "STUDENT", who: "I’m Student",
    text: "Develop skills, find jobs and internships, and get career guidance.",
    button: "Explore Jobs", href: "/student/jobs",
    shell: "bg-[linear-gradient(135deg,#e4f5ef_0%,#eef9f5_55%,#f8fcfb_100%)] ring-[#cdebe0]",
    kicker: "text-[#2f7a60]",
    cta: "bg-[linear-gradient(135deg,#2f7d62,#3b9373)] hover:brightness-110 focus-visible:ring-[#2f7d62]",
    login: "border-[#2f7d62]/35 text-[#256a52] hover:border-[#2f7d62] focus-visible:ring-[#2f7d62]",
  },
  {
    type: "COLLEGE", who: "I’m College",
    text: "Manage campus placements and connect with employers.",
    button: "Register Institution", href: "/register?type=COLLEGE",
    shell: "bg-[linear-gradient(135deg,#ebf5e6_0%,#f2f9ee_55%,#fafdf8_100%)] ring-[#d8ebcf]",
    kicker: "text-[#2b6a4b]",
    cta: "bg-[linear-gradient(135deg,#21573f,#2d6e51)] hover:brightness-110 focus-visible:ring-[#21573f]",
    login: "border-[#21573f]/35 text-[#21573f] hover:border-[#21573f] focus-visible:ring-[#21573f]",
  },
  {
    type: "COMPANY", who: "I’m Corporate",
    text: "Find emerging talent and manage recruitment.",
    button: "Start Hiring", href: "/register?type=COMPANY",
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
          <article key={p.type} className={`flex animate-rise flex-col rounded-[26px] p-6 shadow-[0_24px_48px_-34px_rgba(15,35,90,0.35)] ring-1 transition duration-300 hover:-translate-y-1 hover:shadow-[0_30px_56px_-32px_rgba(15,35,90,0.4)] md:p-7 ${i === 2 ? "md:col-span-2 xl:col-span-1" : ""} ${p.shell}`} style={{ animationDelay: `${260 + i * 80}ms` }}>
            <div className="flex flex-1 flex-col">
              <h3 className={`font-display text-[1.6rem] font-bold leading-tight tracking-tight sm:text-[1.75rem] xl:text-[1.5rem] min-[1340px]:text-[1.65rem] ${p.kicker}`}>{p.who}</h3>
              <p className="mt-2 text-pretty text-[15px] leading-relaxed text-foreground/65">{p.text}</p>
              {/* At the bottom of every card, so the buttons line up across the row */}
              <div className="mt-auto flex flex-wrap gap-3 pt-6">
                <Link href={p.href} className={`group inline-flex h-11 items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-6 text-[13.5px] font-semibold text-white shadow-[0_12px_22px_-14px_rgba(15,35,90,0.7)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${p.cta}`}>
                  {p.button}<ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link href={`/login?as=${p.type}`} className={`inline-flex h-11 items-center justify-center rounded-full border-[1.5px] bg-white/70 px-7 text-[13.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${p.login}`}>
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

/** The /dummy hero: words beside the illustration on a light blue band, then the three portals and the company names. */
export function DummyHero({ hiring = 0, first }: { hiring?: number; first: boolean }) {
  return (
    <div id="home" className={`relative isolate overflow-hidden bg-[linear-gradient(180deg,#eaf3fc_0%,#f3f7fd_30%,#f6f8fc_75%,hsl(var(--tint))_100%)] ${first ? "scroll-mt-32" : "scroll-mt-20"}`}>
      {/* The band: pale on the left, sky blue on the right, with a soft light across it, as in the illustration */}
      <div className="relative isolate overflow-hidden bg-[linear-gradient(100deg,#f1f7fc_0%,#e2f1fc_38%,#c6e7fb_72%,#a6daf8_100%)]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(55%_70%_at_18%_95%,rgba(255,255,255,0.6),transparent_70%),linear-gradient(160deg,transparent_55%,rgba(255,255,255,0.22)_70%,transparent_85%)]" />
        <section className={`${WRAP} grid items-center gap-8 pb-6 pt-14 sm:pt-16 lg:grid-cols-[39fr_61fr] lg:gap-0 lg:py-16 xl:py-20`}>
          <div className="animate-rise lg:pr-4">
            <p className="inline-flex items-center gap-2.5 rounded-full bg-white/70 py-1.5 pl-3 pr-4 text-sm font-semibold text-brand-teal shadow-[0_10px_24px_-16px_rgba(15,35,90,0.45)] ring-1 ring-brand-teal/15 backdrop-blur lg:text-[15px]">
              <span aria-hidden="true" className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-brand-teal/60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-teal shadow-[0_0_8px_rgba(2,150,130,0.7)]" />
              </span>
              {HERO_TEXT.eyebrow}
            </p>
            {/* "Where Talent Meets" is about 8.7 times the font size wide: as large as the column allows on one line */}
            <h1 className="mt-6 font-display text-[2.5rem] font-semibold leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[3.25rem] lg:mt-7 lg:text-[length:min(4.1vw,3.4rem)]">
              <span className="block sm:whitespace-nowrap">Where Talent Meets</span>
              <span className="block">Opportunity</span>
            </h1>
            <p className="mt-5 max-w-[31rem] text-pretty text-lg leading-relaxed text-muted-foreground lg:mt-7 lg:text-[length:min(1.5vw,1.2rem)] lg:leading-[1.7]">{HERO_TEXT.text}</p>
          </div>

          {/* Decorative: the same three audiences are named in the words beside it and the cards below */}
          <div className="animate-rise [animation-delay:120ms] [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,#000_9%,#000_92%,transparent),linear-gradient(to_bottom,transparent,#000_7%,#000_93%,transparent)]">
            <Image src={HERO_ART.src} alt="" width={HERO_ART.width} height={HERO_ART.height} priority sizes="(min-width: 1320px) 790px, (min-width: 1024px) 61vw, 100vw" className="h-auto w-full" />
          </div>
        </section>
      </div>

      <section className={`${WRAP} pb-14 md:pb-16`}>
        <Portals />

        <CompanyStrip hiring={hiring} />
      </section>
    </div>
  );
}
