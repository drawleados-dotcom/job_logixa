import Image from "next/image";
import Link from "next/link";
import { Archivo } from "next/font/google";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ArrowUpRight, Check, FileText, GraduationCap, Landmark, Rocket } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import s from "./demo.module.css";

/**
 * The /home-demo page, after the supplied TalentSphere design. Its words are written here rather than in Content &
 * CMS while the design is tried out. Styles: demo.module.css; header: demo-header.tsx.
 */

/** The design's typeface, for the whole page, header and footer included. */
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"] });
const FONT_CSS = `body{--font-sans:${archivo.style.fontFamily};--font-display:${archivo.style.fontFamily}}`;

const JOBS = "/jobs";
const STUDENT = "/register?type=STUDENT";
const COLLEGE = "/register?type=COLLEGE";
const COMPANY = "/register?type=COMPANY";
const photo = (name: string) => `/images/site/demo-${name}.webp`;

function Button({ href, tone, children }: { href: string; tone: "limeBtn" | "inkBtn" | "whiteBtn" | "heroWhite"; children: React.ReactNode }) {
  return <Link href={href} className={`${s.btn} ${s[tone]}`}>{children}<i aria-hidden="true"><ArrowRight /></i></Link>;
}

/** Label, a heading in two tones, and a line under it. */
function Heading({ label, title, text, id, side = false, children }: { label: string; title: [string, string]; text?: string; id: string; side?: boolean; children?: React.ReactNode }) {
  return (
    <div className={side ? s.side : s.mid}>
      <p className={s.pill}>{label}</p>
      <h2 id={id}><span className={s.dim}>{title[0]}</span> <span>{title[1]}</span></h2>
      {text && <p className={s.lead}>{text}</p>}
      {children}
    </div>
  );
}

/** One way in for each audience, straight under the headline. */
function Hero() {
  return (
    <section id="home" aria-labelledby="home-title" className={s.hero}>
      <div className={s.wrap}>
        <h1 id="home-title"><span className={s.dim}>Where talent</span> <span>meets opportunity.</span></h1>
        <p className={s.lead}>One platform that connects students starting careers, colleges managing placements, and employers hiring new talent.</p>
        <div className={s.cta}>
          <Button href={JOBS} tone="limeBtn">Explore Opportunities</Button>
          <Button href={COLLEGE} tone="heroWhite">Register Your College</Button>
          <Button href={COMPANY} tone="inkBtn">Hire Talent</Button>
        </div>
        <div className={s.stage}>
          <Image src={photo("hero")} alt="Six college friends laughing together around a table" fill priority sizes="(min-width: 1440px) 1312px, 92vw" />
          <div className={s.chips}><a className={s.pill} href="#students">For students</a><a className={s.pill} href="#colleges">For colleges</a><a className={s.pill} href="#employers">For employers</a></div>
        </div>
      </div>
    </section>
  );
}

const TICKER: [LucideIcon, string][] = [
  [Rocket, "Bridging the gap between education and employment"],
  [GraduationCap, "Students: jobs, internships and campus drives, all in one place"],
  [FileText, "Build a resume and portfolio recruiters notice"],
  [Landmark, "Colleges: run placements and campus drives together"],
];

function Ticker() {
  return (
    <div className={s.tick}>
      {/* Two equal halves: the animation moves by one, so the loop has no visible seam. Only the first is read out. */}
      <div>
        {[0, 1].map((half) => (
          <ul key={half} aria-hidden={half === 1 || undefined}>
            {TICKER.map(([Icon, text]) => <li key={text}><Icon aria-hidden="true" />{text}</li>)}
          </ul>
        ))}
      </div>
    </div>
  );
}

