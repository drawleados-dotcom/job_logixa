import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight, BadgeCheck, BarChart3, Briefcase, Building2, CalendarClock, Check, Code2, Database, GraduationCap, LineChart, MapPin, Megaphone,
  Palette, Quote, School, Search, ShieldCheck, Sparkles, Users,
} from "lucide-react";
import { publicHomeStats } from "@/lib/services/public-jobs";
import { publicContent } from "@/lib/services/platform";
import { SITE_IMAGES } from "@/lib/site-images";
import { JobCard } from "@/components/site/job-card";
import { ArrowLink, CtaBand, Eyebrow } from "@/components/site/marketing";

const ROLES = [
  { icon: Code2, t: "Software Engineering" }, { icon: Database, t: "Data & Analytics" }, { icon: Palette, t: "Product Design" }, { icon: LineChart, t: "Finance" },
  { icon: Megaphone, t: "Marketing" }, { icon: Users, t: "Human Resources" }, { icon: Briefcase, t: "Consulting" }, { icon: Building2, t: "Core Engineering" },
];

const STEPS = [
  { t: "Register & verify", d: "Students verify email and mobile; employers and colleges are verified by our team." },
  { t: "Discover & post", d: "Employers publish roles and drives; students get matched jobs and internships." },
  { t: "Apply & interview", d: "One-click applications, screening, assessments and interviews, all tracked." },
  { t: "Offer & join", d: "Offers, acceptance and joining are recorded, and colleges verify the placement." },
];

