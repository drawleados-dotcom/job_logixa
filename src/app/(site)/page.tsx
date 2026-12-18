import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Plus_Jakarta_Sans } from "next/font/google";
import { publicContent } from "@/lib/services/platform";
import { SITE_BRAND } from "@/lib/brand";
import { SECTORS } from "@/lib/sectors";
import { SITE_IMAGES } from "@/lib/site-images";
import { BrainCircuit, BriefcaseBusiness, Check, Code, Cpu, FolderKanban, GraduationCap, MessagesSquare, Puzzle, School } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CardCarousel } from "@/components/site/card-carousel";
import { WhyShowcase, type Reason } from "@/components/site/why-showcase";
import { ArrowLink, CtaBand, Eyebrow, Section, TextLink, WRAP } from "@/components/site/marketing";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}` },
  description: SITE_BRAND.description,
  openGraph: { siteName: SITE_BRAND.name, type: "website", title: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}`, description: SITE_BRAND.description },
};

/** Hero: each audience goes straight to its own sign-in. */
const PORTALS = [
  { photo: SITE_IMAGES.student, focus: "object-[50%_20%]", t: "I'm a Student", d: "Learn & get hired", cta: "Student Login", login: "/login?as=student", register: "/register?type=STUDENT" },
  { photo: SITE_IMAGES.campus, focus: "object-center", t: "I'm a College", d: "Develop & place talent", cta: "College Login", login: "/login?as=college", register: "/register?type=COLLEGE" },
  { photo: SITE_IMAGES.interview, focus: "object-center", t: "I'm an Employer", d: "Find & recruit talent", cta: "Employer Login", login: "/login?as=company", register: "/register?type=COMPANY" },
];

const AUDIENCES = [
  { icon: GraduationCap, ring: "from-violet-400 to-fuchsia-500", iconTone: "text-violet-300", t: "Students", d: "Turn your education into a career. Discover job opportunities, internships, industry-oriented training and practical live projects to build the skills employers seek.", tag: "Learn. Build. Apply. Get Hired.", c: "/student/jobs", cl: "Explore Student Opportunities" },
  { icon: School, ring: "from-amber-300 to-orange-500", iconTone: "text-amber-300", t: "Colleges", d: "Strengthen your placement ecosystem through industry connections, student development programs, internships, live projects and campus recruitment opportunities.", tag: "Empower Students. Enhance Placements.", c: "/register?type=COLLEGE", cl: "Register Your Institution" },
  { icon: BriefcaseBusiness, ring: "from-emerald-300 to-teal-500", iconTone: "text-emerald-300", t: "Corporates", d: "Find the right talent for your organization. Post job requirements, connect with qualified candidates, shortlist applicants and streamline your recruitment process.", tag: "Discover Talent. Hire Smarter.", c: "/register?type=COMPANY", cl: "Hire Talent" },
];

const OFFERS = [
  { photo: SITE_IMAGES.offerJobs, t: "Job Opportunities", d: "Discover job openings across industries and apply directly.", cta: "Explore Jobs", href: "/student/jobs" },
  { photo: SITE_IMAGES.offerTraining, t: "Skill Development & Training", d: "Industry-oriented training programs to enhance technical and professional skills.", cta: "Explore Training", href: "/#training" },
  { photo: SITE_IMAGES.offerProjects, t: "Live Projects & Internships", d: "Gain practical experience through real-world projects and internship opportunities.", cta: "Find Internships", href: "/student/internships" },
  { photo: SITE_IMAGES.offerRecruitment, t: "Corporate Recruitment", d: "Post vacancies, discover candidates, shortlist profiles and manage hiring.", cta: "Hire Talent", href: "/register?type=COMPANY" },
  { photo: SITE_IMAGES.graduate, t: "Campus Recruitment", d: "Connect colleges, students and employers through campus hiring initiatives.", cta: "Register Your College", href: "/register?type=COLLEGE" },
  { photo: SITE_IMAGES.offerReadiness, t: "Career Readiness", d: "Improve communication, interview preparation, workplace readiness and employability.", cta: "Get Started", href: "/register?type=STUDENT" },
];

