/** A copy of landing-page.tsx for /dummy: change it freely, the home page does not use it. */
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Bot, BriefcaseBusiness, ChartNoAxesCombined, Check, GraduationCap, Landmark, MapPin, Network, Search, Target } from "lucide-react";
import { SITE_BRAND } from "@/lib/brand";
import type { OpenJobPreview } from "@/lib/services/landing";
import { formatMoney, formatSalaryRange } from "@/lib/utils";
import { visibleSections, type LandingContent, type LandingSections, type MovableId } from "@/lib/landing/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DummyHero } from "./dummy-hero";
import { DUMMY_HIDDEN } from "./dummy-sections";
import { ArrowLink, Eyebrow, WRAP } from "./marketing";
import { SITE_ICONS } from "./site-icons";

const INDUSTRY_TONES = ["from-sky-200 to-sky-50", "from-teal-200 to-teal-50", "from-amber-200 to-amber-50", "from-indigo-200 to-indigo-50", "from-violet-200 to-violet-50", "from-emerald-200 to-emerald-50"];



type Props<K extends MovableId> = { s: LandingSections[K] };

/** Who we empower on /dummy: written here rather than in Content & CMS while the design is tried out. */
const WHO = {
  eyebrow: "Who We Empower",
  title: "Empowering Talent. Enabling Success.",
  text: "From career aspirations to campus placements and smarter hiring.",
};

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

/** One card per audience: a drawing on a tinted panel, a tagline, what each gets, and a way in. */
const WHO_CARDS: { title: string; tagline: [string, string]; points: string[]; button: string; href: string; art: () => React.ReactNode; panel: string; glow: string }[] = [
  {
    title: "For Students", tagline: ["Build Skills. Discover Opportunities.", "Launch Your Career."], art: GraduateArt,
    points: ["Jobs and internships", "AI Career Copilot", "Career Readiness Score", "Resume building and optimization", "Skill gap analysis", "Application and interview tracking"],
    button: "Explore Student Portal", href: "/register?type=STUDENT",
    panel: "bg-[linear-gradient(160deg,#e4f2ff_0%,#f0f8ff_100%)]", glow: "bg-sky-300/45",
  },
  {
    title: "For Colleges", tagline: ["Empower Students.", "Accelerate Placements."], art: CollegeArt,
    points: ["Student placement management", "Employer and campus-drive connections", "College Placement Health Score", "AI Placement Copilot", "Placement analytics", "Student career readiness monitoring"],
    button: "Explore College Solutions", href: "/register?type=COLLEGE",
    panel: "bg-[linear-gradient(160deg,#dcf6f0_0%,#edfaf6_100%)]", glow: "bg-teal-300/45",
  },
  {
    title: "For Employers", tagline: ["Discover Talent. Simplify Hiring.", "Build Stronger Teams."], art: EmployerArt,
    points: ["Job and internship posting", "AI-assisted candidate matching", "Campus recruitment", "Recruitment Health Score", "Hiring Bottleneck Detector", "Recruitment pipeline analytics"],
    button: "Explore Employer Solutions", href: "/register?type=COMPANY",
    panel: "bg-[linear-gradient(160deg,#e8f7e3_0%,#f3fbf0_100%)]", glow: "bg-emerald-300/45",
  },
];

