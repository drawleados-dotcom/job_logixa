import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Bot, BriefcaseBusiness, ChartNoAxesCombined, GraduationCap, Landmark, Target } from "lucide-react";
import { SITE_IMAGES } from "@/lib/site-images";
import { LogoMark } from "@/components/brand/logo";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WRAP } from "./marketing";

/**
 * The /home-demo page: how Talentsphere connects students, colleges and employers, one idea per section. Its words
 * are written here rather than in Content & CMS while the design is tried out. The sections' ids are the menu's
 * links (demo-page.ts).
 *
 * Each group keeps one colour down the page: students sky, colleges mint, employers lime. Small teal text uses
 * TEAL_TEXT, darker than the logo's teal, so it stays readable on white and on the tints.
 */
const TEAL_TEXT = "text-[#0a6f67]";

type GroupKey = "students" | "colleges" | "employers";
const GROUPS: { key: GroupKey; name: string; line: string; button: string; href: string; icon: LucideIcon; tint: string }[] = [
  { key: "students", name: "Students", line: "Find jobs and internships.", button: "Explore Opportunities", href: "/jobs", icon: GraduationCap, tint: "bg-[#cde6fb]" },
  { key: "colleges", name: "Colleges", line: "Manage placements and campus drives.", button: "Register Your College", href: "/register?type=COLLEGE", icon: Landmark, tint: "bg-[#c4f0e3]" },
  { key: "employers", name: "Employers", line: "Find and hire new talent.", button: "Hire Talent", href: "/register?type=COMPANY", icon: BriefcaseBusiness, tint: "bg-[#d9f29b]" },
];

/** A group's call to action: its label, then an arrow in a lime box. */
function GroupButton({ group, className = "" }: { group: (typeof GROUPS)[number]; className?: string }) {
  return (
    <Link href={group.href} className={`group/btn inline-flex min-h-[52px] items-center justify-between gap-4 rounded-xl bg-brand-navy py-1.5 pl-5 pr-1.5 text-base font-semibold text-white transition-colors hover:bg-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2 ${className}`}>
      {group.button}
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#c6ec6a] text-brand-navy"><ArrowRight className="h-5 w-5 transition-transform group-hover/btn:translate-x-0.5" /></span>
    </Link>
  );
}

function Heading({ id, label, title, text, dark = false }: { id: string; label: string; title: string; text?: string; dark?: boolean }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className={`text-base font-semibold ${dark ? "text-[#c6ec6a]" : TEAL_TEXT}`}>{label}</p>
      <h2 id={id} className={`mt-3 text-balance text-[2rem] font-bold leading-[1.1] tracking-tight sm:text-4xl lg:text-5xl lg:leading-[1.08] ${dark ? "text-white" : "text-brand-navy"}`}>{title}</h2>
      {text && <p className={`mx-auto mt-4 max-w-2xl text-pretty text-lg leading-relaxed ${dark ? "text-[#d3def8]" : "text-foreground/75"}`}>{text}</p>}
    </div>
  );
}

/**
 * The connection picture, on a 600 × 460 grid: the SVG lines use its units and everything else sits at the same
 * spots in percent, so it stays aligned at every size. The arrows run round the three groups; the dashed lines
 * join each one to Talentsphere in the middle.
 */
const at = (x: number, y: number) => ({ left: `${x / 6}%`, top: `${y / 4.6}%` });
const SCENES = [
  { name: "Students", image: SITE_IMAGES.ecoStudents, x: 190, y: 0, w: 220, label: [300, 158] },
  { name: "Colleges", image: SITE_IMAGES.ecoCollege, x: 0, y: 312, w: 232, label: [116, 424] },
  { name: "Employers", image: SITE_IMAGES.ecoEmployers, x: 392, y: 258, w: 208, label: [496, 424] },
] as const;
const ARROWS = [
  { d: "M84 300 C78 190 110 120 182 92", label: "prepare", x: 98, y: 190 },
  { d: "M418 92 C490 118 520 170 516 246", label: "apply", x: 502, y: 160 },
  { d: "M386 372 L246 372", label: "campus drives", x: 314, y: 344 },
];
const SPOKES = ["M300 178 L300 206", "M262 272 L206 312", "M338 272 L396 306"];