/** How it works: one tab per audience, with its own next step. */
const JOURNEYS = [
  { t: "Students", photo: SITE_IMAGES.hero, focus: "object-[50%_78%]", href: "/register?type=STUDENT", cta: "Register as a Student", steps: [
    "Register and create your professional profile.", "Explore training, projects and internship opportunities.", "Develop skills and improve your employability.",
    "Discover jobs and apply to suitable opportunities.", "Track applications and progress towards your career.",
  ] },
  { t: "Colleges", photo: SITE_IMAGES.campus, focus: "object-center", href: "/register?type=COLLEGE", cta: "Register Your Institution", steps: [
    "Register your institution and onboard students.", "Identify student development requirements.", "Connect with training and industry opportunities.",
    "Coordinate campus recruitment and placement activities.", "Monitor student participation and outcomes.",
  ] },
  { t: "Corporates", photo: SITE_IMAGES.teamCafe, focus: "object-center", href: "/register?type=COMPANY", cta: "Register Your Company", steps: [
    "Register your company and create a corporate profile.", "Post job openings and hiring requirements.", "Search and discover suitable candidates.",
    "Shortlist applicants and schedule interviews.", "Hire the right talent for your organization.",
  ] },
];

const REASONS: Reason[] = [
  { icon: "network", tone: "violet", t: "One Connected Ecosystem", d: "Students, colleges, trainers and corporates under one platform." },
  { icon: "sparkles", tone: "amber", t: "Industry-Relevant Skills", d: "Training programs aligned with evolving industry requirements." },
  { icon: "rocket", tone: "sky", t: "Practical Learning", d: "Live projects and internships that help students gain hands-on experience." },
  { icon: "handshake", tone: "emerald", t: "Direct Corporate Connections", d: "Connect students with employers and real job opportunities." },
  { icon: "search", tone: "rose", t: "Simplified Recruitment", d: "Help companies manage candidate discovery and hiring." },
  { icon: "trend", tone: "indigo", t: "Career-Focused Approach", d: "Focus on employability, practical exposure and career progression." },
];

const INDUSTRIES = [
  { photo: SITE_IMAGES.sectorIt, sector: "it", tone: "from-sky-200 to-sky-50" }, { photo: SITE_IMAGES.sectorPharma, sector: "pharma", tone: "from-teal-200 to-teal-50" }, { photo: SITE_IMAGES.sectorManufacturing, sector: "manufacturing", tone: "from-amber-200 to-amber-50" },
  { photo: SITE_IMAGES.sectorBanking, sector: "banking", tone: "from-indigo-200 to-indigo-50" }, { photo: SITE_IMAGES.sectorBusiness, sector: "business", tone: "from-violet-200 to-violet-50" }, { photo: SITE_IMAGES.sectorEngineering, sector: "engineering", tone: "from-emerald-200 to-emerald-50" },
] as const;

const FOCUS_AREAS = [
  { icon: Cpu, t: "Technical skills and emerging technologies" }, { icon: BrainCircuit, t: "Artificial Intelligence, Machine Learning and Data Science" },
  { icon: Code, t: "Programming and software development" }, { icon: MessagesSquare, t: "Communication and interpersonal skills" },
  { icon: Puzzle, t: "Aptitude and logical reasoning" }, { icon: BriefcaseBusiness, t: "Interview preparation and workplace readiness" },
  { icon: FolderKanban, t: "Industry-oriented live projects" },
];

const CORPORATE_BENEFITS = [
  "Post job openings and hiring requirements", "Access student and professional talent pools", "Search and shortlist suitable candidates",
  "Connect with colleges for campus recruitment", "Manage applications and interview processes", "Discover internship and entry-level talent",
];

/** Plus Jakarta Sans italic (the site's heading font) for the accent words in the What We Offer heading. */
const displayItalic = Plus_Jakarta_Sans({ subsets: ["latin"], style: "italic", preload: false });