const AUDIENCES: { id: "students" | "colleges" | "employers"; line: string; points: string[]; button: string; href: string; image: string; alt: string }[] = [
  {
    id: "students", line: "Build skills. Discover opportunities. Launch your career.", button: "Explore Opportunities", href: JOBS, image: "students", alt: "Two students working on a laptop together on a campus bench",
    points: ["Jobs and internships", "AI Career Copilot", "Career Readiness Score", "Resume building and optimization", "Skill gap analysis", "Application and interview tracking"],
  },
  {
    id: "colleges", line: "Empower students. Accelerate placements.", button: "Register Your College", href: COLLEGE, image: "colleges", alt: "Graduates in gowns raising their caps in front of their college",
    points: ["Student placement management", "Employer and campus-drive connections", "College Placement Health Score", "AI Placement Copilot", "Placement analytics", "Student career readiness monitoring"],
  },
  {
    id: "employers", line: "Discover talent. Simplify hiring. Build stronger teams.", button: "Hire Talent", href: COMPANY, image: "employers", alt: "Hiring team reviewing a candidate file together",
    points: ["Job and internship posting", "AI-assisted candidate matching", "Campus recruitment", "Recruitment Health Score", "Hiring Bottleneck Detector", "Recruitment pipeline analytics"],
  },
];

function Ecosystem() {
  return (
    <section id="who" aria-labelledby="who-title" className={s.eco}>
      <div className={s.wrap}>
        <Heading id="who-title" label="Who we empower" title={["Empowering talent.", "Enabling success."]} text="Colleges prepare students. Students apply to employers. Employers bring jobs to campuses.">
          <div className={s.jump}><span>I am a</span><a href="#students">Student</a><a href="#colleges">College</a><a href="#employers">Employer</a></div>
        </Heading>
        {AUDIENCES.flatMap((a) => [
          // The link's target is beside the card, not on it: a card that is stuck to the top can't be scrolled to
          <span key={`${a.id}-link`} id={a.id} className={s.anchor} />,
          <article key={a.id} aria-labelledby={`${a.id}-title`} className={`${s.who} ${s[a.id]} ${a.id === "students" ? s.dark : ""}`}>
            <div className={s.txt}>
              <h3 id={`${a.id}-title`}>For {a.id}</h3>
              <p>{a.line}</p>
              <ul>{a.points.map((p) => <li key={p}><Check aria-hidden="true" />{p}</li>)}</ul>
              <div className={s.cta}><Button href={a.href} tone={a.id === "students" ? "limeBtn" : "inkBtn"}>{a.button}</Button></div>
            </div>
            <div className={s.photo}><Image src={photo(a.image)} alt={a.alt} fill sizes="(min-width: 900px) 640px, 92vw" /></div>
          </article>,
        ])}
      </div>
    </section>
  );
}

const REASONS: [title: string, text: string][] = [
  ["Smart career matching", "Connect students with relevant jobs and internships."],
  ["AI-powered career guidance", "Personalized recommendations for career development."],
  ["Career & placement intelligence", "Useful insights for students, colleges and employers."],
  ["Simplified recruitment", "Manage hiring from discovery to selection."],
  ["Campus-to-career connection", "Connect academic talent with industry opportunities."],
  ["Connected ecosystem", "Bring students, colleges and employers together."],
];

function Why() {
  return (
    <section id="why" aria-labelledby="why-title" className={`${s.why} ${s.dark}`}>
      <div className={s.wrap}>
        <Heading side id="why-title" label="Why TalentSphere" title={["One platform.", "Endless career possibilities."]} text="Everything students, colleges and employers need to move forward, together.">
          <Button href="#start" tone="limeBtn">Get started</Button>
        </Heading>
        <ul className={s.sheet}>{REASONS.map(([title, text]) => <li key={title}><Check aria-hidden="true" /><b>{title}</b><p>{text}</p></li>)}</ul>
      </div>
    </section>
  );
}

