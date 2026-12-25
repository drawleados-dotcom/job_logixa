import Image from "next/image";
import Link from "next/link";
import { Archivo } from "next/font/google";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ArrowUpRight, Bot, BriefcaseBusiness, ChartNoAxesCombined, Check, FileText, GraduationCap, Landmark, Network, Rocket, Target, Wrench } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import s from "./demo.module.css";

/**
 * The /home-demo page: /dummy's content, section by section and word for word ("Employers" for "Corporates"), in a
 * layout of its own. Its words are written here rather than in Content & CMS while the design is tried out. Styles: demo.module.css; header: demo-header.tsx.
 */

/** The design's typeface, for the whole page, header and footer included. */
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"] });
const FONT_CSS = `body{--font-sans:${archivo.style.fontFamily};--font-display:${archivo.style.fontFamily}}`;

const JOBS = "/jobs";
const STUDENT = "/register?type=STUDENT";
const COLLEGE = "/register?type=COLLEGE";
const COMPANY = "/register?type=COMPANY";
const photo = (name: string) => `/images/site/demo-${name}.webp`;

function Button({ href, tone, children }: { href: string; tone: "limeBtn" | "inkBtn" | "whiteBtn" | "outlineBtn"; children: React.ReactNode }) {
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

/**
 * The connection picture, on a 600 × 580 grid: the lines use its units, the photos and the hub sit at the same spots
 * in percent, so it stays aligned at every size. The ring joins the three groups to each other, the spokes join each
 * one to TalentSphere in the middle.
 */
const NODES: { name: string; does: string; image: string; icon: LucideIcon; x: number; y: number }[] = [
  { name: "Students", does: "Launch careers", image: "connect-students", icon: GraduationCap, x: 24, y: 24 },
  { name: "Employers", does: "Hire emerging talent", image: "connect-employers", icon: BriefcaseBusiness, x: 368, y: 24 },
  { name: "Colleges", does: "Manage placements", image: "connect-college", icon: Landmark, x: 196, y: 381 },
];
const SPOKES: [x: number, y: number][] = [[206, 199], [394, 199], [300, 381]];

function Connection() {
  return (
    <div className={s.connect} role="img" aria-label="TalentSphere in the middle, connecting students, employers and colleges with each other">
      <svg viewBox="0 0 600 580" aria-hidden="true">
        <circle className={s.ring} cx="300" cy="290" r="206" />
        <circle className={s.flow} cx="300" cy="290" r="206" />
        {SPOKES.map(([x, y]) => <path key={x} className={s.spoke} d={`M300 290L${x} ${y}`} />)}
      </svg>
      {NODES.map((n) => (
        <div key={n.name} className={s.node} style={{ left: `${n.x / 6}%`, top: `${n.y / 5.8}%` }}>
          <Image src={photo(n.image)} alt="" fill priority sizes="(min-width: 1000px) 230px, 40vw" />
          <div><b><n.icon aria-hidden="true" />{n.name}</b><span>{n.does}</span></div>
        </div>
      ))}
      {/* Where the lines meet the photos, on top of both */}
      <svg viewBox="0 0 600 580" aria-hidden="true">{SPOKES.map(([x, y]) => <circle key={x} className={s.joint} cx={x} cy={y} r="9" />)}</svg>
      <span className={s.hub}><LogoMark className="h-auto w-[64%]" priority /></span>
    </div>
  );
}

/** The words and one button per audience on the left, how they connect on the right. */
function Hero() {
  return (
    <section id="home" aria-labelledby="home-title" className={s.hero}>
      <div className={s.wrap}>
        <div className={s.heroText}>
          <p className={s.pill}>Connecting Talent. Enabling Careers.</p>
          <h1 id="home-title"><span className={s.dim}>Where Talent</span> <span>Meets Opportunity</span></h1>
          <p className={s.lead}>One platform for students to launch careers, colleges to manage placements, and employers to hire emerging talent.</p>
          <div className={s.cta}>
            <Button href={JOBS} tone="limeBtn">Explore Opportunities</Button>
            <Button href={COMPANY} tone="inkBtn">Hire Talent</Button>
            <Button href={COLLEGE} tone="outlineBtn">Register Your College</Button>
          </div>
        </div>
        <Connection />
      </div>
    </section>
  );
}

const PORTALS: { name: string; line: string; points: string[]; link: string; href: string; icon: LucideIcon; tint: "tintSky" | "tintMint" | "tintLime" }[] = [
  { name: "For Students", line: "Your career journey starts here.", points: ["Find jobs & internships", "Access industry training", "Get career guidance"], link: "Explore Opportunities", href: JOBS, icon: GraduationCap, tint: "tintSky" },
  { name: "For Colleges", line: "Empower your students with industry exposure.", points: ["Partner with employers", "Manage student profiles", "Enhance placements"], link: "Register Your College", href: COLLEGE, icon: Landmark, tint: "tintMint" },
  { name: "For Employers", line: "Discover talent. Build your future workforce.", points: ["Post jobs & internships", "Connect with colleges", "Hire top talent"], link: "Hire Talent", href: COMPANY, icon: BriefcaseBusiness, tint: "tintLime" },
];

/** What each audience comes for. The whole card is the link. */
function Portals() {
  return (
    <section id="portals" aria-label="Choose your path" className={s.portals}>
      <ul className={s.wrap}>
        {PORTALS.map((p) => (
          <li key={p.name} className={`${s.portal} ${s[p.tint]}`}>
            <span aria-hidden="true" className={s.badge}><p.icon /></span>
            <h2>{p.name}</h2>
            <p>{p.line}</p>
            <ul>{p.points.map((pt) => <li key={pt}><Check aria-hidden="true" />{pt}</li>)}</ul>
            <Link href={p.href}>{p.link}<i aria-hidden="true"><ArrowRight /></i></Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const TICKER: [LucideIcon, string][] = [
  [Rocket, "Bridging the gap between education and employment"],
  [GraduationCap, "Students: jobs, internships and campus drives, all in one place"],
  [FileText, "Build a resume and portfolio recruiters notice"],
  [Landmark, "Colleges: run campus placements from start to offer"],
  [BriefcaseBusiness, "Employers: discover job-ready graduates"],
  [Wrench, "Training and live projects for industry-ready skills"],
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

const AUDIENCES: { id: "students" | "colleges" | "employers"; name: string; line: string; points: string[]; button: string; href: string; image: string; alt: string }[] = [
  {
    id: "students", name: "For Students", line: "Build Skills. Discover Opportunities. Launch Your Career.", button: "Explore Student Portal", href: STUDENT, image: "students", alt: "Two students working on a laptop together on a campus bench",
    points: ["Jobs and internships", "AI Career Copilot", "Career Readiness Score", "Resume building and optimization", "Skill gap analysis", "Application and interview tracking"],
  },
  {
    id: "colleges", name: "For Colleges", line: "Empower Students. Accelerate Placements.", button: "Explore College Solutions", href: COLLEGE, image: "colleges", alt: "Graduates in gowns raising their caps in front of their college",
    points: ["Student placement management", "Employer and campus-drive connections", "College Placement Health Score", "AI Placement Copilot", "Placement analytics", "Student career readiness monitoring"],
  },
  {
    id: "employers", name: "For Employers", line: "Discover Talent. Simplify Hiring. Build Stronger Teams.", button: "Explore Employer Solutions", href: COMPANY, image: "employers", alt: "Hiring team reviewing a candidate file together",
    points: ["Job and internship posting", "AI-assisted candidate matching", "Campus recruitment", "Recruitment Health Score", "Hiring Bottleneck Detector", "Recruitment pipeline analytics"],
  },
];

function Ecosystem() {
  return (
    <section id="who" aria-labelledby="who-title" className={s.eco}>
      <div className={s.wrap}>
        <Heading id="who-title" label="Who We Empower" title={["Empowering Talent.", "Enabling Success."]} text="From career aspirations to campus placements and smarter hiring.">
          <div className={s.jump}><span>I am a</span><a href="#students">Student</a><a href="#colleges">College</a><a href="#employers">Employer</a></div>
        </Heading>
        {AUDIENCES.flatMap((a) => [
          // The link's target is beside the card, not on it: a card that is stuck to the top can't be scrolled to
          <span key={`${a.id}-link`} id={a.id} className={s.anchor} />,
          <article key={a.id} aria-labelledby={`${a.id}-title`} className={`${s.who} ${s[a.id]} ${a.id === "students" ? s.dark : ""}`}>
            <div className={s.txt}>
              <h3 id={`${a.id}-title`}>{a.name}</h3>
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

const REASONS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Target, title: "Smart Career Matching", text: "Connect students with relevant jobs and internships." },
  { icon: Bot, title: "AI-Powered Career Guidance", text: "Personalized recommendations for career development." },
  { icon: ChartNoAxesCombined, title: "Career & Placement Intelligence", text: "Actionable insights for students, colleges, and employers." },
  { icon: BriefcaseBusiness, title: "Simplified Recruitment", text: "Manage hiring from discovery to selection." },
  { icon: Landmark, title: "Campus-to-Career Connection", text: "Connect academic talent with industry opportunities." },
  { icon: Network, title: "Connected Ecosystem", text: "Bring students, colleges, and employers together." },
];

/** The heading stays in view on the left while the reasons pass on the right. */
function Why() {
  return (
    <section id="why" aria-labelledby="why-title" className={`${s.why} ${s.dark}`}>
      <div className={s.wrap}>
        <Heading side id="why-title" label="Why TalentSphere" title={["One Platform.", "Endless Career Possibilities."]} text="Everything students, colleges and employers need to move forward, together.">
          <Button href="#portals" tone="limeBtn">Get started</Button>
        </Heading>
        <ul className={s.reasons}>{REASONS.map((r) => <li key={r.title}><span aria-hidden="true"><r.icon /></span><h3>{r.title}</h3><p>{r.text}</p></li>)}</ul>
      </div>
    </section>
  );
}

const SERVICES: { title: string; text: string; image: string; alt: string; href: string }[] = [
  { title: "Jobs & Internships", text: "Find the right opportunities", image: "jobs", alt: "Smiling student with a backpack and books", href: JOBS },
  { title: "Industry Training", text: "Build job-ready skills", image: "training", alt: "Trainer presenting to a group in a meeting room", href: STUDENT },
  { title: "Live Projects", text: "Gain hands-on experience", image: "projects", alt: "Team planning a project on a task board", href: STUDENT },
  { title: "Campus Recruitment", text: "Connect with top companies", image: "campus", alt: "Students sitting outside a college building", href: COLLEGE },
  { title: "Talent Discovery", text: "Find and hire the best talent", image: "discovery", alt: "Smiling man in a suit greeting an interviewer", href: COMPANY },
  { title: "Career Guidance", text: "Plan your career path", image: "guidance", alt: "Confident young professional in an office with colleagues behind him", href: STUDENT },
];

function Services() {
  return (
    <section id="offer" aria-labelledby="offer-title" className={s.serv}>
      <div className={s.wrap}>
        <Heading id="offer-title" label="What You Can Do" title={["From First Skill", "to First Offer."]} />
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
  { title: "Connected Campus Recruitment", text: "Coordinate recruitment between institutions and employers.", image: "meeting", alt: "Team applauding a speaker in a meeting" },
];

function Tools() {
  return (
    <section id="solutions" aria-labelledby="solutions-title" className={s.tools}>
      <div className={s.wrap}>
        <Heading id="solutions-title" label="What Makes TalentSphere Different" title={["Beyond Job Listings.", "Built for Career Success."]} text="Intelligent tools for every stage of the career and recruitment journey." />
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

const STEPS: { name: string; steps: [title: string, text: string][]; button: string; href: string }[] = [
  { name: "For Students", button: "Explore Opportunities", href: JOBS, steps: [["Create your career profile.", "Build a profile showcasing skills, education and goals."], ["Discover opportunities and improve readiness.", "Find relevant roles and strengthen career preparation."], ["Apply, interview, and progress toward employment.", "Track applications, interviews and career milestones."]] },
  { name: "For Colleges", button: "Register Your College", href: COLLEGE, steps: [["Set up your placement cell.", "Add your institution, departments and student batches."], ["Connect with employers and plan campus drives.", "Invite recruiters and schedule placement drives."], ["Track placements and improve outcomes.", "Monitor offers, placement health and student readiness."]] },
  { name: "For Employers", button: "Hire Talent", href: COMPANY, steps: [["Post jobs and internships.", "Describe roles, skills and eligibility in minutes."], ["Discover and match the right talent.", "Find candidates and run campus recruitment drives."], ["Interview, select, and hire.", "Track your pipeline from shortlist to offer."]] },
];

function How() {
  return (
    <section id="how" aria-labelledby="how-title" className={s.how}>
      <div className={s.wrap}>
        <Heading id="how-title" label="How TalentSphere Works" title={["From Potential to Possibility,", "in Three Simple Steps"]} text="Choose your journey and see how TalentSphere helps you move forward." />
        <Tabs defaultValue="For Students">
          <TabsList variant="soft" aria-label="How it works for" className="mx-auto grid w-full max-w-[520px] grid-cols-3 gap-1 rounded-2xl bg-[#f1f6fc] p-1.5">
            {STEPS.map((g) => <TabsTrigger key={g.name} value={g.name} className="h-12 rounded-[11px] bg-transparent px-1 text-[13px] font-semibold text-[#0d1b45] min-[400px]:text-[15px] sm:text-base hover:bg-white data-[state=active]:bg-[#0d1b45] data-[state=active]:text-white data-[state=active]:before:hidden">{g.name}</TabsTrigger>)}
          </TabsList>
          {STEPS.map((g) => (
            // Every tab stays in the page, so search engines find its text.
            <TabsContent key={g.name} value={g.name} forceMount className="mt-7 data-[state=inactive]:hidden">
              <ol className={s.steps}>
                {g.steps.map(([title, text], i) => <li key={title} className={s.piece}><span aria-hidden="true" className={s.n}>{i + 1}</span><div><h3>{title}</h3><p>{text}</p></div></li>)}
              </ol>
              <div className={s.next}><Button href={g.href} tone="inkBtn">{g.button}</Button></div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}

const SCORES: { who: string; name: string; value: number; insight: string; bar: number; tool: string; href: string }[] = [
  { who: "Students", name: "Career Health Score", value: 76, insight: "Skill Gap Insights", bar: 60, tool: "AI Career Copilot", href: STUDENT },
  { who: "Colleges", name: "Placement Health Score", value: 82, insight: "Placement Bottlenecks", bar: 66, tool: "AI Placement Copilot", href: COLLEGE },
  { who: "Employers", name: "Recruitment Health Score", value: 79, insight: "Hiring Bottlenecks", bar: 72, tool: "Recruitment Insights", href: COMPANY },
];
const ARC = "M20 170A150 150 0 0 1 320 170";
const v = (value: number | string) => ({ "--v": value }) as React.CSSProperties;

function Intelligence() {
  return (
    <section id="intelligence" aria-labelledby="intelligence-title" className={`${s.intel} ${s.dark}`}>
      <div className={s.wrap}>
        <Heading side id="intelligence-title" label="AI-Powered Career & Recruitment Intelligence" title={["Smarter Decisions.", "Better Career Outcomes."]} text="Actionable insights tailored to students, colleges and employers." />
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
              <Link href={c.href} className={s.rec}><b>{c.tool}</b><span>View personalized recommendations</span></Link>
            </article>
          ))}
        </div>
        <div className={s.foot}><Button href="#portals" tone="limeBtn">Explore TalentSphere Intelligence</Button><p>Scores shown are sample data.</p></div>
      </div>
    </section>
  );
}

function Start() {
  return (
    <section id="start" aria-labelledby="start-title" className={s.close}>
      <div className={s.wrap}>
        <h2 id="start-title"><span className={s.dim}>Connecting Talent.</span> <span>Enabling Careers.</span></h2>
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
      <Ticker /><Hero /><Portals /><Services /><Why /><Ecosystem /><Tools /><How /><Intelligence /><Start />
    </div>
  );
}