/** Who we serve: a centred heading over the three audience cards; its id is the website menu's "Ecosystem" link. */
function Who() {
  return (
    <section id="who" aria-labelledby="who-title" className="relative isolate scroll-mt-20 overflow-clip bg-white py-[50px]">

      <div className={WRAP}>
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-sm font-semibold uppercase text-brand-teal md:text-base">{WHO.eyebrow}</p>
          <h2 id="who-title" className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.1] tracking-tight text-foreground md:text-5xl md:leading-[1.1]">{WHO.title}</h2>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground md:text-xl">{WHO.text}</p>
        </div>

        <div className="mx-auto mt-12 grid max-w-xl gap-6 md:mt-16 lg:max-w-none lg:grid-cols-3">
          {WHO_CARDS.map((c) => (
            <article key={c.title} className="group flex flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_24px_50px_-34px_rgba(15,35,90,0.35)] ring-1 ring-black/[0.05] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_34px_64px_-34px_rgba(15,35,90,0.45)]">
              <div className={`relative isolate flex h-40 items-center justify-center overflow-hidden md:h-44 ${c.panel}`}>
                <div aria-hidden="true" className="dot-grid absolute inset-0 -z-10 opacity-70 [mask-image:radial-gradient(60%_70%_at_50%_50%,black,transparent)]" />
                <div aria-hidden="true" className={`absolute -z-10 h-36 w-36 rounded-full blur-2xl ${c.glow}`} />
                {/* The drawings: 92px tall on phones, 108px on computers */}
                <div className="h-[92px] transition-transform duration-500 ease-out group-hover:scale-105 md:h-[108px]"><c.art /></div>
              </div>

              <div className="flex flex-1 flex-col px-6 pb-7 pt-7 md:px-8 md:pb-8">
                <h3 className="text-center font-display text-2xl font-semibold tracking-tight text-foreground md:text-[1.75rem]">{c.title}</h3>
                <p className="mt-3 text-center text-[15px] font-semibold leading-snug text-brand-teal">
                  <span className="block">{c.tagline[0]}</span><span className="block">{c.tagline[1]}</span>
                </p>
                <hr className="my-6 border-border" />
                <ul className="space-y-3.5">
                  {c.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-3 text-[15px] leading-snug text-foreground/80">
                      <span aria-hidden="true" className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
                      {pt}
                    </li>
                  ))}
                </ul>
                {/* At the bottom of every card, so the buttons line up across the row */}
                <div className="mt-auto pt-8">
                  <Link href={c.href} className="group/btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#13204a] text-[15px] font-semibold text-white transition-colors hover:bg-[#1c2d63] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13204a] focus-visible:ring-offset-2">
                    {c.button}<ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover/btn:translate-x-0.5" />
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

/** What makes Talentsphere different on /dummy: written here rather than in Content & CMS while the design is tried out. */
const DIFF = {
  eyebrow: "What Makes Talentsphere Different?",
  title: "Beyond Job Listings. Built for Career Success.",
  text: "Intelligent tools for every stage of the career and recruitment journey.",
};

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

const DIFF_CARDS: { title: string; text: [string, string] }[] = [
  { title: "AI Career Copilot", text: ["Personalized guidance", "for students."] },
  { title: "Student Career Health Score", text: ["Measure career preparation", "and improvement."] },
  { title: "College Placement Intelligence", text: ["Identify placement gaps", "and opportunities."] },
  { title: "Recruitment Health Intelligence", text: ["Understand recruitment", "performance and bottlenecks."] },
  { title: "Smart Talent Matching", text: ["Match candidates with", "suitable opportunities."] },
  { title: "Connected Campus Recruitment", text: ["Coordinate recruitment between", "institutions and employers."] },
];

/** What makes us different: a centred heading over six feature cards; its id stays "offer" for the menu's link. */
function Offer() {
  return (
    <section id="offer" aria-labelledby="offer-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(135deg,#f7fbfe_0%,#f1f9f8_100%)] py-[50px]">
      {/* The large mint circle in the top-right corner */}
      <div aria-hidden="true" className="absolute -right-[150px] -top-[260px] -z-10 h-[580px] w-[580px] rounded-full bg-[#dff6f1]" />

      <div className={WRAP}>
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-sm font-semibold uppercase text-[#0f9a9a] md:text-[17px]">{DIFF.eyebrow}</p>
          <h2 id="offer-title" className="mt-5 text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#0f2a4a] md:text-5xl">{DIFF.title}</h2>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg text-[#56677a] md:text-xl">{DIFF.text}</p>
        </div>

        <ul className="mt-14 grid gap-8 sm:grid-cols-2 md:mt-[72px] lg:grid-cols-3">
          {DIFF_CARDS.map((c, i) => {
            const { icon: Icon, panel } = DIFF_COLUMNS[i % DIFF_COLUMNS.length];
            return (
              <li key={c.title} className="group flex flex-col rounded-[24px] bg-white p-[22px] shadow-[0_18px_40px_-30px_rgba(15,42,74,0.25)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_56px_-30px_rgba(15,42,74,0.35)]">
                <div className={`flex h-24 items-center rounded-2xl px-4 ${panel}`}>
                  <span className="flex h-[88px] w-[88px] items-center justify-center rounded-full bg-[#dcf2ef]/80"><Icon /></span>
                </div>
                <div className="flex flex-1 flex-col px-2.5 pt-7">
                  <h3 className="text-[22px] font-bold leading-snug tracking-tight text-[#0f2a4a]">{c.title}</h3>
                  <p className="mt-5 text-[19px] leading-[1.75] text-[#56677a]">
                    <span className="block">{c.text[0]}</span><span className="block">{c.text[1]}</span>
                  </p>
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

/** How Talentsphere works on /dummy: written here rather than in Content & CMS while the design is tried out. */
const STEPS = {
  eyebrow: "How Talentsphere Works",
  title: "From Potential to Possibility, in Three Simple Steps",
  text: "Choose your journey and see how TalentSphere helps you move forward.",
};

const STEP_TABS: { label: string; steps: { title: string; text: string }[] }[] = [
  {
    label: "For Students",
    steps: [
      { title: "Create your career profile.", text: "Build a profile showcasing skills, education and goals." },
      { title: "Discover opportunities and improve readiness.", text: "Find relevant roles and strengthen career preparation." },
      { title: "Apply, interview, and progress toward employment.", text: "Track applications, interviews and career milestones." },
    ],
  },
  {
    label: "For Colleges",
    steps: [
      { title: "Set up your placement cell.", text: "Add your institution, departments and student batches." },
      { title: "Connect with employers and plan campus drives.", text: "Invite recruiters and schedule placement drives." },
      { title: "Track placements and improve outcomes.", text: "Monitor offers, placement health and student readiness." },
    ],
  },
  {
    label: "For Employers",
    steps: [
      { title: "Post jobs and internships.", text: "Describe roles, skills and eligibility in minutes." },
      { title: "Discover and match the right talent.", text: "Find candidates and run campus recruitment drives." },
      { title: "Interview, select, and hire.", text: "Track your pipeline from shortlist to offer." },
    ],
  },
];

/** How it works: a centred heading, three journey tabs and three numbered step cards; its id is the menu's "How It Works" link. */
function How() {
  return (
    <section id="how" aria-labelledby="how-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(135deg,#f7fbfe_0%,#f1f9f8_100%)] py-[50px]">
      {/* The large mint circle in the top-right corner */}
      <div aria-hidden="true" className="absolute -right-[150px] -top-[260px] -z-10 h-[580px] w-[580px] rounded-full bg-[#dff6f1]" />

      <div className={WRAP}>
        <Tabs defaultValue="0">
          <div className="mx-auto max-w-5xl text-center lg:max-w-none">
            <p className="text-sm font-semibold uppercase text-[#0f9a9a] md:text-[17px]">{STEPS.eyebrow}</p>
            <h2 id="how-title" className="mt-5 text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#0f2a4a] md:text-5xl lg:whitespace-nowrap lg:text-[clamp(2rem,3.3vw,2.875rem)]">{STEPS.title}</h2>
            <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg text-[#56677a] md:text-xl">{STEPS.text}</p>
          </div>

          <div className="mt-10 flex justify-center">
            <TabsList variant="soft" aria-label="How it works for" className="grid w-full max-w-[744px] grid-cols-3 gap-2 overflow-visible rounded-2xl bg-white p-2 shadow-[0_12px_30px_-24px_rgba(15,42,74,0.3)]">
              {STEP_TABS.map((g, i) => (
                <TabsTrigger key={g.label} value={String(i)} className="h-[54px] rounded-xl bg-[#eef6f6] px-2 text-[15px] font-bold text-[#0f2a4a] hover:bg-[#e3f1f1] data-[state=active]:bg-[#0c2350] data-[state=active]:text-white data-[state=active]:before:hidden sm:text-lg">
                  {g.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {STEP_TABS.map((g, i) => (
            // Every tab stays in the page, so search engines find its text.
            <TabsContent key={g.label} value={String(i)} forceMount className="mx-auto mt-9 max-w-[1245px] data-[state=inactive]:hidden data-[state=active]:animate-in data-[state=active]:fade-in-0">
              <ol className="space-y-8">
                {g.steps.map((st, n) => (
                  <li key={st.title} className="flex items-center gap-6 rounded-[20px] bg-white px-6 py-[30px] shadow-[0_18px_40px_-32px_rgba(15,42,74,0.25)] sm:gap-12 sm:px-12">
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#dff4f0] text-2xl font-bold tabular-nums text-[#0e7c86] sm:h-[100px] sm:w-[100px] sm:text-[34px]">{String(n + 1).padStart(2, "0")}</span>
                    <div>
                      <h3 className="text-xl font-bold leading-snug tracking-tight text-[#0f2a4a] sm:text-[26px]">{st.title}</h3>
                      <p className="mt-3 text-base text-[#56677a] sm:text-[19px]">{st.text}</p>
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

/** Career & recruitment intelligence on /dummy: written here rather than in Content & CMS while the design is tried out. */
const INTEL = {
  eyebrow: "AI-Powered Career & Recruitment Intelligence",
  title: "Smarter Decisions. Better Career Outcomes.",
  text: "Actionable insights tailored to students, colleges and employers.",
  button: "Explore TalentSphere Intelligence",
  // Down to Three Portals. One Ecosystem. in the hero (dummy-hero.tsx)
  href: "#portals",
};

/** One card per audience: a health score ring, an insight bar and a copilot panel, in the card's own tint. */
const INTEL_CARDS: { title: string; score: string; value: number; insight: string; bar: number; copilot: string; tint: string }[] = [
  { title: "Students", score: "Career Health Score", value: 76, insight: "Skill Gap Insights", bar: 65, copilot: "AI Career Copilot", tint: "bg-[#e8f5fb]" },
  { title: "Colleges", score: "Placement Health Score", value: 82, insight: "Placement Bottlenecks", bar: 72, copilot: "AI Placement Copilot", tint: "bg-[#e3f6f2]" },
  { title: "Employers", score: "Recruitment Health Score", value: 79, insight: "Hiring Bottlenecks", bar: 78, copilot: "Recruitment Insights", tint: "bg-[#eef7e7]" },
];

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

/** Intelligence: a centred heading over three score cards and a button. */
function Intelligence() {
  return (
    <section id="intelligence" aria-labelledby="intelligence-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(135deg,#f7fbfe_0%,#f1f9f8_100%)] py-[50px]">
      {/* The large mint circle in the top-right corner */}
      <div aria-hidden="true" className="absolute -right-[150px] -top-[260px] -z-10 h-[580px] w-[580px] rounded-full bg-[#dff6f1]" />

      <div className={WRAP}>
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-sm font-semibold uppercase text-[#0f9a9a] md:text-[17px]">{INTEL.eyebrow}</p>
          <h2 id="intelligence-title" className="mt-5 text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#0f2a4a] md:text-5xl">{INTEL.title}</h2>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg text-[#56677a] md:text-xl">{INTEL.text}</p>
        </div>

        <ul className="mx-auto mt-14 grid max-w-xl gap-10 md:mt-16 lg:max-w-none lg:grid-cols-3">
          {INTEL_CARDS.map((c) => (
            <li key={c.title} className="flex flex-col rounded-[24px] bg-white p-[18px] pb-10 shadow-[0_18px_40px_-30px_rgba(15,42,74,0.25)]">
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
                  <p className="mt-1.5 text-base text-[#56677a]">View personalized recommendations</p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-9 flex justify-center">
          <a href={INTEL.href} className="inline-flex h-[62px] w-full max-w-[460px] items-center justify-center gap-2 rounded-xl bg-[#0c2350] px-6 text-lg font-bold text-white transition-colors hover:bg-[#13306e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c2350] focus-visible:ring-offset-2 sm:text-[21px]">
            {INTEL.button} <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}

/** The student sign-in, where this section's jobs and button lead. */
const STUDENT_SIGN_IN = "/login?as=student";

/** Jobs, internships & campus opportunities on /dummy: written here rather than in Content & CMS while the design is tried out. */
const OPPS = {
  eyebrow: "Jobs, Internships & Campus Opportunities",
  title: "Explore Opportunities That Move Careers Forward",
  text: "Discover relevant opportunities from employers and institutions.",
  placeholder: "Search by Job Title, Skill, Company, or Location",
  search: "Search Jobs",
  button: "Explore Opportunities",
  href: STUDENT_SIGN_IN,
  jobs: "Open in the portal now",
};

/** Three cards on the first row and two centred under them on computers. */
const OPP_CARDS: { tag: string; title: string; text: string; href: string }[] = [
  { tag: "Job Search", title: "Latest Job Opportunities", text: "Explore current roles and openings.", href: "/student/jobs" },
  { tag: "Internships", title: "Internship Opportunities", text: "Find practical industry experience.", href: "/student/internships" },
  { tag: "Campus Drives", title: "Campus Placement Drives", text: "Discover institution-led hiring events.", href: "/student/drives" },
  { tag: "Early Careers", title: "Entry-Level Positions", text: "Start your professional journey.", href: "/student/jobs?experience=0" },
  { tag: "Employers", title: "Featured Employers", text: "Explore organizations recruiting talent.", href: "/student/jobs" },
];

const EMPLOYMENT: Record<string, string> = { FULL_TIME: "Full-time", PART_TIME: "Part-time", INTERNSHIP: "Internship", CONTRACT: "Contract" };
const WORK_MODE: Record<string, string> = { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "On-site" };

/** "₹4,00,000 – ₹6,00,000" a year, or an internship's stipend a month; nothing when neither was given. */
function pay(j: OpenJobPreview) {
  if (j.employmentType === "INTERNSHIP" && j.stipend) return `${formatMoney(j.stipend, j.currency)} / month`;
  return j.salaryMin || j.salaryMax ? formatSalaryRange(j.salaryMin, j.salaryMax, j.currency) : null;
}

/** One open job: its title, company and terms. It goes to the student sign-in, and from there straight to the job. */
function OpenJobCard({ j }: { j: OpenJobPreview }) {
  const salary = pay(j);
  return (
    <li className="w-full sm:w-[calc((100%-50px)/2)] lg:w-[calc((100%-100px)/3)]">
      <Link href={`${STUDENT_SIGN_IN}&next=${encodeURIComponent(`/student/jobs/${j.id}`)}`} className="group flex h-full flex-col rounded-[20px] bg-white px-6 pb-6 pt-[22px] shadow-[0_18px_40px_-32px_rgba(15,42,74,0.25)] ring-1 ring-transparent transition hover:ring-[#0f9a9a]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f9a9a]">
        <span className="inline-flex h-8 w-fit items-center rounded-lg bg-[#e3f4f2] px-3 text-sm font-bold uppercase text-[#0e7c86]">{EMPLOYMENT[j.employmentType] ?? "Job"}</span>
        <h3 className="mt-5 line-clamp-2 text-xl font-bold tracking-tight text-[#0f2a4a]">{j.title}</h3>
        <p className="mt-1.5 truncate text-base font-semibold text-[#4a5b6e]">{j.company}</p>
        <p className="mt-4 flex items-start gap-2 text-base text-[#56677a]">
          <MapPin aria-hidden="true" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#0f9a9a]" />
          <span className="line-clamp-1">{[j.location, WORK_MODE[j.workMode]].filter(Boolean).join(" · ")}</span>
        </p>
        {salary && <p className="mt-1.5 text-base text-[#56677a]">{salary}</p>}
        <span className="mt-auto pt-5 text-[17px] font-bold text-[#0e8a8a] group-hover:underline">
          Sign in to apply <span aria-hidden="true">→</span>
        </span>
      </Link>
    </li>
  );
}

/** Opportunities: a centred heading, a job search bar, five opportunity cards, the jobs open now and a button. */
function Opportunities({ jobs }: { jobs: OpenJobPreview[] }) {
  return (
    <section id="opportunities" aria-labelledby="opportunities-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(135deg,#f7fbfe_0%,#f1f9f8_100%)] py-[50px]">
      {/* The large mint circle in the top-right corner */}
      <div aria-hidden="true" className="absolute -right-[150px] -top-[260px] -z-10 h-[580px] w-[580px] rounded-full bg-[#dff6f1]" />

      <div className={WRAP}>
        <div className="mx-auto max-w-5xl text-center lg:max-w-none">
          <p className="text-sm font-semibold uppercase text-[#0f9a9a] md:text-[17px]">{OPPS.eyebrow}</p>
          <h2 id="opportunities-title" className="mt-5 text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#0f2a4a] md:text-5xl lg:whitespace-nowrap lg:text-[clamp(2rem,3.3vw,2.875rem)]">{OPPS.title}</h2>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg text-[#56677a] md:text-xl">{OPPS.text}</p>
        </div>

        {/* The search goes to Find Jobs with the keyword filled in */}
        <form action="/student/jobs" role="search" className="mx-auto mt-14 flex max-w-[1318px] flex-col gap-3 rounded-[20px] bg-white p-4 shadow-[0_12px_30px_-24px_rgba(15,42,74,0.3)] sm:flex-row sm:gap-[18px] sm:p-[18px]">
          <label className="flex h-[60px] flex-1 items-center gap-4 rounded-xl bg-[#f4f8f9] px-6 sm:h-[68px] sm:gap-6 sm:px-8">
            <Search aria-hidden="true" className="h-6 w-6 shrink-0 text-[#0f9a9a]" strokeWidth={2.2} />
            <span className="sr-only">Search jobs</span>
            <input type="search" name="q" placeholder={OPPS.placeholder} className="h-full w-full min-w-0 bg-transparent text-lg text-[#0f2a4a] outline-none placeholder:text-[#6b7a8c] sm:text-xl" />
          </label>
          <button type="submit" className="h-[60px] shrink-0 rounded-xl bg-[#0c2350] px-10 text-lg font-bold text-white transition-colors hover:bg-[#13306e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c2350] focus-visible:ring-offset-2 sm:h-[68px] sm:w-[220px] sm:text-[21px]">{OPPS.search}</button>
        </form>

        <ul className="mx-auto mt-[52px] flex max-w-xl flex-wrap justify-center gap-6 sm:max-w-none sm:gap-x-[50px] sm:gap-y-10">
          {OPP_CARDS.map((c) => (
            <li key={c.title} className="flex w-full flex-col rounded-[20px] bg-white px-6 pb-7 pt-[22px] shadow-[0_18px_40px_-32px_rgba(15,42,74,0.25)] sm:w-[calc((100%-50px)/2)] lg:w-[calc((100%-100px)/3)]">
              <span className="inline-flex h-9 w-fit min-w-[144px] items-center justify-center rounded-xl bg-[#e3f4f2] px-2 text-[15px] font-bold uppercase text-[#0e7c86]">{c.tag}</span>
              <h3 className="mt-[30px] text-2xl font-bold tracking-tight text-[#0f2a4a]">{c.title}</h3>
              <p className="mt-4 text-lg text-[#56677a]">{c.text}</p>
              <Link href={c.href} className="mt-5 w-fit text-[19px] font-bold text-[#0e8a8a] hover:underline">
                Explore <span aria-hidden="true">→</span><span className="sr-only"> {c.title}</span>
              </Link>
            </li>
          ))}
        </ul>

        {jobs.length > 0 && (
          <div className="mt-[52px]">
            <h3 className="text-center text-2xl font-bold tracking-tight text-[#0f2a4a] md:text-[28px]">{OPPS.jobs}</h3>
            {/* Spaced like the cards above, a short last row centred */}
            <ul className="mx-auto mt-8 flex max-w-xl flex-wrap justify-center gap-6 sm:max-w-none sm:gap-x-[50px] sm:gap-y-10">
              {jobs.map((j) => <OpenJobCard key={j.id} j={j} />)}
            </ul>
          </div>
        )}

        <div className="mt-10 flex justify-center">
          <Link href={OPPS.href} className="inline-flex h-[60px] w-full max-w-[416px] items-center justify-center gap-2 rounded-xl bg-[#0c2350] px-6 text-lg font-bold text-white transition-colors hover:bg-[#13306e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c2350] focus-visible:ring-offset-2 sm:text-[21px]">
            {OPPS.button} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Why Talentsphere on /dummy: written here rather than in Content & CMS while the design is tried out. */
const WHY = {
  eyebrow: "Why Talentsphere?",
  title: "One Platform. Endless Career Possibilities.",
  text: "Everything students, colleges and employers need to move forward, together.",
};

/**
 * The six reasons, each in one of the site's colours: `tile` is the icon's resting tile, `solid` the tile on hover
 * and the bar under the text.
 */
const WHY_CARDS: { icon: LucideIcon; title: string; text: string; tile: string; solid: string }[] = [
  { icon: Target, title: "Smart Career Matching", text: "Connect students with relevant jobs and internships.", tile: "bg-teal-50 text-teal-700 ring-teal-700/10", solid: "from-teal-500 to-teal-700" },
  { icon: Bot, title: "AI-Powered Career Guidance", text: "Personalized recommendations for career development.", tile: "bg-blue-50 text-[#3b6cf0] ring-[#3b6cf0]/10", solid: "from-[#5b85f5] to-[#2f59d6]" },
  { icon: ChartNoAxesCombined, title: "Career & Placement Intelligence", text: "Actionable insights for students, colleges, and employers.", tile: "bg-indigo-50 text-[#13204a] ring-[#13204a]/10", solid: "from-[#24366e] to-[#13204a]" },
  { icon: BriefcaseBusiness, title: "Simplified Recruitment", text: "Manage hiring from discovery to selection.", tile: "bg-emerald-50 text-emerald-600 ring-emerald-600/10", solid: "from-emerald-400 to-emerald-600" },
  { icon: Landmark, title: "Campus-to-Career Connection", text: "Connect academic talent with industry opportunities.", tile: "bg-cyan-50 text-cyan-700 ring-cyan-700/10", solid: "from-cyan-500 to-cyan-700" },
  { icon: Network, title: "Connected Ecosystem", text: "Bring students, colleges, and employers together.", tile: "bg-sky-50 text-sky-700 ring-sky-700/10", solid: "from-sky-500 to-[#3b6cf0]" },
];

/** Why choose us: a centred heading over six reason cards, three across on computers. */
function Why() {
  return (
    <section id="why" aria-labelledby="why-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#f7fbff_30%,#f4fbf9_100%)] py-[50px]">
      {/* Two soft circles in the corners, as on the reference */}
      <div aria-hidden="true" className="absolute -right-40 -top-40 -z-10 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.22),rgba(45,212,191,0.06)_60%,transparent_72%)]" />
      <div aria-hidden="true" className="absolute -bottom-48 -left-40 -z-10 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(59,108,240,0.14),rgba(59,108,240,0.04)_60%,transparent_72%)]" />
      <div aria-hidden="true" className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(50%_40%_at_50%_20%,black,transparent)]" />

      <div className={WRAP}>
        {/* Wide enough for the heading on one line on computers */}
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-sm font-semibold uppercase text-brand-teal md:text-base">{WHY.eyebrow}</p>
          <h2 id="why-title" className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.1] tracking-tight text-foreground md:text-5xl md:leading-[1.1]">{WHY.title}</h2>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground md:text-xl">{WHY.text}</p>
        </div>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 md:mt-16 lg:grid-cols-3 lg:gap-6">
          {WHY_CARDS.map((c) => (
            <li key={c.title} className="group relative isolate flex flex-col overflow-hidden rounded-[28px] bg-white/85 p-5 shadow-[0_24px_50px_-34px_rgba(15,35,90,0.35)] ring-1 ring-black/[0.05] backdrop-blur transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_34px_64px_-34px_rgba(15,35,90,0.45)]">
              {/* The tile fills with its colour on hover */}
              <span aria-hidden="true" className={`relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl ring-1 ${c.tile}`}>
                <span className={`absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-300 group-hover:opacity-100 ${c.solid}`} />
                <c.icon className="relative h-11 w-11 transition-colors duration-300 group-hover:text-white" strokeWidth={1.6} />
              </span>
              <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-foreground md:text-[1.35rem]">{c.title}</h3>
              <p className="mt-3 text-pretty text-[15px] leading-relaxed text-muted-foreground md:text-base">{c.text}</p>
              {/* The bar under the text grows on hover */}
              <div aria-hidden="true" className="mt-auto pt-5"><span className={`block h-1 w-12 rounded-full bg-gradient-to-r transition-[width] duration-300 group-hover:w-24 ${c.solid}`} /></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Our industry connect. */
function Industries({ s }: Props<"industries">) {
  return (
    <section id="industries" aria-labelledby="industries-title" className="scroll-mt-20 bg-tint py-[50px]">
      <div className={WRAP}>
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
      </div>
    </section>
  );
}

/** Training & skill development: mint gradient, glass chips, framed photo with floating glass. */
function Training({ s }: Props<"training">) {
  return (
    <section id="training" aria-labelledby="training-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#eefaf6_30%,#f2f9f8_70%,#f8f7fb_100%)] py-[50px]">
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
    <section id="corporates" aria-labelledby="corporates-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,#f8f7fb_0%,#f6f4fb_50%,#ffffff_100%)] py-[50px]">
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
 * the website menu's links. `hiring` is the number of verified companies with open jobs, `jobs` the newest open jobs.
 */
export function DummyLandingPage({ content, hiring = 0, jobs = [] }: { content: LandingContent; hiring?: number; jobs?: OpenJobPreview[] }) {
  const c = content.sections;
  const draw: Record<MovableId, (first: boolean) => React.ReactNode> = {
    home: (first) => <DummyHero key="home" hiring={hiring} first={first} />,
    who: () => <Who key="who" />,
    offer: () => <Offer key="offer" />,
    // The intelligence and opportunities sections have no place of their own in Content & CMS yet: they follow How It Works
    how: () => <Fragment key="how"><How /><Intelligence /><Opportunities jobs={jobs} /></Fragment>,
    why: () => <Why key="why" />,
    industries: () => <Industries key="industries" s={c.industries} />,
    training: () => <Training key="training" s={c.training} />,
    corporates: () => <Corporates key="corporates" s={c.corporates} />,
  };
  // Our Industry Connect and Training & Skill Development are left out here (dummy-sections.ts)
  const shown = visibleSections({ ...content, hidden: [...content.hidden, ...DUMMY_HIDDEN] });
  return <>{shown.map((id, i) => draw[id](i === 0))}</>;
}