const PIPELINE = ["Applied", "Shortlisted", "Interview", "Offer"];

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
            <div className="animate-rise"><Eyebrow>Campus recruitment · Employment · Career readiness</Eyebrow></div>
            <h1 className="mt-6 animate-rise font-display text-[2.75rem] font-medium leading-[1.02] tracking-tight [animation-delay:80ms] sm:text-6xl xl:text-[4.6rem]">
              From campus
              <span className="relative mx-3 inline-block h-[0.82em] w-[1.7em] overflow-hidden rounded-full align-[-0.08em] ring-4 ring-card">
                <Image src={img.graduate.src} alt="" fill sizes="160px" className="object-cover object-top" />
              </span>
              to career, on <span className="whitespace-nowrap rounded-full bg-brand-teal px-4 text-white">one</span> platform.
            </h1>
            <p className="mt-6 max-w-xl animate-rise text-lg text-muted-foreground [animation-delay:160ms]">Logixa connects students, colleges and employers: find jobs and internships, run placement drives, and hire with a complete, verified recruitment pipeline.</p>

            <form action="/jobs" role="search" className="mt-8 flex max-w-2xl animate-rise flex-col gap-1 rounded-[1.75rem] bg-card p-2 shadow-[0_16px_40px_-20px_rgba(15,23,42,0.35)] ring-1 ring-black/[0.06] [animation-delay:240ms] sm:flex-row sm:items-center sm:rounded-full">
              <label className="flex flex-1 items-center gap-2.5 px-4"><Search className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="sr-only">Keyword</span><input name="q" placeholder="Job title, skill or company" className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" /></label>
              <span aria-hidden="true" className="hidden h-7 w-px bg-border sm:block" />
              <label className="flex flex-1 items-center gap-2.5 px-4"><MapPin className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="sr-only">Location</span><input name="location" placeholder="City or Remote" className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" /></label>
              <button type="submit" className="flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"><Search className="h-4 w-4" /> Search jobs</button>
            </form>

            <div className="mt-5 flex animate-rise flex-wrap gap-2 [animation-delay:320ms]">
              {([["/register?type=STUDENT", "I'm a student", GraduationCap], ["/register?type=COMPANY", "I'm hiring", Building2], ["/register?type=COLLEGE", "I run placements", School]] as const).map(([href, label, Icon]) => (
                <Link key={href} href={href} className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-4 text-sm font-medium transition-colors hover:bg-primary hover:text-primary-foreground"><Icon className="h-4 w-4" />{label}</Link>
              ))}
            </div>

            <div className="mt-auto flex flex-wrap items-center gap-x-8 gap-y-4 pt-12">
              {[[s.jobs, "Open roles"], [s.companies, "Verified employers"], [s.colleges, "Partner colleges"]].map(([n, l]) => (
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

      {/* ───── Roles marquee ───── */}
      <section aria-label="Roles on Logixa" className="relative overflow-hidden py-10 [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
        <div className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
          {[...ROLES, ...ROLES].map((r, i) => (
            <span key={i} aria-hidden={i >= ROLES.length || undefined} className="flex items-center gap-2.5 whitespace-nowrap rounded-full bg-card px-5 py-3 text-sm font-medium shadow-sm ring-1 ring-black/[0.04]">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><r.icon className="h-3.5 w-3.5" /></span>{r.t}
            </span>
          ))}
        </div>
      </section>

      {/* ───── Audiences ───── */}
      <section className="mx-auto max-w-[1320px] px-3 sm:px-4" aria-labelledby="who">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4 px-2">
          <div><Eyebrow>Who it&apos;s for</Eyebrow><h2 id="who" className="mt-4 max-w-2xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">Built for every side of campus hiring.</h2></div>
          <p className="max-w-sm text-muted-foreground">One verified network. Each side gets its own workspace, and everyone sees the same, up-to-date status.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { photo: img.studying, icon: GraduationCap, t: "Students", d: "Build a verified profile, apply in one click and follow every application to the offer.", h: "/for-students", c: "/register?type=STUDENT", cl: "Create your profile" },
            { photo: img.handshake, icon: Building2, t: "Employers", d: "Post jobs, screen on a pipeline, schedule interviews and send offers from templates.", h: "/for-employers", c: "/register?type=COMPANY", cl: "Start hiring" },
            { photo: img.campus, icon: School, t: "Colleges", d: "Manage student records, run placement drives, set policies and verify outcomes.", h: "/for-colleges", c: "/register?type=COLLEGE", cl: "Set up your campus" },
          ].map((c) => (
            <article key={c.t} className="group relative flex min-h-[30rem] flex-col justify-end overflow-hidden rounded-[2.5rem] bg-primary text-white">
              <Image src={c.photo.src} alt={c.photo.alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/40 to-transparent" />
              <div className="relative p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 backdrop-blur"><c.icon className="h-5 w-5" /></span>
                <h3 className="mt-4 font-display text-2xl font-semibold">For {c.t.toLowerCase()}</h3>
                <p className="mt-2 text-sm text-white/80">{c.d}</p>
                <div className="mt-5 flex items-center gap-3">
                  <Link href={c.c} className="inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-medium text-foreground transition-colors hover:bg-brand-teal hover:text-white">{c.cl}</Link>
                  <Link href={c.h} aria-label={`Learn more: for ${c.t.toLowerCase()}`} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/40 transition-colors hover:bg-white/15"><ArrowUpRight className="h-4 w-4" /></Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ───── Why Logixa (bento) ───── */}
      <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4" aria-labelledby="benefits">
        <div className="mb-10 px-2"><Eyebrow>Why Logixa</Eyebrow><h2 id="benefits" className="mt-4 max-w-2xl text-balance font-display text-3xl font-medium tracking-tight md:text-5xl">The whole placement season, on one screen.</h2></div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-[2rem] bg-primary p-7 text-primary-foreground md:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-sm"><h3 className="font-display text-2xl font-semibold">One pipeline, end to end</h3><p className="mt-2 text-sm text-primary-foreground/75">From application to shortlist, interviews, offer and joining, tracked in one place, and the student sees each move as it happens.</p></div>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal"><Sparkles className="h-5 w-5" /></span>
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
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><BadgeCheck className="h-5 w-5" /></span>
            <h3 className="mt-6 text-lg font-semibold">Eligibility built in</h3>
            <p className="mt-2 text-sm text-muted-foreground">Degree, branch, batch, CGPA and backlog rules are checked automatically, with clear reasons.</p>
            <ul className="mt-5 space-y-2 text-sm">
              {[["B.E. / B.Tech", true], ["CGPA 7.0+", true], ["No active backlogs", false]].map(([r, ok]) => (
                <li key={r as string} className="flex items-center justify-between rounded-full bg-muted px-4 py-2">{r}<span className={ok ? "text-brand-teal" : "text-destructive"}>{ok ? "Meets" : "Doesn't meet"}</span></li>
              ))}
            </ul>
          </div>
          <div className="panel p-7">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/[0.07] text-primary"><CalendarClock className="h-5 w-5" /></span>
            <h3 className="mt-6 text-lg font-semibold">Interviews without clashes</h3>
            <p className="mt-2 text-sm text-muted-foreground">Scheduling checks candidate and panel calendars, sends reminders and keeps a full history.</p>
            <div className="mt-5 grid grid-cols-7 gap-1.5 text-center text-[11px]">
              {Array.from({ length: 14 }, (_, i) => <span key={i} className={`rounded-lg py-1.5 ${i === 4 ? "bg-primary font-semibold text-primary-foreground" : i === 9 ? "bg-brand-teal font-semibold text-white" : "bg-muted text-muted-foreground"}`}>{i + 8}</span>)}
            </div>
          </div>
          <div className="panel p-7 md:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-sm"><h3 className="text-lg font-semibold">Live placement analytics</h3><p className="mt-2 text-sm text-muted-foreground">Placement %, offers, joining and hiring funnels by department, batch and employer.</p></div>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/[0.07] text-primary"><BarChart3 className="h-5 w-5" /></span>
            </div>
            <div className="mt-6 flex h-36 gap-3">
              {[["CSE", 86], ["ECE", 72], ["MECH", 54], ["EEE", 63], ["CIVIL", 41], ["IT", 79]].map(([d, v]) => (
                <div key={d as string} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex w-full flex-1 flex-col justify-end rounded-2xl bg-muted p-0.5"><div className="hatch rounded-[0.9rem] border border-brand-teal/50 bg-brand-teal/10 text-brand-teal/45" style={{ height: `${v}%` }} /></div>
                  <span className="text-[11px] text-muted-foreground">{d}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="panel p-7">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><ShieldCheck className="h-5 w-5" /></span>
            <h3 className="mt-6 text-lg font-semibold">Verified employers & colleges</h3>
            <p className="mt-2 text-sm text-muted-foreground">Every company and institution is reviewed before it can post jobs or run drives.</p>
          </div>
          <div className="panel p-7">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-warning/10 text-warning"><Megaphone className="h-5 w-5" /></span>
            <h3 className="mt-6 text-lg font-semibold">Campus drives made simple</h3>
            <p className="mt-2 text-sm text-muted-foreground">Colleges invite employers, publish drives and notify exactly the eligible students.</p>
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
            <div><Eyebrow>How it works</Eyebrow><h2 id="how" className="mt-4 font-display text-3xl font-medium tracking-tight md:text-5xl">Four steps to the offer.</h2></div>
            <ArrowLink href="/register">Create an account</ArrowLink>
          </div>
          <ol className="mt-12 grid gap-8 md:grid-cols-4">
            {STEPS.map((st, i) => (
              <li key={st.t} className="relative">
                {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute left-14 right-2 top-6 hidden border-t-2 border-dashed border-border md:block" />}
                <span className={`relative flex h-12 w-12 items-center justify-center rounded-full font-display text-sm font-semibold ${i === STEPS.length - 1 ? "bg-brand-teal text-white" : "bg-primary text-primary-foreground"}`}>0{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold">{st.t}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{st.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ───── Latest opportunities ───── */}
      <section className="mx-auto mt-24 max-w-[1320px] px-3 sm:px-4">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 px-2">
          <div><Eyebrow>Open now</Eyebrow><h2 className="mt-4 font-display text-3xl font-medium tracking-tight md:text-5xl">Latest opportunities</h2></div>
          <ArrowLink href="/jobs" tone="light" className="shadow-sm ring-1 ring-black/[0.04]">View all jobs</ArrowLink>
        </div>
        {s.latest.length === 0 ? <p className="px-2 text-muted-foreground">No open jobs yet. Check back soon.</p> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{s.latest.map((j) => <JobCard key={j.id} job={j} />)}</div>}
        {s.placed > 0 && <p className="mt-4 px-2 text-sm text-muted-foreground">{s.placed} student{s.placed === 1 ? "" : "s"} hired through Logixa so far.</p>}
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

      <CtaBand title="Ready to get started?" body="Create a free account in minutes. Employers and colleges are verified within a few working days." href="/register" label="Create an account" />
    </>
  );
}