function Connection() {
  return (
    <div role="img" aria-label="Colleges prepare students, students apply to employers, and employers hold campus drives at colleges. TalentSphere connects all three." className="relative mx-auto aspect-[600/460] w-full max-w-[600px]">
      <svg viewBox="0 0 600 460" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible" fill="none">
        <defs>
          <marker id="demo-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" className="fill-brand-teal" /></marker>
        </defs>
        {ARROWS.map((a) => <path key={a.d} d={a.d} className="stroke-brand-teal" strokeWidth="3.5" strokeLinecap="round" markerEnd="url(#demo-arrow)" />)}
        {SPOKES.map((d) => <path key={d} d={d} className="animate-flow stroke-brand-navy/50" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 8" />)}
      </svg>
      {SCENES.map((s) => (
        <Image key={s.name} src={s.image.src} alt="" width={s.image.width} height={s.image.height} priority style={{ ...at(s.x, s.y), width: `${s.w / 6}%` }} className="absolute h-auto" />
      ))}
      <span style={at(300, 248)} className="absolute flex aspect-square w-[15%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[0_14px_34px_-12px_rgba(1,32,112,0.5)] ring-4 ring-[#c6ec6a]"><LogoMark className="h-auto w-[62%]" priority /></span>
      {SCENES.map((s) => (
        <span key={s.name} style={at(s.label[0], s.label[1])} className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-brand-navy px-3 py-1 text-xs font-semibold text-white sm:px-4 sm:py-1.5 sm:text-sm">{s.name}</span>
      ))}
      {ARROWS.map((a) => (
        <span key={a.label} style={at(a.x, a.y)} className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-xs font-semibold shadow-sm ring-1 ring-brand-teal/30 sm:px-3 sm:py-1 sm:text-sm ${TEAL_TEXT}`}>{a.label}</span>
      ))}
    </div>
  );
}

/** What it is on the left, the connection picture on the right, then one card and one button per group. */
function Hero() {
  return (
    <section id="home" aria-labelledby="home-title" className="scroll-mt-24 overflow-clip bg-[linear-gradient(180deg,#eef6fe_0%,#f6fbfd_60%,#ffffff_100%)] pb-14 pt-8 md:pb-20 lg:pt-10">
      <div className={WRAP}>
        <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
          <div className="text-center lg:text-left">
            <p className={`text-base font-semibold ${TEAL_TEXT}`}>Students · Colleges · Employers</p>
            <h1 id="home-title" className="mt-4 text-balance text-[2.6rem] font-bold leading-[1.04] tracking-tight text-brand-navy sm:text-6xl xl:text-[4.25rem]">Where talent meets opportunity</h1>
            <p className="mx-auto mt-5 max-w-xl text-pretty text-lg leading-relaxed text-foreground/80 lg:mx-0 lg:text-xl lg:leading-relaxed">TalentSphere connects students looking for work, colleges managing placements, and employers ready to hire, all in one place.</p>
          </div>
          <div className="lg:mx-auto lg:w-full lg:max-w-[500px]"><Connection /></div>
        </div>

        <ul className="mt-8 grid gap-4 md:grid-cols-3 lg:gap-5">
          {GROUPS.map((g) => (
            <li key={g.key} className={`flex flex-col rounded-3xl p-5 lg:p-6 ${g.tint}`}>
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-brand-navy"><g.icon className="h-6 w-6" /></span>
                <h2 className="text-2xl font-bold tracking-tight text-brand-navy">{g.name}</h2>
              </div>
              <p className="mb-5 mt-3 text-base text-foreground/85">{g.line}</p>
              <GroupButton group={g} className="mt-auto w-full" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const EXCHANGE: Record<GroupKey, { gives: string; gets: string }> = {
  students: { gives: "Skills, ideas and the drive to start a career.", gets: "Jobs, internships and career guidance." },
  colleges: { gives: "Students who are prepared for work.", gets: "Direct links to employers and campus drives." },
  employers: { gives: "Jobs, internships and campus drives.", gets: "Candidates who match the role." },
};

/** What each group gives the others, and what it gets back. */
function Ecosystem() {
  return (
    <section id="who" aria-labelledby="who-title" className="scroll-mt-20 bg-card py-16 md:py-24">
      <div className={WRAP}>
        <Heading id="who-title" label="The ecosystem" title="Three groups. One connected platform." text="Each group has something the others need. TalentSphere brings them together." />
        <ul className="mt-12 grid gap-5 lg:grid-cols-3">
          {GROUPS.map((g) => (
            <li key={g.key} className={`flex flex-col rounded-[28px] p-6 md:grid md:grid-cols-[13rem_1fr] md:items-center md:gap-6 lg:flex lg:items-stretch lg:gap-0 lg:p-7 ${g.tint}`}>
              <div className="flex items-center gap-3">
                <g.icon aria-hidden="true" className="h-8 w-8 text-brand-navy" />
                <h3 className="text-2xl font-bold tracking-tight text-brand-navy lg:text-[1.75rem]">{g.name}</h3>
              </div>
              <dl className="mt-6 grid flex-1 gap-3 md:mt-0 md:grid-cols-2 lg:mt-7 lg:grid-cols-1">
                {([["They give", EXCHANGE[g.key].gives], ["They get", EXCHANGE[g.key].gets]] as const).map(([term, text]) => (
                  <div key={term} className="rounded-2xl bg-white p-5">
                    <dt className={`text-sm font-bold ${TEAL_TEXT}`}>{term}</dt>
                    <dd className="mt-1.5 text-lg leading-snug text-foreground">{text}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const SERVICES: { title: string; text: string; image: { src: string; alt: string }; focus: string }[] = [
  { title: "Jobs and internships", text: "Search openings and apply in one place.", image: SITE_IMAGES.offerJobs, focus: "50% 30%" },
  { title: "Industry training", text: "Build the skills employers ask for.", image: SITE_IMAGES.offerTraining, focus: "50% 40%" },
  { title: "Live projects", text: "Get hands-on experience before your first job.", image: SITE_IMAGES.offerProjects, focus: "50% 40%" },
  { title: "Campus recruitment", text: "Plan drives that bring employers to colleges.", image: SITE_IMAGES.campusStudents, focus: "50% 50%" },
];

function Services() {
  return (
    <section id="offer" aria-labelledby="offer-title" className="scroll-mt-20 bg-[#f1f6fc] py-16 md:py-24">
      <div className={WRAP}>
        <Heading id="offer-title" label="What you can do" title="From learning to your first job" />
        <ul className="mt-12 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s) => (
            <li key={s.title}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-[#cde6fb]">
                <Image src={s.image.src} alt={s.image.alt} fill sizes="(min-width: 1024px) 310px, (min-width: 640px) 50vw, 100vw" style={{ objectPosition: s.focus }} className="object-cover" />
              </div>
              <h3 className="mt-5 text-xl font-bold tracking-tight text-brand-navy">{s.title}</h3>
              <p className="mt-1.5 text-base leading-relaxed text-foreground/75">{s.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const TOOLS: { who: string; title: string; text: string; icon: LucideIcon; tile: string }[] = [
  { who: "For students", title: "AI Career Copilot", text: "Personal guidance on your skills, resume and next step.", icon: Bot, tile: "bg-[#cde6fb]" },
  { who: "For colleges", title: "Placement Health Score", text: "See how placements are going and where to improve.", icon: ChartNoAxesCombined, tile: "bg-[#c4f0e3]" },
  { who: "For employers", title: "AI candidate matching", text: "Find the candidates who fit the role you posted.", icon: Target, tile: "bg-[#c6ec6a]" },
];

function Tools() {
  return (
    <section id="tools" aria-labelledby="tools-title" className="scroll-mt-20 bg-brand-navy py-16 md:py-24">
      <div className={WRAP}>
        <Heading dark id="tools-title" label="Smart tools" title="Helpful tools for every group" text="Clear guidance, so everyone knows what to do next." />
        <ul className="mt-12 grid gap-5 md:grid-cols-3">
          {TOOLS.map((t) => (
            <li key={t.title} className="rounded-[28px] bg-white/[0.08] p-6 ring-1 ring-white/15 lg:p-8">
              <span aria-hidden="true" className={`flex h-14 w-14 items-center justify-center rounded-2xl text-brand-navy ${t.tile}`}><t.icon className="h-7 w-7" /></span>
              <p className="mt-6 text-base text-[#d3def8]">{t.who}</p>
              <h3 className="mt-1 text-2xl font-bold tracking-tight text-white">{t.title}</h3>
              <p className="mt-3 text-base leading-relaxed text-[#d3def8]">{t.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS: Record<GroupKey, [title: string, text: string][]> = {
  students: [["Create your profile", "Add your skills, education and goals."], ["Find opportunities", "See jobs and internships, and improve your readiness."], ["Apply and get hired", "Track your applications and interviews."]],
  colleges: [["Set up your placement cell", "Add your departments and student batches."], ["Connect with employers", "Invite employers and plan campus drives."], ["Track placements", "Follow offers and student readiness."]],
  employers: [["Post your openings", "Describe the job, skills and eligibility."], ["Find the right people", "Review matched candidates and run campus drives."], ["Interview and hire", "Follow every candidate from shortlist to offer."]],
};

function How() {
  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-20 bg-card py-16 md:py-24">
      <div className={WRAP}>
        <Heading id="how-title" label="How it works" title="Get started in three steps" />
        <Tabs defaultValue="students">
          <TabsList variant="soft" aria-label="How it works for" className="mx-auto mt-9 grid w-full max-w-[480px] grid-cols-3 gap-1.5 rounded-2xl bg-[#eaf1fa] p-1.5">
            {GROUPS.map((g) => (
              <TabsTrigger key={g.key} value={g.key} className="h-12 rounded-xl bg-transparent px-2 text-base font-semibold text-brand-navy hover:bg-white data-[state=active]:bg-brand-navy data-[state=active]:text-white data-[state=active]:before:hidden">{g.name}</TabsTrigger>
            ))}
          </TabsList>
          {GROUPS.map((g) => (
            // Every tab stays in the page, so search engines find its text.
            <TabsContent key={g.key} value={g.key} forceMount className="mt-8 rounded-[28px] data-[state=inactive]:hidden focus-visible:ring-2 focus-visible:ring-ring">
              <ol className="grid gap-4 md:grid-cols-3 lg:gap-5">
                {STEPS[g.key].map(([title, text], i) => (
                  <li key={title} className={`flex gap-5 rounded-[28px] p-6 md:flex-col md:gap-10 lg:p-8 ${g.tint}`}>
                    <span aria-hidden="true" className="w-9 shrink-0 text-5xl font-bold leading-none tracking-tight text-brand-navy md:text-7xl">{i + 1}</span>
                    <div>
                      <h3 className="text-xl font-bold tracking-tight text-brand-navy lg:text-2xl">{title}</h3>
                      <p className="mt-1.5 text-base leading-relaxed text-foreground/85">{text}</p>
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

function Start() {
  return (
    <section id="start" aria-labelledby="start-title" className="scroll-mt-20 bg-[#c6ec6a] py-16 md:py-24">
      <div className={`${WRAP} text-center`}>
        <h2 id="start-title" className="text-balance text-4xl font-bold leading-[1.05] tracking-tight text-brand-navy md:text-6xl">Ready to start?</h2>
        <p className="mt-4 text-lg text-foreground/85">Choose the one that fits you.</p>
        <div className="mx-auto mt-9 flex max-w-sm flex-col gap-3 md:max-w-none md:flex-row md:justify-center">
          {GROUPS.map((g) => <GroupButton key={g.key} group={g} />)}
        </div>
      </div>
    </section>
  );
}

export function DemoLandingPage() {
  return <><Hero /><Ecosystem /><Services /><Tools /><How /><Start /></>;
}
