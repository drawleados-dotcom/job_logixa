/**
 * The home page, also at /dummy, where it was tried out: a change here is live on both. Its words, links, icons and photos
 * are edited in Content & CMS → Landing page (lib/landing/schema.ts); the drawings and colours are here, by position.
 * Spacing: 30px between every block — section to section (30px from each section's edge; a section on the same background as the one before it, with no edge between them, drops its top padding), hero band to cards, a heading
 * and its line to the content under it, cards to a button. Inside a heading: 8px from eyebrow to title to line.
 */
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { visibleSections, type LandingContent, type LandingSections, type MovableId } from "@/lib/landing/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DummyHero } from "./dummy-hero";
import { DummyJourney } from "./dummy-journey";
import { WRAP } from "./marketing";
import { SITE_ICONS } from "./site-icons";

type Props<K extends MovableId> = { s: LandingSections[K] };

/** A text with each of its lines on a line of its own. */
const Lines = ({ text }: { text: string }) => text.split("\n").map((l, i) => <span key={i} className="block">{l}</span>);

/* Two-tone drawings for the tops of the cards, in the site's navy and teal (decorative: the card's heading says who it is for). */
const NAVY = "#13204a";
const TEAL = "#0d9488";
const MINT = "#c9f0ea";

function GraduateArt() {
  return (
    <svg viewBox="0 0 160 140" aria-hidden="true" className="h-full w-auto">
      <path d="M36 140a44 44 0 0 1 88 0Z" fill={TEAL} />
      <circle cx="80" cy="78" r="21" fill={TEAL} />
      <path d="M52 50v14c0 10 56 10 56 0V50" fill={NAVY} />
      <path d="M80 12l62 28-62 28-62-28Z" fill={NAVY} />
      <path d="M136 43v30" stroke={NAVY} strokeWidth="4" strokeLinecap="round" />
      <circle cx="136" cy="76" r="4.5" fill={TEAL} />
    </svg>
  );
}

function CollegeArt() {
  return (
    <svg viewBox="0 0 160 140" aria-hidden="true" className="h-full w-auto">
      <path d="M80 8l66 38H14Z" fill={NAVY} />
      <rect x="26" y="52" width="108" height="66" rx="3" fill={MINT} />
      {[38, 61, 85, 108].map((x) => <rect key={x} x={x} y="58" width="14" height="56" rx="2" fill={TEAL} />)}
      <rect x="16" y="122" width="128" height="10" rx="5" fill={NAVY} />
    </svg>
  );
}

function EmployerArt() {
  return (
    <svg viewBox="0 0 160 140" aria-hidden="true" className="h-full w-auto">
      <rect x="54" y="12" width="52" height="30" rx="11" fill={NAVY} />
      <rect x="63" y="20" width="34" height="13" rx="5" fill="#fff" />
      <rect x="20" y="36" width="120" height="94" rx="15" fill={TEAL} />
      <path d="M20 72c38 22 82 22 120 0" stroke={MINT} strokeWidth="6" fill="none" strokeLinecap="round" />
      <rect x="71" y="76" width="18" height="20" rx="3.5" fill={NAVY} />
    </svg>
  );
}

/** The drawing at the top of each audience card and its tinted panel, by position. */
const WHO_LOOKS = [
  { art: GraduateArt, panel: "bg-[linear-gradient(160deg,#e4f2ff_0%,#f0f8ff_100%)]", glow: "bg-sky-300/45" },
  { art: CollegeArt, panel: "bg-[linear-gradient(160deg,#dcf6f0_0%,#edfaf6_100%)]", glow: "bg-teal-300/45" },
  { art: EmployerArt, panel: "bg-[linear-gradient(160deg,#e8f7e3_0%,#f3fbf0_100%)]", glow: "bg-emerald-300/45" },
];