/** A small laurel branch beside a section eyebrow; mirror it with -scale-x-100. */
function Laurel({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M11 23C6.5 19.5 4.6 14.2 5.6 7.5" />
      <path d="M5.6 7.5C4 6.2 3.6 4.3 4.4 2.6 6 3.6 6.6 5.5 5.6 7.5Z" />
      <path d="M5.2 11.3C3.3 10.6 2.2 8.9 2.3 7 4.1 7.6 5.2 9.3 5.2 11.3Z" />
      <path d="M5.8 15.2C3.8 15 2.3 13.7 1.9 11.8 3.8 12 5.3 13.3 5.8 15.2Z" />
      <path d="M7.6 18.9C5.6 19.1 3.9 18.1 3.1 16.4 5 16.2 6.8 17.2 7.6 18.9Z" />
      <path d="M6.4 10.8C7.9 9.6 9.7 9.4 11.1 10.2 9.8 11.5 7.9 11.7 6.4 10.8Z" />
      <path d="M7.2 14.8C8.8 13.9 10.6 13.9 11.9 14.9 10.4 16 8.6 16 7.2 14.8Z" />
    </svg>
  );
}


/** The whole public website: one page whose sections are the menu (components/site/site-nav.tsx). */
export default async function Home() {
  const [banner] = await publicContent("BANNER");
  return (
    <>
      {/* ───── Hero: one full-width gradient behind the header, flowing into the next section ───── */}
      <div id="home" className="relative isolate -mt-[4.75rem] overflow-hidden bg-[linear-gradient(180deg,#eaf1ff_0%,#f1f7ff_45%,hsl(var(--tint))_100%)] pt-[4.75rem]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(55%_45%_at_12%_8%,rgba(59,108,240,0.16),transparent_70%),radial-gradient(45%_40%_at_90%_12%,rgba(2,150,130,0.16),transparent_70%)]" />
        <div aria-hidden="true" className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(70%_60%_at_50%_25%,black,transparent)]" />

        <section className={`${WRAP} pb-14 pt-10 md:pb-20 md:pt-16`}>
          <div className="flex flex-col items-center text-center">
            {banner && (
              <p className="mb-7 inline-flex max-w-full animate-rise flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full bg-white/70 px-4 py-2 text-sm shadow-sm ring-1 ring-primary/10 backdrop-blur">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-brand-teal" />
                <span>{banner.title}</span>
              </p>
            )}
            <h1 className="max-w-4xl animate-rise text-balance font-display text-4xl font-medium leading-[1.2] tracking-tight md:text-6xl md:leading-[1.15]">
              Bridging the Gap Between Education and <span className="inline-block whitespace-nowrap rounded-full bg-brand-teal px-4 pb-[0.1em] text-white">Employment</span>
            </h1>
            <p className="mt-5 max-w-3xl animate-rise text-balance text-lg text-muted-foreground [animation-delay:80ms] md:text-xl">Empowering students with industry-ready skills, connecting colleges with career opportunities, and helping corporates discover the right talent.</p>
          </div>

          <div className="mt-12 grid gap-5 md:mt-14 md:grid-cols-3 lg:gap-6">
            {PORTALS.map((p, i) => (
              <article key={p.t} className="flex animate-rise flex-col items-center text-center" style={{ animationDelay: `${160 + i * 80}ms` }}>
                <div className="relative z-10 h-32 w-32 overflow-hidden rounded-full bg-primary shadow-lg ring-[6px] ring-white md:h-36 md:w-36">
                  <Image src={p.photo.src} alt={p.photo.alt} fill priority sizes="144px" className={`object-cover ${p.focus}`} />
                </div>
                <div className="-mt-16 flex w-full flex-1 flex-col items-center rounded-3xl bg-white/80 px-6 pb-6 pt-20 shadow-[0_18px_40px_-24px_rgba(15,35,90,0.35)] ring-1 ring-primary/[0.07] backdrop-blur transition-shadow duration-300 hover:shadow-[0_24px_50px_-22px_rgba(15,35,90,0.45)]">
                  <h2 className="font-display text-2xl font-semibold">{p.t}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{p.d}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-5">
                    <ArrowLink href={p.login}>{p.cta}</ArrowLink>
                    <Link href={p.register} aria-label={`Register: ${p.t}`} className="py-2 text-sm font-semibold text-brand-teal hover:underline">Register</Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-10 flex animate-rise flex-col items-center justify-between gap-5 rounded-3xl bg-gradient-to-r from-white/90 via-white/75 to-teal-50/80 px-6 py-7 text-center shadow-[0_18px_40px_-28px_rgba(15,35,90,0.35)] ring-1 ring-primary/[0.07] backdrop-blur [animation-delay:400ms] md:px-10 lg:flex-row lg:py-6 lg:text-left">
            <p className="max-w-3xl text-balance text-lg font-medium md:text-xl">A single platform where learning meets opportunity and talent meets industry.</p>
            <div className="flex flex-wrap items-center justify-center gap-3 lg:shrink-0 lg:flex-nowrap">
              <ArrowLink href="/student/jobs" tone="teal">Explore Opportunities</ArrowLink>
              <ArrowLink href="/register?type=COMPANY" tone="light" className="ring-1 ring-primary/15">Partner with Us</ArrowLink>
            </div>
          </div>
        </section>
      </div>

      {/* ───── Who we serve: soft gradient, one card per audience ───── */}
      <section id="who" aria-labelledby="who-title" className="relative isolate scroll-mt-20 overflow-hidden bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#f4f5f8_25%,#f6f4f2_62%,#ffffff_90%)] py-16 md:py-24">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(38%_24%_at_12%_68%,rgba(253,214,150,0.36),transparent_70%),radial-gradient(34%_22%_at_88%_70%,rgba(253,196,170,0.3),transparent_70%)]" />
        <div className={WRAP}>
          <CardCarousel label="Who we serve" heading={<>
            <h2 id="who-title" className="text-balance text-3xl font-medium leading-tight tracking-tight md:text-5xl md:leading-[1.1]">Who We Serve</h2>
            <p className="mt-3 font-semibold text-muted-foreground">Three dedicated sections for your three major stakeholders.</p>
          </>}>
            {AUDIENCES.map((c) => (
              <article key={c.t} role="listitem" className="relative isolate flex w-[85%] shrink-0 snap-start flex-col items-center overflow-hidden rounded-[28px] bg-white/60 px-7 pb-9 pt-14 text-center shadow-[0_24px_48px_-36px_rgba(15,23,42,0.35)] ring-1 ring-black/[0.06] backdrop-blur sm:w-[calc(50%-10px)] lg:w-[calc((100%-40px)/3)]">
                <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[62%] bg-[linear-gradient(rgba(15,23,42,0.055)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.055)_1px,transparent_1px)] bg-[size:46px_46px] bg-[position:center_top] [mask-image:linear-gradient(to_bottom,black_30%,transparent)]" />
                <div className={`relative rounded-full bg-gradient-to-br p-[3px] shadow-lg ${c.ring}`}>
                  <div className="flex h-32 w-32 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#262a3d,#06070d_70%)]">
                    <c.icon className={`h-14 w-14 drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)] ${c.iconTone}`} strokeWidth={1.6} aria-hidden="true" />
                  </div>
                </div>
                <h3 className="mt-12 text-2xl font-semibold uppercase leading-tight tracking-tight">For<br />{c.t}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{c.d}</p>
                <p className="mt-3 text-sm font-semibold text-brand-teal">{c.tag}</p>
                <div className="mt-auto pt-7">
                  <Link href={c.c} className="inline-flex items-center rounded-full border-[1.5px] border-primary px-5 py-2 text-[13px] font-bold uppercase tracking-wide text-primary sm:text-sm shadow-[0_3px_0_hsl(var(--primary))] transition-[transform,box-shadow,background-color,color] hover:translate-y-[1px] hover:bg-primary hover:text-primary-foreground hover:shadow-[0_2px_0_hsl(var(--primary))]">{c.cl}</Link>
                </div>
              </article>
            ))}
          </CardCarousel>
        </div>
      </section>

      {/* ───── What we offer: six glass cards on a soft blurred gradient ───── */}
      <section id="offer" aria-labelledby="offer-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,#ffffff_0%,#f7f6fa_16%,#f6f4fa_84%,hsl(var(--tint))_100%)] py-20 md:py-28">
        {/* Blurred photos at the edges and soft colour glows behind the glass */}
        <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-[16%] -z-20 h-[64%] w-[36%] opacity-35 [mask-image:radial-gradient(closest-side,black,transparent)]">
          <Image src={SITE_IMAGES.campus.src} alt="" fill sizes="36vw" className="scale-110 object-cover blur-2xl brightness-125 saturate-125" />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-[26%] -z-20 h-[60%] w-[36%] opacity-35 [mask-image:radial-gradient(closest-side,black,transparent)]">
          <Image src={SITE_IMAGES.classroom.src} alt="" fill sizes="36vw" className="scale-110 object-cover blur-2xl brightness-125 saturate-125" />
        </div>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(34%_22%_at_28%_40%,rgba(196,181,253,0.38),transparent_70%),radial-gradient(32%_22%_at_74%_56%,rgba(240,171,252,0.26),transparent_70%),radial-gradient(30%_20%_at_50%_72%,rgba(165,180,252,0.3),transparent_70%)]" />

        <div className={WRAP}>
          <div className="mx-auto max-w-6xl text-center">
            <p className="flex items-center justify-center gap-3 text-xs font-semibold uppercase tracking-[0.35em] text-foreground sm:text-sm">
              <Laurel className="h-6 w-4 shrink-0" /><span className="pl-[0.35em]">What We Offer</span><Laurel className="h-6 w-4 shrink-0 -scale-x-100" />
            </p>
            <h2 id="offer-title" className="mt-4 text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl md:leading-[1.1]">Everything You Need to <em className={displayItalic.className}>Move Forward</em></h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">A complete ecosystem designed to prepare students for the professional world and help organizations access emerging talent.</p>
          </div>

          <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {OFFERS.map((o) => (
              <li key={o.t} className="group relative isolate flex flex-col overflow-hidden rounded-[22px] bg-gradient-to-br from-white/75 via-white/45 to-violet-100/40 p-2.5 text-center shadow-[0_30px_60px_-44px_rgba(76,29,149,0.5)] ring-1 ring-white/90 backdrop-blur-xl transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_36px_70px_-40px_rgba(76,29,149,0.6)]">
                <div className="relative aspect-[16/10] overflow-hidden rounded-2xl">
                  <Image src={o.photo.src} alt={o.photo.alt} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 48vw, 100vw" className="object-cover object-[50%_25%] transition-transform duration-500 group-hover:scale-[1.04]" />
                  <span aria-hidden="true" className="absolute right-0 top-0 h-28 w-40 bg-[linear-gradient(rgba(255,255,255,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.5)_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:radial-gradient(100%_100%_at_100%_0%,black,transparent_75%)]" />
                </div>
                <div className="flex flex-1 flex-col items-center px-5 pb-6 pt-7">
                  <h3 className="max-w-[16rem] text-balance text-xl font-semibold uppercase leading-tight tracking-tight">{o.t}</h3>
                  <p className="mt-3 max-w-[19rem] text-[15px] leading-relaxed text-foreground/75">{o.d}</p>
                  <div className="mt-auto flex w-full flex-col items-center pt-7">
                    <span aria-hidden="true" className="block h-px w-3/4 bg-gradient-to-r from-transparent via-primary/35 to-transparent" />
                    <Link href={o.href} className="mt-5 inline-flex items-center rounded-lg border-[1.5px] border-primary px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-primary transition-colors hover:bg-primary hover:text-primary-foreground">{o.cta}</Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───── How it works: deep navy band, glass tabs and a five-step journey ───── */}
      <section id="how" aria-labelledby="how-title" className="relative isolate scroll-mt-20 overflow-clip py-20 text-white md:py-28">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(45%_40%_at_12%_8%,rgba(2,149,131,0.38),transparent_70%),radial-gradient(40%_40%_at_92%_28%,rgba(124,58,237,0.3),transparent_70%),radial-gradient(55%_45%_at_50%_100%,rgba(37,99,235,0.32),transparent_70%),linear-gradient(180deg,#06133a,#0a2266)]" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(60%_55%_at_50%_0%,black,transparent)]" />
        <div className={WRAP}>
          <Tabs defaultValue={JOURNEYS[0]!.t}>
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-sm font-semibold text-teal-300">How It Works</p>
              <h2 id="how-title" className="mt-3 text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl md:leading-[1.1]">One Platform. Three Stakeholders. Endless Opportunities.</h2>
            </div>
            <div className="mt-10 flex justify-center">
              <TabsList aria-label="How it works for" className="h-auto bg-white/10 p-1.5 text-white/75 ring-1 ring-white/15 backdrop-blur">
                {JOURNEYS.map((g) => (
                  <TabsTrigger key={g.t} value={g.t} className="h-11 gap-2.5 px-4 before:hidden hover:text-white sm:pl-1.5 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:before:hidden sm:pr-5">
                    <span className="relative hidden h-8 w-8 shrink-0 overflow-hidden rounded-full ring-2 ring-white/30 sm:block"><Image src={g.photo.src} alt="" fill sizes="32px" className={`object-cover ${g.focus}`} /></span>
                    {g.t}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            {JOURNEYS.map((g) => (
              // Every tab stays in the page, so search engines find its text.
              <TabsContent key={g.t} value={g.t} forceMount className="mt-14 data-[state=inactive]:hidden data-[state=active]:animate-in data-[state=active]:fade-in-0">
                <ol className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
                  <span aria-hidden="true" className="absolute left-[8%] right-[8%] top-14 hidden h-px bg-gradient-to-r from-teal-300/0 via-teal-300/60 to-violet-300/0 lg:block" />
                  {g.steps.map((st, i) => (
                    <li key={st} className="relative flex items-center gap-4 rounded-3xl bg-white/[0.06] p-5 ring-1 ring-white/10 backdrop-blur-md transition-colors hover:bg-white/[0.1] lg:flex-col lg:gap-0 lg:px-5 lg:pb-7 lg:pt-7 lg:text-center">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-300 via-sky-400 to-violet-500 p-[2px] shadow-[0_0_32px_-6px_rgba(45,212,191,0.7)]">
                        <span className="flex h-full w-full items-center justify-center rounded-full bg-[#0b1d52] font-display text-lg font-semibold tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                      </span>
                      <p className="font-medium leading-relaxed text-white/90 lg:mt-5">{st}</p>
                    </li>
                  ))}
                </ol>
                <div className="mt-12 flex justify-center"><ArrowLink href={g.href} tone="teal">{g.cta}</ArrowLink></div>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </section>

      {/* ───── Why choose us: pinned intro, reasons scrolling past, on a soft premium gradient ───── */}
      <section id="why" aria-labelledby="why-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#f6f4fb_14%,#f8f6fa_86%,hsl(var(--tint))_100%)] py-20 md:py-28">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(38%_26%_at_82%_22%,rgba(167,139,250,0.24),transparent_70%),radial-gradient(32%_24%_at_12%_55%,rgba(45,212,191,0.14),transparent_70%),radial-gradient(34%_22%_at_70%_80%,rgba(251,191,146,0.2),transparent_70%)]" />
        <div className={WRAP}>
          <WhyShowcase items={REASONS} intro={<>
            <Eyebrow>Why Choose Us?</Eyebrow>
            <h2 id="why-title" className="mt-3 text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl md:leading-[1.1]">Transforming the Way Talent Meets Opportunity</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">One platform for <strong className="font-semibold text-foreground">students, colleges, trainers and corporates</strong>: from industry-relevant skills and live projects to real jobs.</p>
            <ArrowLink href="/register" className="mt-8">Join Our Ecosystem</ArrowLink>
          </>} />
        </div>
      </section>

      {/* ───── Our industry connect ───── */}
      <Section tone="tint" id="industries" labelledBy="industries-title">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
          <div className="pb-4 sm:col-span-2 lg:col-span-3 xl:col-span-2 xl:self-center xl:pb-0 xl:pr-10">
            <Eyebrow>Our Industry Connect</Eyebrow>
            <h2 id="industries-title" className="mt-2 text-balance text-4xl font-semibold leading-[1.15] tracking-tight md:text-5xl md:leading-[1.15]">Connecting Talent Across Industries</h2>
            <p className="mt-4 max-w-md text-muted-foreground md:text-lg">Our platform aims to create career opportunities across multiple sectors.</p>
            <div className="mt-5"><TextLink href="/student/jobs">Explore Opportunities</TextLink></div>
          </div>
          {INDUSTRIES.map(({ photo, sector, tone }) => {
            const { label } = SECTORS[sector];
            return (
              <div key={sector} className="group relative isolate flex h-48 flex-col overflow-hidden rounded-3xl border bg-card p-6 transition-[border-color,box-shadow] duration-300 hover:border-primary/40 hover:shadow-xl focus-visible:border-primary sm:h-64 lg:h-72">
                <h3 className="text-xl font-semibold leading-snug transition-colors group-hover:text-primary">{label}</h3>
                {/* A soft circle in the industry's colour behind the people */}
                <span aria-hidden="true" className={`absolute -bottom-10 -right-10 -z-20 aspect-square h-[78%] rounded-full bg-gradient-to-tr ${tone} transition-transform duration-500 group-hover:scale-110`} />
                <span aria-hidden="true" className="absolute -bottom-20 -right-20 -z-20 aspect-square h-[115%] rounded-full border border-primary/[0.06]" />
                <Image src={photo.src} alt="" width={photo.width} height={photo.height} className="absolute bottom-0 right-0 -z-10 h-[70%] w-auto max-w-[63%] sm:h-[62%] object-contain object-right-bottom transition-transform duration-300 group-hover:scale-105 [transform-origin:bottom_right]" />
              </div>
            );
          })}
        </div>
      </Section>

      {/* ───── Training & skill development: mint gradient, glass chips, framed photo with floating glass ───── */}
      <section id="training" aria-labelledby="training-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,hsl(var(--tint))_0%,#eefaf6_30%,#f2f9f8_70%,#f8f7fb_100%)] py-20 md:py-28">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(34%_26%_at_86%_32%,rgba(45,212,191,0.22),transparent_70%),radial-gradient(30%_24%_at_8%_68%,rgba(125,211,252,0.24),transparent_70%)]" />
        <div className={`${WRAP} grid items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16`}>
          <div>
            <Eyebrow>Training &amp; Skill Development</Eyebrow>
            <h2 id="training-title" className="mt-3 text-balance text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl md:leading-[1.1]">Don&apos;t Just Earn a Degree. <span className="text-brand-teal">Build a Career.</span></h2>
            <p className="mt-5 text-lg leading-relaxed text-foreground/80">Academic knowledge is important, but industry-ready skills make the difference.</p>
            <p className="mt-3 leading-relaxed text-muted-foreground">We facilitate structured training and development programs to help students bridge the gap between academic learning and corporate expectations.</p>
            <h3 className="mt-9 text-xs font-semibold uppercase tracking-[0.2em] text-foreground/60">Our focus areas</h3>
            <ul className="mt-4 flex flex-wrap gap-2.5">
              {FOCUS_AREAS.map(({ t, icon: Icon }) => (
                <li key={t} className="inline-flex items-center gap-2.5 rounded-full bg-white/70 py-1.5 pl-1.5 pr-4 text-sm font-medium shadow-[0_12px_24px_-18px_rgba(15,23,42,0.5)] ring-1 ring-white backdrop-blur">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-teal to-sky-500 text-white"><Icon aria-hidden="true" className="h-4 w-4" /></span>
                  {t}
                </li>
              ))}
            </ul>
            <ArrowLink href="/register?type=STUDENT" className="mt-9">Explore Training Programs</ArrowLink>
          </div>
          <div className="relative mx-2 sm:mx-6 lg:mx-0">
            <div className="rounded-[32px] bg-white/50 p-2.5 shadow-[0_40px_80px_-50px_rgba(15,60,80,0.55)] ring-1 ring-white backdrop-blur">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[26px] lg:aspect-[5/4]"><Image src={SITE_IMAGES.classroom.src} alt={SITE_IMAGES.classroom.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div>
            </div>
            <div aria-hidden="true" className="absolute -right-2 -top-6 rounded-full bg-gradient-to-br from-teal-200 via-emerald-400 to-teal-600 p-[3px] shadow-[0_16px_32px_-14px_rgba(0,0,0,0.55)] sm:-right-5">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_28%,#2d3148,#07080f_68%)] ring-1 ring-inset ring-white/10"><GraduationCap className="h-9 w-9 text-teal-200" strokeWidth={1.7} /></div>
            </div>
            <div className="absolute -bottom-7 left-3 max-w-[12.5rem] rounded-2xl bg-white/80 px-4 py-3 sm:max-w-[16rem] sm:px-5 sm:py-4 shadow-[0_24px_48px_-24px_rgba(15,23,42,0.45)] ring-1 ring-white backdrop-blur-xl sm:-left-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-teal">{SITE_BRAND.name}</p>
              <p className="mt-1 font-display text-[15px] font-semibold leading-snug sm:text-lg">{SITE_BRAND.message}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ───── For corporates: the team photo fills the panel, a frosted glass card holds the pitch ───── */}
      <section id="corporates" aria-labelledby="corporates-title" className="relative isolate scroll-mt-20 overflow-clip bg-[linear-gradient(180deg,#f8f7fb_0%,#f6f4fb_50%,#ffffff_100%)] py-20 md:py-28">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(34%_26%_at_12%_30%,rgba(167,139,250,0.18),transparent_70%),radial-gradient(30%_24%_at_88%_70%,rgba(251,191,146,0.2),transparent_70%)]" />
        <div className={WRAP}>
          <div className="relative overflow-hidden rounded-[36px] bg-card shadow-[0_50px_100px_-60px_rgba(15,23,42,0.6)] ring-1 ring-black/[0.04]">
            <div className="relative aspect-[16/10] lg:absolute lg:inset-0 lg:aspect-auto">
              <Image src={SITE_IMAGES.corporateTeam.src} alt={SITE_IMAGES.corporateTeam.alt} fill sizes="(min-width: 1024px) 1320px, 100vw" className="object-cover object-[30%_50%]" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#071a4d]/35 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-[#071a4d]/10 lg:to-[#071a4d]/50" />
            </div>
            <div className="relative lg:flex lg:min-h-[640px] lg:items-center lg:justify-end lg:p-8">
              <div className="p-7 sm:p-10 lg:max-w-[580px] lg:rounded-[28px] lg:bg-white/75 lg:shadow-[0_30px_60px_-30px_rgba(7,26,77,0.6)] lg:ring-1 lg:ring-white/70 lg:backdrop-blur-2xl">
                <Eyebrow>For Corporates</Eyebrow>
                <h2 id="corporates-title" className="mt-3 text-balance text-3xl font-semibold leading-[1.12] tracking-tight md:text-4xl">Find the Right Talent. Build Your Future Workforce.</h2>
                <p className="mt-4 leading-relaxed text-foreground/75">Simplify your recruitment journey by connecting directly with emerging talent from colleges and across the industry.</p>
                <h3 className="mt-7 text-xs font-semibold uppercase tracking-[0.2em] text-foreground/60">Corporate benefits</h3>
                <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {CORPORATE_BENEFITS.map((b) => (
                    <li key={b} className="flex gap-3 text-[15px] leading-snug">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-teal to-sky-500 text-white"><Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} /></span>
                      {b}
                    </li>
                  ))}
                </ul>
                <ArrowLink href="/register?type=COMPANY" className="mt-8">Register Your Company</ArrowLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CtaBand kicker="Students · Colleges · Corporates" title="Your Journey Starts Here." body="Whether you are a student looking for your first opportunity, a college preparing students for the future, or a corporate searching for talent, we bring everyone together. Let's build a stronger connection between education, skills and employment." href="/#who" label="Join Our Ecosystem" />

    </>
  );
}
