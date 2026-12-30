import { Fragment } from "react";
import { ArrowRight, ChartNoAxesColumnIncreasing, CircleCheck, Search, Send, UserRound, type LucideIcon } from "lucide-react";
import { WRAP } from "./marketing";

/** An open book with solid pages (the icon set has only an outlined one). */
function Book({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M11.2 6.2C9.4 4.7 6.8 4 3 4a1 1 0 0 0-1 1v12.5a1 1 0 0 0 1 1c3.7 0 6.3.7 8.2 2.2z" />
      <path d="M12.8 6.2C14.6 4.7 17.2 4 21 4a1 1 0 0 1 1 1v12.5a1 1 0 0 1-1 1c-3.7 0-6.3.7-8.2 2.2z" />
    </svg>
  );
}

const STEPS: { name: string; icon: LucideIcon | typeof Book; look: string }[] = [
  { name: "Build Profile", icon: UserRound, look: "fill-current text-brand-teal" },
  { name: "Explore", icon: Search, look: "text-brand-teal" },
  // A solid circle with a white tick
  { name: "Check Readiness", icon: CircleCheck, look: "fill-brand-teal text-white [&>circle]:stroke-brand-teal" },
  { name: "Learn", icon: Book, look: "text-brand-teal" },
  { name: "Apply", icon: Send, look: "text-brand-teal" },
  { name: "Track Progress", icon: ChartNoAxesColumnIncreasing, look: "text-brand-teal [stroke-width:4]" },
];

const NAVY = "#1d2b5e";
const TEAL = "hsl(var(--brand-teal))";
const ART = "h-auto w-full";

/** Grey text lines of a drawing, each [x, y, width]. */
const lines = (rows: [number, number, number][], fill = "#cfd8ea") => rows.map(([x, y, w]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height="4" rx="2" fill={fill} />);
const tick = (x: number, y: number) => <path key={y} d={`M${x} ${y}l4 4 8-9`} fill="none" stroke={TEAL} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />;

/** A laptop with a resume on it and the AI feedback card in front. */
function ResumeArt() {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={ART}>
      <rect x="18" y="8" width="150" height="112" rx="9" fill={NAVY} />
      <rect x="24" y="14" width="138" height="100" rx="4" fill="#fff" />
      <path d="M24 18a4 4 0 0 1 4-4h130a4 4 0 0 1 4 4v22H24z" fill="#e9e2fb" />
      <text x="33" y="32" fontSize="13" fontWeight="700" fill={NAVY}>Resume</text>
      {lines([[33, 50, 52], [33, 60, 44], [33, 70, 50], [33, 84, 36], [33, 94, 46], [96, 50, 56]])}
      <path d="M6 120h174l-6 9a6 6 0 0 1-5 3H17a6 6 0 0 1-5-3z" fill="#33437c" />
      <rect x="88" y="62" width="108" height="56" rx="9" fill="#f2fdfa" stroke="#bfe9e0" />
      <text x="98" y="81" fontSize="13" fontWeight="700" fill={NAVY}>AI Feedback</text>
      {tick(99, 98)}
      {lines([[118, 92, 64], [118, 102, 46]], "#7fd0c3")}
    </svg>
  );
}

function Tablet({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={ART}>
      <rect x="6" y="8" width="188" height="126" rx="11" fill="#40517f" />
      <rect x="12" y="14" width="176" height="114" rx="6" fill="#fff" />
      {[166, 172, 178].map((x) => <circle key={x} cx={x} cy="24" r="1.6" fill="#a9b6d3" />)}
      {children}
    </svg>
  );
}

/** Two projects, each a picture with its words. */
function PortfolioArt() {
  return (
    <Tablet>
      <circle cx="25" cy="25" r="4" fill={TEAL} />
      {lines([[34, 23, 46]], "#8b9ac0")}
      <rect x="22" y="40" width="74" height="44" rx="4" fill="#9fd4f5" />
      <path d="M22 72l20-18 14 12 16-16 24 20v10a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4z" fill="#2f7f9e" />
      <circle cx="82" cy="50" r="5" fill="#fff" />
      <rect x="104" y="40" width="74" height="44" rx="4" fill="#fbd27a" />
      <path d="M104 84V68h10v-8h10v12h10V56h12v14h10v-7h12v9h10v8a4 4 0 0 1-4 4z" fill="#c9762b" />
      {lines([[22, 92, 60], [22, 101, 70], [22, 110, 42], [104, 92, 56], [104, 101, 70], [104, 110, 48]])}
    </Tablet>
  );
}