/** Who we serve: a centred heading over the three audience cards; its id is the website menu's "Ecosystem" link. */
function Who({ s }: Props<"who">) {
  return (
    <section id="who" aria-labelledby="who-title" className="relative isolate scroll-mt-20 overflow-clip bg-white py-[30px]">

      <div className={WRAP}>
        <div className="mx-auto max-w-5xl text-center">
          {s.eyebrow && <p className="text-sm font-semibold uppercase text-brand-teal md:text-base">{s.eyebrow}</p>}
          <h2 id="who-title" className="mt-2 text-balance font-display text-4xl font-semibold leading-[1.1] tracking-tight text-foreground md:text-5xl md:leading-[1.1]">{s.title}</h2>
          {s.text && <p className="mx-auto mt-2 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground md:text-xl">{s.text}</p>}
        </div>

        {/* Tablets: two cards across and the third centred under them; computers: three across */}
        <div className="mx-auto mt-[30px] grid max-w-xl gap-6 md:max-w-none md:grid-cols-2 lg:grid-cols-3">
          {s.cards.map((c, i) => ({ ...c, ...WHO_LOOKS[i % WHO_LOOKS.length]! })).map((c, i) => (
            <article key={i} className={`group flex flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_24px_50px_-34px_rgba(15,35,90,0.35)] ring-1 ring-black/[0.05] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_34px_64px_-34px_rgba(15,35,90,0.45)] ${i === 2 ? "md:col-span-2 md:mx-auto md:w-[calc(50%-12px)] lg:col-span-1 lg:mx-0 lg:w-auto" : ""}`}>
              <div className={`relative isolate flex h-40 items-center justify-center overflow-hidden md:h-44 ${c.panel}`}>
                <div aria-hidden="true" className="dot-grid absolute inset-0 -z-10 opacity-70 [mask-image:radial-gradient(60%_70%_at_50%_50%,black,transparent)]" />
                <div aria-hidden="true" className={`absolute -z-10 h-36 w-36 rounded-full blur-2xl ${c.glow}`} />
                {/* The drawings: 92px tall on phones, 108px on computers */}
                <div className="h-[92px] transition-transform duration-500 ease-out group-hover:scale-105 md:h-[108px]"><c.art /></div>
              </div>

              <div className="flex flex-1 flex-col px-6 pb-7 pt-7 md:px-8 md:pb-8">
                <h3 className="text-center font-display text-2xl font-semibold tracking-tight text-foreground md:text-[1.75rem]">{c.title}</h3>
                {c.text && <p className="mt-3 text-center text-[15px] font-semibold leading-snug text-brand-teal"><Lines text={c.text} /></p>}
                <hr className="my-6 border-border" />
                <ul className="space-y-3.5">
                  {c.points.map((pt, n) => (
                    <li key={n} className="flex items-start gap-3 text-[15px] leading-snug text-foreground/80">
                      <span aria-hidden="true" className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
                      {pt}
                    </li>
                  ))}
                </ul>
                {/* At the bottom of every card, so the buttons line up across the row */}
                {c.button && <div className="mt-auto pt-8">
                  <Link href={c.href} className="group/btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#13204a] text-[15px] font-semibold text-white transition-colors hover:bg-[#1c2d63] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13204a] focus-visible:ring-offset-2">
                    {c.button}<ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5" />
                  </Link>
                </div>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const DIFF_TEAL = "#0e7c86";
const DIFF_NAVY = "#0f2a4a";

function FaceIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="h-12 w-12">
      <rect x="6" y="6" width="36" height="36" rx="9" fill="none" stroke={DIFF_TEAL} strokeWidth="4" />
      <circle cx="18" cy="20" r="3" fill={DIFF_NAVY} />
      <circle cx="30" cy="20" r="3" fill={DIFF_NAVY} />
      <path d="M16.5 29.5c4.5 3.6 10.5 3.6 15 0" fill="none" stroke={DIFF_TEAL} strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="h-12 w-12">
      <circle cx="24" cy="24" r="18" fill="none" stroke={DIFF_TEAL} strokeWidth="4" />
      <path d="M15 25l6.5 6.5L33 17" fill="none" stroke={DIFF_NAVY} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BarsIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="h-12 w-12">
      <rect x="8" y="28" width="9" height="14" rx="2" fill={DIFF_TEAL} />
      <rect x="20" y="18" width="9" height="24" rx="2" fill={DIFF_TEAL} />
      <rect x="32" y="6" width="9" height="36" rx="2" fill={DIFF_TEAL} />
    </svg>
  );
}

/** Each column keeps one icon and one panel colour, as on the reference. */
const DIFF_COLUMNS = [
  { icon: FaceIcon, panel: "bg-[#e6f6fb]" },
  { icon: CheckIcon, panel: "bg-[#e2f6f1]" },
  { icon: BarsIcon, panel: "bg-[#eef7e6]" },
];

/** What makes us different: a centred heading over six feature cards; its id stays "offer" for the menu's link. */
function Offer({ s }: Props<"offer">) {
  return (
    <section id="offer" aria-labelledby="offer-title" data-bg="soft" className="relative isolate [[data-bg=soft]+&]:pt-0 scroll-mt-20 overflow-clip bg-[linear-gradient(135deg,#f7fbfe_0%,#f1f9f8_100%)] py-[30px]">

      <div className={WRAP}>
        <div className="mx-auto max-w-5xl text-center">
          {s.eyebrow && <p className="text-sm font-semibold uppercase text-[#0f9a9a] md:text-[17px]">{s.eyebrow}</p>}
          <h2 id="offer-title" className="mt-2 text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#0f2a4a] md:text-5xl">{s.title}</h2>
          {s.text && <p className="mx-auto mt-2 max-w-2xl text-pretty text-lg text-[#56677a] md:text-xl">{s.text}</p>}
        </div>

        <ul className="mt-[30px] grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {s.cards.map((c, i) => {
            const { icon: Icon, panel } = DIFF_COLUMNS[i % DIFF_COLUMNS.length]!;
            return (
              <li key={i} className="group flex flex-col rounded-[24px] bg-white p-[22px] shadow-[0_18px_40px_-30px_rgba(15,42,74,0.25)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_56px_-30px_rgba(15,42,74,0.35)]">
                <div className={`flex h-24 items-center rounded-2xl px-4 ${panel}`}>
                  <span className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-[#dcf2ef]/80"><Icon /></span>
                </div>
                <div className="flex flex-1 flex-col px-2.5 pt-7">
                  <h3 className="text-[22px] font-bold leading-snug tracking-tight text-[#0f2a4a]">{c.title}</h3>
                  {c.text && <p className="mt-5 text-[19px] leading-[1.75] text-[#56677a]"><Lines text={c.text} /></p>}
                  <div aria-hidden="true" className="mt-auto pt-4"><span className="block h-1 w-[76px] rounded-full bg-[#14a3a3] transition-[width] duration-300 group-hover:w-28" /></div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** How it works: a centred heading, three journey tabs and three numbered step cards; its id is the menu's "How It Works" link. */
function How({ s }: Props<"how">) {
  const tabs = s.tabs.map((t) => ({ label: t.title, steps: [{ title: t.step1, text: t.step1Text }, { title: t.step2, text: t.step2Text }, { title: t.step3, text: t.step3Text }] }));
  return (
    <section id="how" aria-labelledby="how-title" data-bg="soft" className="relative isolate [[data-bg=soft]+&]:pt-0 scroll-mt-20 overflow-clip bg-[linear-gradient(135deg,#f7fbfe_0%,#f1f9f8_100%)] py-[30px]">

      <div className={WRAP}>
        <Tabs defaultValue="0">
          <div className="mx-auto max-w-5xl text-center lg:max-w-none">
            {s.eyebrow && <p className="text-sm font-semibold uppercase text-[#0f9a9a] md:text-[17px]">{s.eyebrow}</p>}
            {/* On one line on computers, if it is short enough to fit */}
            <h2 id="how-title" className={`mt-2 text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#0f2a4a] md:text-5xl lg:text-[clamp(2rem,3.3vw,2.875rem)] ${s.title.length <= 54 ? "lg:whitespace-nowrap" : ""}`}>{s.title}</h2>
            {s.text && <p className="mx-auto mt-2 max-w-2xl text-pretty text-lg text-[#56677a] md:text-xl">{s.text}</p>}
          </div>

          <div className="mt-[30px] flex justify-center">
            <TabsList variant="soft" aria-label="How it works for" className="grid w-full max-w-[744px] grid-cols-3 gap-2 overflow-visible rounded-2xl bg-white p-2 shadow-[0_12px_30px_-24px_rgba(15,42,74,0.3)]">
              {tabs.map((g, i) => (
                <TabsTrigger key={i} value={String(i)} className="h-[54px] whitespace-normal rounded-xl bg-[#eef6f6] px-1.5 text-sm font-bold leading-tight text-[#0f2a4a] hover:bg-[#e3f1f1] data-[state=active]:bg-[#0c2350] data-[state=active]:text-white data-[state=active]:before:hidden sm:text-lg">
                  {g.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {tabs.map((g, i) => (
            // Every tab stays in the page, so search engines find its text.
            <TabsContent key={i} value={String(i)} forceMount className="mx-auto mt-[30px] max-w-[900px] data-[state=inactive]:hidden data-[state=active]:animate-in data-[state=active]:fade-in-0">
              <ol className="space-y-4">
                {g.steps.map((st, n) => (
                  <li key={n} className="flex items-center gap-5 rounded-[20px] bg-white px-6 py-[10px] shadow-[0_18px_40px_-32px_rgba(15,42,74,0.25)] sm:gap-8 sm:px-8">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#dff4f0] text-2xl font-bold tabular-nums text-[#0e7c86] sm:h-[80px] sm:w-[80px] sm:text-[30px]">{String(n + 1).padStart(2, "0")}</span>
                    <div>
                      <h3 className="text-xl font-bold leading-snug tracking-tight text-[#0f2a4a] sm:text-[26px]">{st.title}</h3>
                      {st.text && <p className="mt-1 text-base text-[#56677a] sm:text-[19px]">{st.text}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}

/** The tint of each score card, by position. */
const INTEL_TINTS = ["bg-[#e8f5fb]", "bg-[#e3f6f2]", "bg-[#eef7e7]"];

/** A ring filled clockwise from the top to `value` out of 100, the score written in its middle. */
function ScoreRing({ value }: { value: number }) {
  const r = 90;
  const length = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-[208px] w-[208px]">
      <svg viewBox="0 0 208 208" aria-hidden="true" className="h-full w-full -rotate-90">
        <circle cx="104" cy="104" r={r} fill="none" stroke="#e4efef" strokeWidth="20" />
        <circle cx="104" cy="104" r={r} fill="none" stroke="#0f9a9a" strokeWidth="20" strokeLinecap="round" strokeDasharray={`${(length * value) / 100} ${length}`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[32px] font-bold tabular-nums text-[#0f2a4a]">{value} / 100</span>
    </div>
  );
}

/** Intelligence: a centred heading over three score cards (each a health score ring, an insight bar and a copilot panel) and a button. */
function Intelligence({ s }: Props<"intelligence">) {
  return (
    <section id="intelligence" aria-labelledby="intelligence-title" data-bg="soft" className="relative isolate [[data-bg=soft]+&]:pt-0 scroll-mt-20 overflow-clip bg-[linear-gradient(135deg,#f7fbfe_0%,#f1f9f8_100%)] py-[30px]">

      <div className={WRAP}>
        <div className="mx-auto max-w-5xl text-center">
          {s.eyebrow && <p className="text-sm font-semibold uppercase text-[#0f9a9a] md:text-[17px]">{s.eyebrow}</p>}
          <h2 id="intelligence-title" className="mt-2 text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#0f2a4a] md:text-5xl">{s.title}</h2>
          {s.text && <p className="mx-auto mt-2 max-w-2xl text-pretty text-lg text-[#56677a] md:text-xl">{s.text}</p>}
        </div>

        {/* Tablets: two cards across and the third centred under them; computers: three across */}
        <ul className="mx-auto mt-[30px] grid max-w-xl gap-10 md:max-w-none md:grid-cols-2 lg:grid-cols-3">
          {s.cards.map((c, i) => ({ ...c, tint: INTEL_TINTS[i % INTEL_TINTS.length]! })).map((c, i) => (
            <li key={i} className={`flex flex-col rounded-[24px] bg-white p-[18px] pb-10 shadow-[0_18px_40px_-30px_rgba(15,42,74,0.25)] ${i === 2 ? "md:col-span-2 md:mx-auto md:w-[calc(50%-20px)] lg:col-span-1 lg:mx-0 lg:w-auto" : ""}`}>
              <h3 className={`flex h-16 items-center rounded-2xl px-[18px] text-[26px] font-bold tracking-tight text-[#0f2a4a] ${c.tint}`}>{c.title}</h3>
              <div className="px-2.5">
                <p className="mt-8 text-[19px] font-semibold text-[#4a5b6e]">{c.score}</p>
                <div className="mt-4"><ScoreRing value={c.value} /></div>
                <div className="mt-7 rounded-2xl bg-[#f5fafa] px-5 py-5">
                  <p className="text-[19px] font-bold text-[#0f2a4a]">{c.insight}</p>
                  <span aria-hidden="true" className="mt-5 block h-2 rounded-full bg-[#14a3a3]" style={{ width: `${c.bar}%` }} />
                </div>
                <div className={`mt-5 rounded-2xl px-5 py-5 ${c.tint}`}>
                  <p className="text-[20px] font-bold text-[#0f2a4a]">{c.copilot}</p>
                  {c.copilotText && <p className="mt-1.5 text-base text-[#56677a]">{c.copilotText}</p>}
                </div>
              </div>
            </li>
          ))}
        </ul>

        {s.button && <div className="mt-[30px] flex justify-center">
          <a href={s.href} className="inline-flex h-[62px] w-full max-w-[460px] items-center justify-center gap-2 rounded-xl bg-[#0c2350] px-4 text-base font-bold text-white transition-colors hover:bg-[#13306e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c2350] focus-visible:ring-offset-2 sm:px-6 sm:text-[21px]">
            {s.button} <span aria-hidden="true">→</span>
          </a>
        </div>}
      </div>
    </section>
  );
}

/** Each reason in one of the site's colours, by position: `tile` is the icon's resting tile, `solid` the tile on hover and the bar under the text. */
const WHY_LOOKS = [
  { tile: "bg-teal-50 text-teal-700 ring-teal-700/10", solid: "from-teal-500 to-teal-700" },
  { tile: "bg-blue-50 text-[#3b6cf0] ring-[#3b6cf0]/10", solid: "from-[#5b85f5] to-[#2f59d6]" },
  { tile: "bg-indigo-50 text-[#13204a] ring-[#13204a]/10", solid: "from-[#24366e] to-[#13204a]" },
  { tile: "bg-emerald-50 text-emerald-600 ring-emerald-600/10", solid: "from-emerald-400 to-emerald-600" },
  { tile: "bg-cyan-50 text-cyan-700 ring-cyan-700/10", solid: "from-cyan-500 to-cyan-700" },
  { tile: "bg-sky-50 text-sky-700 ring-sky-700/10", solid: "from-sky-500 to-[#3b6cf0]" },
];

/** Why choose us: a centred heading over six reason cards, three across on computers. */
function Why({ s }: Props<"why">) {
  return (
    <section id="why" aria-labelledby="why-title" className="relative isolate [[data-bg=tint]+&]:pt-0 scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#f7fbff_30%,#f4fbf9_100%)] py-[30px]">
      <div aria-hidden="true" className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(50%_40%_at_50%_20%,black,transparent)]" />

      <div className={WRAP}>
        {/* Wide enough for the heading on one line on computers */}
        <div className="mx-auto max-w-5xl text-center">
          {s.eyebrow && <p className="text-sm font-semibold uppercase text-brand-teal md:text-base">{s.eyebrow}</p>}
          <h2 id="why-title" className="mt-2 text-balance font-display text-4xl font-semibold leading-[1.1] tracking-tight text-foreground md:text-5xl md:leading-[1.1]">{s.title}</h2>
          {s.text && <p className="mx-auto mt-2 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground md:text-xl">{s.text}</p>}
        </div>

        <ul className="mt-[30px] grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {s.cards.map((c, i) => ({ ...c, ...WHY_LOOKS[i % WHY_LOOKS.length]!, Icon: SITE_ICONS[c.icon] })).map((c, i) => (
            <li key={i} className="group relative isolate flex flex-col overflow-hidden rounded-[28px] bg-white/85 p-5 shadow-[0_24px_50px_-34px_rgba(15,35,90,0.35)] ring-1 ring-black/[0.05] backdrop-blur transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_34px_64px_-34px_rgba(15,35,90,0.45)]">
              {/* The tile fills with its colour on hover */}
              <span aria-hidden="true" className={`relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl ring-1 ${c.tile}`}>
                <span className={`absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-300 group-hover:opacity-100 ${c.solid}`} />
                <c.Icon className="relative h-11 w-11 transition-colors duration-300 group-hover:text-white" strokeWidth={1.6} />
              </span>
              <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-foreground md:text-[1.35rem]">{c.title}</h3>
              {c.text && <p className="mt-3 text-pretty text-[15px] leading-relaxed text-muted-foreground md:text-base">{c.text}</p>}
              {/* The bar under the text grows on hover */}
              <div aria-hidden="true" className="mt-auto pt-5"><span className={`block h-1 w-12 rounded-full bg-gradient-to-r transition-[width] duration-300 group-hover:w-24 ${c.solid}`} /></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * The landing page: its visible sections in the order an admin put them (lib/landing/schema.ts). Their ids are
 * the website menu's links.
 */
export function DummyLandingPage({ content }: { content: LandingContent }) {
  const c = content.sections;
  const draw: Record<MovableId, (first: boolean) => React.ReactNode> = {
    home: (first) => <DummyHero key="home" s={c.home} first={first} />,
    journey: () => <DummyJourney key="journey" s={c.journey} />,
    why: () => <Why key="why" s={c.why} />,
    who: () => <Who key="who" s={c.who} />,
    offer: () => <Offer key="offer" s={c.offer} />,
    how: () => <How key="how" s={c.how} />,
    intelligence: () => <Intelligence key="intelligence" s={c.intelligence} />,
  };
  return <>{visibleSections(content).map((id, i) => draw[id](i === 0))}</>;
}