const SERVICES: { title: string; text: string; image: string; alt: string; href: string }[] = [
  { title: "Jobs & internships", text: "Find the right opportunities", image: "jobs", alt: "Smiling student with a backpack and books", href: JOBS },
  { title: "Industry training", text: "Build job-ready skills", image: "training", alt: "Trainer presenting to a group in a meeting room", href: STUDENT },
  { title: "Live projects", text: "Gain hands-on experience", image: "projects", alt: "Team planning a project on a task board", href: STUDENT },
  { title: "Campus recruitment", text: "Bring employers to your campus", image: "campus", alt: "Students sitting outside a college building", href: COLLEGE },
  { title: "Talent discovery", text: "Find and hire new talent", image: "discovery", alt: "Smiling man in a suit greeting an interviewer", href: COMPANY },
  { title: "Career guidance", text: "Plan your career path", image: "guidance", alt: "Confident young professional in an office with colleagues behind him", href: STUDENT },
];

function Services() {
  return (
    <section id="offer" aria-labelledby="offer-title" className={s.serv}>
      <div className={s.wrap}>
        <Heading id="offer-title" label="What you can do" title={["From first skill", "to first offer."]} />
        <ul className={s.rail}>
          {SERVICES.map((v) => (
            <li key={v.title}>
              <Link href={v.href} className={s.svc}>
                <Image src={photo(v.image)} alt={v.alt} width={1200} height={772} sizes="(min-width: 640px) 46vw, 50vw" />
                <div><h3>{v.title}<i aria-hidden="true"><ArrowUpRight /></i></h3><p>{v.text}</p></div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const TOOLS: { title: string; text: string; image: string; alt: string }[] = [
  { title: "AI Career Copilot", text: "Personalized guidance for students.", image: "laptops", alt: "People working on laptops around a table" },
  { title: "Student Career Health Score", text: "Measure career preparation and improvement.", image: "library", alt: "Student reading a textbook in a library" },
  { title: "College Placement Intelligence", text: "Identify placement gaps and opportunities.", image: "graduates", alt: "Two smiling graduates" },
  { title: "Recruitment Health Intelligence", text: "Understand recruitment performance and bottlenecks.", image: "review", alt: "Colleagues discussing a printed bar chart" },
  { title: "Smart Talent Matching", text: "Match candidates with suitable opportunities.", image: "interview", alt: "Candidate and interviewer talking across a table" },
  { title: "Connected Campus Recruitment", text: "Coordinate recruitment between colleges and employers.", image: "meeting", alt: "Team applauding a speaker in a meeting" },
];

function Tools() {
  return (
    <section id="solutions" aria-labelledby="solutions-title" className={s.tools}>
      <div className={s.wrap}>
        <Heading id="solutions-title" label="What makes TalentSphere different" title={["Beyond job listings.", "Built for career success."]} text="Intelligent tools for every stage of the career and recruitment journey." />
        <ul className={s.grid}>
          {TOOLS.map((t) => (
            <li key={t.title}>
              <div className={s.im}><Image src={photo(t.image)} alt={t.alt} fill sizes="(min-width: 900px) 430px, (min-width: 640px) 46vw, 112px" /></div>
              <div><h3>{t.title}</h3><p>{t.text}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS: { name: string; steps: [title: string, text: string][] }[] = [
  { name: "Students", steps: [["Create your career profile", "Build a profile showcasing skills, education and goals."], ["Discover opportunities and improve readiness", "Find relevant roles and strengthen career preparation."], ["Apply, interview and get hired", "Track applications, interviews and career milestones."]] },
  { name: "Colleges", steps: [["Register your college", "Set up your placement cell and bring student profiles together."], ["Connect with employers", "Invite employers and plan campus drives in one place."], ["Track and improve placements", "See placement gaps early and monitor student readiness."]] },
  { name: "Employers", steps: [["Post jobs and internships", "Share your openings with students and colleges."], ["Find matching candidates", "Review AI-assisted matches and run campus recruitment."], ["Interview, select and hire", "Follow every candidate and clear hiring bottlenecks."]] },
];

function How() {
  return (
    <section id="how" aria-labelledby="how-title" className={s.how}>
      <div className={s.wrap}>
        <Heading id="how-title" label="How TalentSphere works" title={["From potential to possibility,", "in three simple steps."]} text="Choose your journey and see how TalentSphere helps you move forward." />
        <Tabs defaultValue="Students">
          <TabsList variant="soft" aria-label="How it works for" className="mx-auto grid w-full max-w-[430px] grid-cols-3 gap-1 rounded-2xl bg-[#f1f6fc] p-1.5">
            {STEPS.map((g) => <TabsTrigger key={g.name} value={g.name} className="h-12 rounded-[11px] bg-transparent px-2 text-base font-semibold text-[#0d1b45] hover:bg-white data-[state=active]:bg-[#0d1b45] data-[state=active]:text-white data-[state=active]:before:hidden">{g.name}</TabsTrigger>)}
          </TabsList>
          {STEPS.map((g) => (
            // Every tab stays in the page, so search engines find its text.
            <TabsContent key={g.name} value={g.name} forceMount className="mt-7 data-[state=inactive]:hidden">
              <ol className={s.steps}>
                {g.steps.map(([title, text], i) => <li key={title} className={s.piece}><span aria-hidden="true" className={s.n}>{i + 1}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}
              </ol>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}

const SCORES: { who: string; name: string; value: number; insight: string; bar: number; tool: string; link: string; href: string }[] = [
  { who: "Students", name: "Career Health Score", value: 76, insight: "Skill gap insights", bar: 60, tool: "AI Career Copilot", link: "Create a student account", href: STUDENT },
  { who: "Colleges", name: "Placement Health Score", value: 82, insight: "Placement bottlenecks", bar: 66, tool: "AI Placement Copilot", link: "Create a college account", href: COLLEGE },
  { who: "Employers", name: "Recruitment Health Score", value: 79, insight: "Hiring bottlenecks", bar: 72, tool: "Recruitment Insights", link: "Create an employer account", href: COMPANY },
];
const ARC = "M20 170A150 150 0 0 1 320 170";
const v = (value: number | string) => ({ "--v": value }) as React.CSSProperties;

function Intelligence() {
  return (
    <section id="intelligence" aria-labelledby="intelligence-title" className={`${s.intel} ${s.dark}`}>
      <div className={s.wrap}>
        <Heading side id="intelligence-title" label="AI-powered career & recruitment intelligence" title={["Smarter decisions.", "Better career outcomes."]} text="Useful insights for students, colleges and employers." />
        <div className={s.scores}>
          {SCORES.map((c) => (
            <article key={c.who} className={s.score}>
              <h3>{c.who}</h3>
              <div className={s.dial}>
                <svg viewBox="0 0 340 190" aria-hidden="true"><path d={ARC} /><path d={ARC} pathLength={100} style={v(c.value)} /></svg>
                <b>{c.value}</b>
              </div>
              <p className={s.cap}>{c.name}, out of 100</p>
              <p className={s.gapBar}>{c.insight}<i aria-hidden="true" style={v(`${c.bar}%`)} /></p>
              <Link href={c.href} className={s.rec}><b>{c.tool}</b><span>{c.link}</span></Link>
            </article>
          ))}
        </div>
        <p className={s.foot}>Scores shown are sample data.</p>
      </div>
    </section>
  );
}

function Start() {
  return (
    <section id="start" aria-labelledby="start-title" className={s.close}>
      <div className={s.wrap}>
        <h2 id="start-title"><span className={s.dim}>Connecting talent.</span> <span>Enabling careers.</span></h2>
        <p className={s.lead}>Pick where you want to begin.</p>
        <div className={s.cta}>
          <Button href={JOBS} tone="inkBtn">Explore Opportunities</Button>
          <Button href={COLLEGE} tone="whiteBtn">Register Your College</Button>
          <Button href={COMPANY} tone="whiteBtn">Hire Talent</Button>
        </div>
      </div>
    </section>
  );
}

export function DemoLandingPage() {
  return (
    <div className={s.page}>
      <style dangerouslySetInnerHTML={{ __html: FONT_CSS }} />
      <Hero /><Ticker /><Ecosystem /><Why /><Services /><Tools /><How /><Intelligence /><Start />
    </div>
  );
}