/** Finished checks beside a progress ring. */
function LearningArt() {
  return (
    <Tablet>
      {[44, 72, 100].map((y) => (
        <Fragment key={y}>
          <rect x="22" y={y - 11} width="22" height="22" rx="5" fill="#dcf5ef" />
          {tick(27, y)}
          {lines([[52, y - 6, 48], [52, y + 3, 34]])}
        </Fragment>
      ))}
      <circle cx="146" cy="82" r="25" fill="none" stroke="#cdeee6" strokeWidth="12" />
      <circle cx="146" cy="82" r="25" fill="none" stroke={TEAL} strokeWidth="12" pathLength={100} strokeDasharray="72 100" transform="rotate(-90 146 82)" />
    </Tablet>
  );
}

const TOOLS: { title: string; text: string; art: () => React.ReactNode; look: string }[] = [
  { title: "Resume Builder", text: "Create a standout resume with AI feedback.", art: ResumeArt, look: "from-[#e4f5f1] to-[#f0f8fb]" },
  { title: "Project Portfolio", text: "Showcase your projects and achievements.", art: PortfolioArt, look: "from-[#eef5fd] to-[#d9e8fc]" },
  { title: "Learning & Assessments", text: "Skill checks, training and progress tracking.", art: LearningArt, look: "from-[#dff5ef] to-[#e6effc]" },
];

/** /dummy, under the hero: the student's six steps from profile to placement, then the tools for them. Spacing as in dummy-landing-page.tsx. */
export function DummyJourney() {
  return (
    <section id="journey" aria-labelledby="journey-title" className="relative isolate [[data-bg=tint]+&]:pt-0 scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#f7fbff_50%,hsl(var(--tint))_100%)] py-[30px]">
      <div className={WRAP}>
        <div className="text-center">
          <h2 id="journey-title" className="text-balance text-4xl font-bold leading-[1.15] tracking-tight text-[#0f2a4a] md:text-5xl">Your Career Journey Starts Here</h2>
          <p className="mx-auto mt-2 max-w-2xl text-pretty text-lg text-[#56677a] md:text-xl">A simple, guided path from profile to placement.</p>
        </div>

        {/* One row with arrows on computers; two or three columns, read in order, below that */}
        <ol className="mt-[30px] grid grid-cols-2 gap-3 sm:grid-cols-3 lg:flex lg:items-center lg:gap-0">
          {STEPS.map(({ name, icon: Icon, look }, i) => (
            <li key={name} className="flex lg:flex-1 lg:items-center lg:last:flex-[0_1_auto]">
              <div className="flex w-full flex-col items-center gap-2.5 rounded-2xl bg-gradient-to-br from-[#daf3ed] to-[#e6f1fb] px-1 py-5 text-center ring-1 ring-brand-teal/10 lg:w-[134px] lg:shrink-0 xl:w-[164px] 2xl:w-[180px] min-[1800px]:w-[230px]">
                <Icon aria-hidden="true" className={`h-8 w-8 ${look}`} />
                <span className="whitespace-nowrap text-[15px] font-semibold text-[#0f2a4a]">{name}</span>
              </div>
              {i < STEPS.length - 1 && <ArrowRight aria-hidden="true" className="mx-auto hidden h-5 w-5 shrink-0 text-brand-teal lg:block" />}
            </li>
          ))}
        </ol>

        <div className="mt-[30px] grid gap-4 rounded-[28px] bg-gradient-to-r from-[#dcf3ec] via-[#e9f5f8] to-[#dfebfc] p-4 ring-1 ring-brand-teal/10 md:grid-cols-3 xl:grid-cols-[1.02fr_repeat(3,1fr)]">
          <div className="px-2 py-3 md:col-span-3 xl:col-span-1 xl:self-center xl:px-3">
            <h3 className="text-balance text-2xl font-semibold leading-tight tracking-tight text-[#0f2a4a] md:text-[1.75rem]">Build Your Career Toolkit</h3>
            <p className="mt-2 max-w-xl leading-relaxed text-foreground/75">Powerful tools to present your skills, showcase your work, and stay job-ready.</p>
          </div>
          {TOOLS.map(({ title, text, art: Art, look }) => (
            <article key={title} className={`flex items-center gap-4 rounded-[20px] bg-gradient-to-br p-4 shadow-[0_18px_36px_-28px_rgba(15,35,90,0.55)] ring-1 ring-white md:flex-col md:items-start xl:flex-row xl:items-center ${look}`}>
              <div className="w-[44%] max-w-[190px] shrink-0 md:w-full xl:w-[48%]"><Art /></div>
              <div className="min-w-0">
                <h4 className="font-display text-[17px] font-semibold leading-snug text-[#0f2a4a]">{title}</h4>
                <p className="mt-1.5 text-[15px] leading-snug text-foreground/75">{text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
