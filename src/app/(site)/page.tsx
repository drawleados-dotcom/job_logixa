import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight, BadgeCheck, BarChart3, Briefcase, Building2, CalendarClock, Check, Code2, Cog, Compass, Factory, GraduationCap, Handshake, HeartPulse, Landmark,
  Laptop, Megaphone, MessageSquare, Network, Quote, School, Search, Sparkles, Users,
} from "lucide-react";
import { publicHomeStats } from "@/lib/services/public-jobs";
import { publicContent } from "@/lib/services/platform";
import { SITE_BRAND } from "@/lib/brand";
import { SITE_IMAGES } from "@/lib/site-images";
import { JobCard } from "@/components/site/job-card";
import { HomeLocationInput } from "@/components/site/home-location-input";
import { ArrowLink, CtaBand, Eyebrow } from "@/components/site/marketing";

export const metadata: Metadata = {
  title: { absolute: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}` },
  description: SITE_BRAND.description,
  openGraph: { siteName: SITE_BRAND.name, type: "website", title: `${SITE_BRAND.name} — ${SITE_BRAND.tagline}`, description: SITE_BRAND.description },
};

const INDUSTRIES = [
  { icon: Code2, t: "IT & Software" }, { icon: HeartPulse, t: "Pharma & Healthcare" }, { icon: Factory, t: "Manufacturing" },
  { icon: Landmark, t: "Banking & Finance" }, { icon: Briefcase, t: "Business Services" }, { icon: Cog, t: "Engineering" },
];
/** The marquee slides by half its width, so each half must be wider than the page: two sets per half. */
const INDUSTRY_MARQUEE = [...INDUSTRIES, ...INDUSTRIES, ...INDUSTRIES, ...INDUSTRIES];

const JOURNEYS = [
  { icon: GraduationCap, t: "Students", steps: [
    "Register and create your professional profile.", "Explore training, projects and internship opportunities.", "Develop skills and improve your employability.",
    "Discover jobs and apply to suitable opportunities.", "Track applications and progress towards your career.",
  ] },
  { icon: School, t: "Colleges", steps: [
    "Register your institution and onboard students.", "Identify student development requirements.", "Connect with training and industry opportunities.",
    "Coordinate campus recruitment and placement activities.", "Monitor student participation and outcomes.",
  ] },
  { icon: Building2, t: "Corporates", steps: [
    "Register your company and create a corporate profile.", "Post job openings and hiring requirements.", "Search and discover suitable candidates.",
    "Shortlist applicants and schedule interviews.", "Hire the right talent for your organization.",
  ] },
];

const REASONS = [
  { icon: Network, t: "One Connected Ecosystem", d: "Students, colleges, trainers and corporates under one platform." },
  { icon: Sparkles, t: "Industry-Relevant Skills", d: "Training programs aligned with evolving industry requirements." },
  { icon: Laptop, t: "Practical Learning", d: "Live projects and internships that help students gain hands-on experience." },
  { icon: Handshake, t: "Direct Corporate Connections", d: "Connect students with employers and real job opportunities." },
  { icon: Users, t: "Simplified Recruitment", d: "Help companies manage candidate discovery and hiring." },
  { icon: Compass, t: "Career-Focused Approach", d: "Focus on employability, practical exposure and career progression." },
];

const FOCUS_AREAS = [
  "Technical skills and emerging technologies", "Artificial Intelligence, Machine Learning and Data Science", "Programming and software development",
  "Communication and interpersonal skills", "Aptitude and logical reasoning", "Interview preparation and workplace readiness", "Industry-oriented live projects",
];

const CORPORATE_BENEFITS = [
  "Post job openings and hiring requirements", "Access student and professional talent pools", "Search and shortlist suitable candidates",
  "Connect with colleges for campus recruitment", "Manage applications and interview processes", "Discover internship and entry-level talent",
];

const PIPELINE = ["Applied", "Shortlisted", "Interview", "Offer"];

/** Ticked pill list, as on the About page. */
function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="mt-6 space-y-2.5">
      {items.map((o) => <li key={o} className="flex items-center gap-3 rounded-full bg-muted px-4 py-2.5 text-sm"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-teal text-white"><Check className="h-3.5 w-3.5" /></span>{o}</li>)}
    </ul>
  );
}

export default async function Home() {
  const [s, banners, testimonials] = await Promise.all([publicHomeStats(), publicContent("BANNER"), publicContent("TESTIMONIAL")]);
  const banner = banners[0];
  const img = SITE_IMAGES;
  return (
    <>
      {banner && (
        <div className="mx-auto mt-3 max-w-[1320px] px-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-full bg-brand-teal px-5 py-2.5 text-center text-sm text-white">
            <span>{banner.title}</span>
            {banner.body.startsWith("/") && <Link href={banner.body} className="font-semibold underline underline-offset-2">Learn more</Link>}
          </div>
        </div>
      )}

      {/* ───── Hero ───── */}
      <section className="mx-auto max-w-[1320px] px-3 pt-6 sm:px-4">
        <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
          <div className="dot-grid relative flex flex-col overflow-hidden rounded-[2.5rem] bg-card px-7 py-12 shadow-sm ring-1 ring-black/[0.04] md:px-14 md:py-16">
            <div className="animate-rise"><Eyebrow>For Students · For Colleges · For Corporates</Eyebrow></div>
            <h1 className="mt-6 animate-rise font-display text-[2.75rem] font-medium leading-[1.02] tracking-tight [animation-delay:80ms] sm:text-6xl xl:text-[4.6rem]">
              Bridging{" "}
              <span className="whitespace-nowrap">the<span className="relative mx-3 inline-block h-[0.82em] w-[1.7em] overflow-hidden rounded-full align-[-0.08em] ring-4 ring-card">
                <Image src={img.graduate.src} alt="" fill sizes="160px" className="object-cover object-top" />
              </span></span>{" "}
              Gap Between Education and <span className="inline-block whitespace-nowrap rounded-full bg-brand-teal px-4 pb-[0.1em] text-white">Employment</span>
            </h1>
            <p className="mt-6 max-w-xl animate-rise text-lg text-muted-foreground [animation-delay:160ms]">Empowering students with industry-ready skills, connecting colleges with career opportunities, and helping corporates discover the right talent. A single platform where learning meets opportunity and talent meets industry.</p>

            <form action="/jobs" role="search" className="mt-8 flex max-w-2xl animate-rise flex-col gap-1 rounded-[1.75rem] bg-card p-2 shadow-[0_16px_40px_-20px_rgba(15,23,42,0.35)] ring-1 ring-black/[0.06] [animation-delay:240ms] sm:flex-row sm:items-center sm:rounded-full">
              <label className="flex flex-1 items-center gap-2.5 px-4"><Search className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="sr-only">Keyword</span><input name="q" placeholder="Job title, skill or company" className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" /></label>
              <span aria-hidden="true" className="hidden h-7 w-px bg-border sm:block" />
              <div className="flex flex-1 items-center px-4"><HomeLocationInput /></div>
              <button type="submit" className="flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"><Search className="h-4 w-4" /> Search jobs</button>
            </form>

            <div className="mt-5 flex animate-rise flex-wrap gap-2 [animation-delay:320ms]">
              {([["/jobs", "Explore Opportunities", Briefcase], ["/register?type=STUDENT", "Register as a Student", GraduationCap], ["/contact?topic=PARTNERSHIP", "Partner with Us", Handshake]] as const).map(([href, label, Icon]) => (
                <Link key={href} href={href} className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium transition-colors hover:bg-primary hover:text-primary-foreground"><Icon className="h-4 w-4" />{label}</Link>
              ))}
            </div>

            <div className="mt-auto flex flex-wrap items-center gap-x-8 gap-y-4 pt-12">
              {[[s.jobs, "Job opportunities"], [s.companies, "Verified corporates"], [s.colleges, "Partner colleges"]].map(([n, l]) => (
                <div key={l as string}><div className="font-display text-3xl font-medium tabular-nums">{n}</div><div className="text-xs text-muted-foreground">{l}</div></div>
              ))}
            </div>
          </div>

          {/* Photo with floating product cards */}
          <div className="relative min-h-[36rem] overflow-hidden rounded-[2.5rem] bg-primary">
            <Image src={img.hero.src} alt={img.hero.alt} fill priority sizes="(min-width: 1024px) 42vw, 100vw" className="object-cover object-[50%_65%]" />
            <div className="absolute inset-0 bg-gradient-to-b from-primary/30 via-transparent to-primary/70" />
            <div className="absolute left-5 top-5 w-[15.5rem] animate-float rounded-3xl bg-card/95 p-4 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium">Job match</div>
                <div className="text-right"><div className="font-display text-2xl font-semibold leading-none">96%</div><div className="text-[10px] text-muted-foreground">Match rate</div></div>
              </div>
              <div className="mt-3 space-y-1.5">
                {[["Skills", 92, "teal"], ["Location", 100, "teal"], ["Salary", 34, "rose"]].map(([k, v, tone]) => (
                  <div key={k as string} className="flex items-center gap-2">
                    <span className="w-16 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium">{k}</span>
                    <div className="h-4 flex-1 rounded-full bg-foreground/[0.05] p-px"><div className={`hatch h-full rounded-full border ${tone === "teal" ? "border-brand-teal/50 bg-brand-teal/10 text-brand-teal/45" : "border-destructive/40 bg-destructive/5 text-destructive/35"}`} style={{ width: `${v}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute right-5 top-40 flex animate-float items-center gap-3 rounded-2xl bg-card/95 p-3 pr-5 shadow-2xl backdrop-blur [animation-delay:-2s]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground"><CalendarClock className="h-5 w-5" /></span>
              <div><div className="text-sm font-semibold">Interview scheduled</div><div className="text-xs text-muted-foreground">Round 1 · Tomorrow, 10:30</div></div>
            </div>
            <div className="absolute inset-x-5 bottom-5 rounded-3xl bg-card/95 p-4 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between text-xs text-muted-foreground"><span>Frontend Engineer · Bengaluru</span><span className="font-medium text-brand-teal">Updated just now</span></div>
              <div className="mt-3 flex items-center gap-1 rounded-full bg-primary p-1">
                {PIPELINE.map((p, i) => (
                  <span key={p} className={`flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-medium ${i === 3 ? "bg-brand-teal text-white" : i < 3 ? "text-primary-foreground/80" : ""}`}>
                    {i === 3 ? <BadgeCheck className="h-3.5 w-3.5" /> : <Check className="h-3 w-3" />}{p}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───── Who we serve ───── */}
      <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4" aria-labelledby="who">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4 px-2">
          <div><Eyebrow>Who We Serve</Eyebrow><h2 id="who" className="mt-4 scroll-mt-28 max-w-2xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">A connected ecosystem for education, skill development and employment.</h2></div>
          <p className="max-w-sm text-muted-foreground">{SITE_BRAND.message}</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { photo: img.studying, icon: GraduationCap, t: "Students", d: "Turn your education into a career. Discover job opportunities, internships, industry-oriented training and practical live projects to build the skills employers seek.", tag: "Learn. Build. Apply. Get Hired.", h: "/for-students", c: "/jobs", cl: "Explore Student Opportunities" },
            { photo: img.campus, icon: School, t: "Colleges", d: "Strengthen your placement ecosystem through industry connections, student development programs, internships, live projects and campus recruitment opportunities.", tag: "Empower Students. Enhance Placements.", h: "/for-colleges", c: "/register?type=COLLEGE", cl: "Register Your Institution" },
            { photo: img.handshake, icon: Building2, t: "Corporates", d: "Find the right talent for your organization. Post job requirements, connect with qualified candidates, shortlist applicants and streamline your recruitment process.", tag: "Discover Talent. Hire Smarter.", h: "/for-employers", c: "/register?type=COMPANY", cl: "Hire Talent" },
          ].map((c) => (
            <article key={c.t} className="group relative flex min-h-[30rem] flex-col justify-end overflow-hidden rounded-[2.5rem] bg-primary text-white">
              <Image src={c.photo.src} alt={c.photo.alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/40 to-transparent" />
              <div className="relative p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 backdrop-blur"><c.icon className="h-5 w-5" /></span>
                <h3 className="mt-4 font-display text-2xl font-semibold">For {c.t}</h3>
                <p className="mt-2 text-sm text-white/80">{c.d}</p>
                <p className="mt-3 text-sm font-semibold">{c.tag}</p>
                <div className="mt-5 flex items-center gap-3">
                  <Link href={c.c} className="inline-flex min-h-11 items-center rounded-full bg-white px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-brand-teal hover:text-white">{c.cl}</Link>
                  <Link href={c.h} aria-label={`Learn more: for ${c.t.toLowerCase()}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/40 transition-colors hover:bg-white/15"><ArrowUpRight className="h-4 w-4" /></Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ───── What we offer (bento) ───── */}
      <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4" aria-labelledby="offer">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4 px-2">
          <div><Eyebrow>What We Offer</Eyebrow><h2 id="offer" className="mt-4 max-w-2xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">Everything You Need to Move Forward</h2></div>
          <p className="max-w-sm text-muted-foreground">A complete ecosystem designed to prepare students for the professional world and help organizations access emerging talent.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-[2rem] bg-primary p-7 text-primary-foreground md:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-sm"><h3 className="font-display text-2xl font-semibold">Job Opportunities</h3><p className="mt-2 text-sm text-primary-foreground/75">Discover job openings across industries and apply directly.</p></div>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal"><Briefcase className="h-5 w-5" /></span>
            </div>
            <div className="mt-8 space-y-2">
              {[["Priya S.", 4], ["Rahul V.", 2], ["Ananya K.", 3]].map(([n, at]) => (
                <div key={n as string} className="flex items-center gap-3 rounded-full bg-white/[0.06] p-1.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-primary">{(n as string).split(" ").map((w) => w[0]).join("")}</span>
                  <div className="grid flex-1 grid-cols-4 gap-1">
                    {PIPELINE.map((p, i) => <span key={p} className={`h-7 rounded-full text-center text-[11px] leading-7 ${i < (at as number) ? (i === (at as number) - 1 ? "bg-brand-teal font-medium text-white" : "bg-white/15 text-white/80") : "text-white/35"}`}>{p}</span>)}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="panel p-7">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><GraduationCap className="h-5 w-5" /></span>
            <h3 className="mt-6 text-lg font-semibold">Skill Development & Training</h3>
            <p className="mt-2 text-sm text-muted-foreground">Industry-oriented training programs to enhance technical and professional skills.</p>
            <ul className="mt-5 space-y-2 text-sm">
              {[["Programming", true], ["Communication", true], ["Data Science", false]].map(([r, done]) => (
                <li key={r as string} className="flex items-center justify-between rounded-full bg-muted px-4 py-2">{r}<span className={done ? "text-brand-teal" : "text-muted-foreground"}>{done ? "Done" : "Ongoing"}</span></li>
              ))}
            </ul>
          </div>
          <div className="panel p-7">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/[0.07] text-primary"><CalendarClock className="h-5 w-5" /></span>
            <h3 className="mt-6 text-lg font-semibold">Live Projects & Internships</h3>
            <p className="mt-2 text-sm text-muted-foreground">Gain practical experience through real-world projects and internship opportunities.</p>
            <div className="mt-5 grid grid-cols-7 gap-1.5 text-center text-[11px]">
              {Array.from({ length: 14 }, (_, i) => <span key={i} className={`rounded-lg py-1.5 ${i === 4 ? "bg-primary font-semibold text-primary-foreground" : i === 9 ? "bg-brand-teal font-semibold text-white" : "bg-muted text-muted-foreground"}`}>{i + 8}</span>)}
            </div>
          </div>
          <div className="panel p-7 md:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-sm"><h3 className="text-lg font-semibold">Corporate Recruitment</h3><p className="mt-2 text-sm text-muted-foreground">Post vacancies, discover candidates, shortlist profiles and manage hiring.</p></div>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/[0.07] text-primary"><BarChart3 className="h-5 w-5" /></span>
            </div>
            <div className="mt-6 flex h-36 gap-3">
              {[["Wk 1", 41], ["Wk 2", 54], ["Wk 3", 63], ["Wk 4", 72], ["Wk 5", 79], ["Wk 6", 86]].map(([d, v]) => (
                <div key={d as string} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex w-full flex-1 flex-col justify-end rounded-2xl bg-muted p-0.5"><div className="hatch rounded-[0.9rem] border border-brand-teal/50 bg-brand-teal/10 text-brand-teal/45" style={{ height: `${v}%` }} /></div>
                  <span className="text-[11px] text-muted-foreground">{d}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="panel p-7">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><Megaphone className="h-5 w-5" /></span>
            <h3 className="mt-6 text-lg font-semibold">Campus Recruitment</h3>
            <p className="mt-2 text-sm text-muted-foreground">Connect colleges, students and employers through campus hiring initiatives.</p>
          </div>
          <div className="panel p-7">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-warning/10 text-warning"><MessageSquare className="h-5 w-5" /></span>
            <h3 className="mt-6 text-lg font-semibold">Career Readiness</h3>
            <p className="mt-2 text-sm text-muted-foreground">Improve communication, interview preparation, workplace readiness and employability.</p>
          </div>
          <div className="relative min-h-[14rem] overflow-hidden rounded-[2rem]">
            <Image src={img.teamLaptop.src} alt={img.teamLaptop.alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      {/* ───── How it works ───── */}
      <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4" aria-labelledby="how">
        <div className="panel overflow-hidden p-7 md:p-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><Eyebrow>How It Works</Eyebrow><h2 id="how" className="mt-4 max-w-4xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">One Platform. Three Stakeholders. Endless Opportunities.</h2></div>
            <ArrowLink href="/register?type=STUDENT">Register as a Student</ArrowLink>
          </div>
          {JOURNEYS.map((g) => (
            <div key={g.t} className="mt-12">
              <h3 className="flex items-center gap-3 text-lg font-semibold"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><g.icon className="h-5 w-5" /></span>{g.t}</h3>
              <ol className="mt-6 grid gap-4 md:grid-cols-5 md:gap-8">
                {g.steps.map((st, i) => (
                  <li key={st} className="relative flex items-center gap-4 md:block">
                    {i < g.steps.length - 1 && <span aria-hidden="true" className="absolute -right-6 left-14 top-6 hidden border-t-2 border-dashed border-border md:block" />}
                    <span className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold ${i === g.steps.length - 1 ? "bg-brand-teal text-white" : "bg-primary text-primary-foreground"}`}>0{i + 1}</span>
                    <p className="text-sm text-muted-foreground md:mt-5">{st}</p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* ───── Why choose us ───── */}
      <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4" aria-labelledby="why">
        <div className="mb-10 px-2"><Eyebrow>Why Choose Us?</Eyebrow><h2 id="why" className="mt-4 max-w-2xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">Transforming the Way Talent Meets Opportunity</h2></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {REASONS.map((r, i) => (
            <div key={r.t} className={`rounded-[2rem] p-7 ${i === 0 ? "bg-primary text-primary-foreground" : "panel"}`}>
              <span className={`flex h-12 w-12 items-center justify-center rounded-full ${i === 0 ? "bg-brand-teal text-white" : "bg-brand-teal/10 text-brand-teal"}`}><r.icon className="h-5 w-5" /></span>
              <h3 className="mt-6 text-lg font-semibold">{r.t}</h3>
              <p className={`mt-2 text-sm leading-relaxed ${i === 0 ? "text-primary-foreground/75" : "text-muted-foreground"}`}>{r.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ───── Our industry connect: sectors, then the latest live openings ───── */}
      <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4" aria-labelledby="industries">
        <div className="flex flex-wrap items-end justify-between gap-4 px-2">
          <div><Eyebrow>Our Industry Connect</Eyebrow><h2 id="industries" className="mt-4 max-w-2xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">Connecting Talent Across Industries</h2><p className="mt-4 text-muted-foreground">Our platform aims to create career opportunities across multiple sectors.</p></div>
          <ArrowLink href="/jobs" tone="light" className="shadow-sm ring-1 ring-black/[0.04]">Explore Opportunities</ArrowLink>
        </div>
      </section>
      <div className="relative overflow-hidden py-10 [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
        <ul aria-label="Industries" className="flex w-max animate-marquee hover:[animation-play-state:paused]">
          {INDUSTRY_MARQUEE.map((r, i) => (
            <li key={i} aria-hidden={i >= INDUSTRIES.length || undefined} className="mr-3 flex items-center gap-2.5 whitespace-nowrap rounded-full bg-card px-5 py-3 text-sm font-medium shadow-sm ring-1 ring-black/[0.04]">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><r.icon className="h-3.5 w-3.5" /></span>{r.t}
            </li>
          ))}
        </ul>
      </div>
      {s.latest.length > 0 && (
        <div className="mx-auto max-w-[1320px] px-3 sm:px-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{s.latest.map((j) => <JobCard key={j.id} job={j} />)}</div>
          {s.placed > 0 && <p className="mt-4 px-2 text-sm text-muted-foreground">{s.placed} student{s.placed === 1 ? "" : "s"} hired through {SITE_BRAND.name} so far.</p>}
        </div>
      )}

      {/* ───── Training & skill development ───── */}
      <section id="training" className="mx-auto mt-24 max-w-[1320px] scroll-mt-24 px-3 sm:px-4" aria-labelledby="training-title">
        <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
          <div className="relative min-h-[20rem] overflow-hidden rounded-[2.5rem]">
            <Image src={img.classroom.src} alt={img.classroom.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          </div>
          <div className="panel p-7 md:p-12">
            <Eyebrow>Training &amp; Skill Development</Eyebrow>
            <h2 id="training-title" className="mt-4 max-w-2xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">Don&apos;t Just Earn a Degree. Build a Career.</h2>
            <p className="mt-4 text-muted-foreground">Academic knowledge is important, but industry-ready skills make the difference.</p>
            <p className="mt-3 text-muted-foreground">We facilitate structured training and development programs to help students bridge the gap between academic learning and corporate expectations.</p>
            <h3 className="mt-8 text-lg font-semibold">Our focus areas</h3>
            <CheckList items={FOCUS_AREAS} />
            <ArrowLink href="/for-students" className="mt-8">Explore Training Programs</ArrowLink>
          </div>
        </div>
      </section>

      {/* ───── Corporate section ───── */}
      <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4" aria-labelledby="corporate">
        <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
          <div className="panel p-7 md:p-12">
            <Eyebrow>For Corporates</Eyebrow>
            <h2 id="corporate" className="mt-4 max-w-2xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">Find the Right Talent. Build Your Future Workforce.</h2>
            <p className="mt-4 text-muted-foreground">Simplify your recruitment journey by connecting directly with emerging talent from colleges and across the industry.</p>
            <h3 className="mt-8 text-lg font-semibold">Corporate benefits</h3>
            <CheckList items={CORPORATE_BENEFITS} />
            <ArrowLink href="/register?type=COMPANY" className="mt-8">Register Your Company</ArrowLink>
          </div>
          <div className="relative min-h-[20rem] overflow-hidden rounded-[2.5rem]">
            <Image src={img.interview.src} alt={img.interview.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          </div>
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4" aria-labelledby="stories">
          <div className="mb-8 px-2"><Eyebrow>Stories</Eyebrow><h2 id="stories" className="mt-4 font-display text-3xl font-medium tracking-tight md:text-5xl">What our users say</h2></div>
          <div className="grid gap-3 md:grid-cols-3">
            {testimonials.slice(0, 6).map((t) => (
              <figure key={t.id} className="panel p-7">
                <Quote className="h-6 w-6 text-brand-teal" />
                <blockquote className="mt-3 text-[15px] leading-relaxed">{t.body}</blockquote>
                <figcaption className="mt-5 text-sm"><div className="font-semibold">{t.author ?? t.title}</div>{t.authorRole && <div className="text-muted-foreground">{t.authorRole}</div>}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <CtaBand title="Your Journey Starts Here." body="Whether you are a student looking for your first opportunity, a college preparing students for the future, or a corporate searching for talent, we bring everyone together. Let's build a stronger connection between education, skills and employment." href="/#who" label="Join Our Ecosystem" />
    </>
  );
}
