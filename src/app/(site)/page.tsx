import Link from "next/link";
import Image from "next/image";
import {
  Search, MapPin, Building2, GraduationCap, School, ShieldCheck, KanbanSquare, CalendarClock, BarChart3, BadgeCheck, Megaphone, ArrowRight, Quote,
} from "lucide-react";
import { publicHomeStats } from "@/lib/services/public-jobs";
import { publicContent } from "@/lib/services/platform";
import { JobCard } from "@/components/site/job-card";
import { Button } from "@/components/ui/button";
import { withBase } from "@/lib/base-path";

const BENEFITS = [
  { icon: ShieldCheck, t: "Verified employers & colleges", d: "Every company and institution is reviewed before it can post jobs or run drives." },
  { icon: KanbanSquare, t: "One pipeline, end to end", d: "From application to shortlist, interviews, offer and joining — tracked in one place." },
  { icon: CalendarClock, t: "Interviews without clashes", d: "Scheduling checks candidate and panel calendars, sends reminders and keeps a full history." },
  { icon: BadgeCheck, t: "Eligibility built in", d: "Degree, branch, batch, CGPA and backlog rules are checked automatically, with clear reasons." },
  { icon: Megaphone, t: "Campus drives made simple", d: "Colleges invite employers, publish drives and notify exactly the eligible students." },
  { icon: BarChart3, t: "Live placement analytics", d: "Placement %, offers, joining and hiring funnels by department, batch and employer." },
];

const STEPS = [
  { n: 1, t: "Register & verify", d: "Students verify email and mobile; employers and colleges are verified by our team." },
  { n: 2, t: "Discover & post", d: "Employers publish roles and drives; students get matched jobs and internships." },
  { n: 3, t: "Apply & interview", d: "One-click applications, screening, assessments and interviews — all tracked." },
  { n: 4, t: "Offer & join", d: "Offers, acceptance and joining are recorded, and colleges verify the placement." },
];

export default async function Home() {
  const [s, banners, testimonials] = await Promise.all([publicHomeStats(), publicContent("BANNER"), publicContent("TESTIMONIAL")]);
  const banner = banners[0];
  return (
    <>
      {banner && (
        <div className="bg-brand-navy text-sm text-white">
          <div className="container flex flex-wrap items-center justify-center gap-2 py-2 text-center">
            <span>{banner.title}</span>
            {banner.body.startsWith("/") && <Link href={banner.body} className="font-semibold underline underline-offset-2">Learn more</Link>}
          </div>
        </div>
      )}

      <section className="relative overflow-hidden border-b bg-gradient-to-br from-brand-navy via-brand-blue to-brand-teal text-white">
        <div className="container grid items-center gap-10 py-16 md:py-24 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="mb-3 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium">Campus recruitment · Employment · Career readiness</p>
            <h1 className="max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">From campus to career — on one platform.</h1>
            <p className="mt-4 max-w-2xl text-lg text-white/85">Logixa connects students, colleges and employers: find jobs and internships, run placement drives, and hire with a complete, verified recruitment pipeline.</p>
            <form action={withBase("/jobs")} className="mt-8 flex max-w-3xl flex-col gap-2 rounded-xl bg-white p-2 text-foreground shadow-lg sm:flex-row" role="search">
              <label className="flex flex-1 items-center gap-2 px-3"><Search className="h-4 w-4 text-muted-foreground" /><span className="sr-only">Keyword</span><input name="q" placeholder="Job title, skill or company" className="h-10 w-full bg-transparent text-sm outline-none" /></label>
              <label className="flex flex-1 items-center gap-2 border-t px-3 sm:border-l sm:border-t-0"><MapPin className="h-4 w-4 text-muted-foreground" /><span className="sr-only">Location</span><input name="location" placeholder="City or Remote" className="h-10 w-full bg-transparent text-sm outline-none" /></label>
              <Button type="submit" size="lg">Search jobs</Button>
            </form>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="secondary"><Link href="/register?type=STUDENT">I&apos;m a student</Link></Button>
              <Button asChild size="lg" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/register?type=COMPANY">I&apos;m hiring</Link></Button>
              <Button asChild size="lg" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/register?type=COLLEGE">I run placements</Link></Button>
            </div>
          </div>
          <div className="hidden justify-center lg:flex">
            <div className="rounded-full bg-white p-2 shadow-2xl ring-8 ring-white/20">
              <Image src={withBase("/brand/logixa-logo.png")} alt="Logixa" width={300} height={300} priority className="h-72 w-72 rounded-full" />
            </div>
          </div>
        </div>
      </section>

      <section className="container py-10" aria-label="Platform in numbers">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { n: s.jobs, l: "Open roles", h: "/jobs" },
            { n: s.internships, l: "Internships", h: "/internships" },
            { n: s.companies, l: "Verified employers", h: "/for-employers" },
            { n: s.colleges, l: "Partner colleges", h: "/for-colleges" },
          ].map((x) => (
            <Link key={x.l} href={x.h} className="rounded-xl border bg-card p-5 transition hover:border-primary"><div className="text-3xl font-bold text-brand-blue">{x.n}</div><div className="text-sm text-muted-foreground">{x.l}</div></Link>
          ))}
        </div>
        {s.placed > 0 && <p className="mt-3 text-sm text-muted-foreground">{s.placed} student{s.placed === 1 ? "" : "s"} hired through Logixa so far.</p>}
      </section>

      <section className="container grid gap-4 md:grid-cols-3" aria-labelledby="who">
        <h2 id="who" className="sr-only">Who Logixa is for</h2>
        {[
          { icon: GraduationCap, t: "Students", d: "Build a verified profile, apply with one click, and follow every application through interviews, offers and joining.", h: "/for-students", c: "/register?type=STUDENT", cl: "Create your profile" },
          { icon: Building2, t: "Employers", d: "Post jobs, screen applicants on a drag-and-drop pipeline, schedule interviews and issue offers from approved templates.", h: "/for-employers", c: "/register?type=COMPANY", cl: "Start hiring" },
          { icon: School, t: "Colleges", d: "Manage student records, run placement drives, set placement policies and verify every placement outcome.", h: "/for-colleges", c: "/register?type=COLLEGE", cl: "Set up your campus" },
        ].map((c) => (
          <div key={c.t} className="flex flex-col rounded-xl border bg-card p-6">
            <c.icon className="h-7 w-7 text-brand-teal" />
            <h3 className="mt-3 text-lg font-semibold">For {c.t.toLowerCase()}</h3>
            <p className="mt-1 flex-1 text-sm text-muted-foreground">{c.d}</p>
            <div className="mt-4 flex items-center gap-4 text-sm"><Link href={c.c} className="font-medium text-primary hover:underline">{c.cl} →</Link><Link href={c.h} className="text-muted-foreground hover:text-foreground">Learn more</Link></div>
          </div>
        ))}
      </section>

      <section className="container mt-16" aria-labelledby="benefits">
        <h2 id="benefits" className="text-2xl font-semibold">Why Logixa</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => <div key={b.t} className="rounded-xl border bg-card p-5"><b.icon className="h-6 w-6 text-primary" /><h3 className="mt-3 font-semibold">{b.t}</h3><p className="mt-1 text-sm text-muted-foreground">{b.d}</p></div>)}
        </div>
      </section>

      <section className="mt-16 border-y bg-muted/40 py-14" aria-labelledby="how">
        <div className="container">
          <h2 id="how" className="text-2xl font-semibold">How it works</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-4">
            {STEPS.map((st) => <li key={st.n} className="rounded-xl border bg-card p-5"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-blue text-sm font-bold text-white">{st.n}</span><h3 className="mt-3 font-semibold">{st.t}</h3><p className="mt-1 text-sm text-muted-foreground">{st.d}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="container mt-16">
        <div className="mb-4 flex items-end justify-between"><h2 className="text-2xl font-semibold">Latest opportunities</h2><Link href="/jobs" className="text-sm font-medium text-primary hover:underline">View all jobs →</Link></div>
        {s.latest.length === 0 ? <p className="text-muted-foreground">No open jobs yet — check back soon.</p> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{s.latest.map((j) => <JobCard key={j.id} job={j} />)}</div>}
      </section>

      {testimonials.length > 0 && (
        <section className="container mt-16" aria-labelledby="stories">
          <h2 id="stories" className="text-2xl font-semibold">What our users say</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {testimonials.slice(0, 6).map((t) => (
              <figure key={t.id} className="rounded-xl border bg-card p-6">
                <Quote className="h-5 w-5 text-brand-teal" />
                <blockquote className="mt-2 text-sm">{t.body}</blockquote>
                <figcaption className="mt-4 text-sm"><div className="font-semibold">{t.author ?? t.title}</div>{t.authorRole && <div className="text-muted-foreground">{t.authorRole}</div>}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="container mt-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-gradient-to-r from-brand-navy to-brand-blue p-8 text-white md:flex-row md:items-center">
          <div><h2 className="text-2xl font-semibold">Ready to get started?</h2><p className="mt-1 text-white/80">Create a free account in minutes. Employers and colleges are verified within a few working days.</p></div>
          <Button asChild size="lg" variant="secondary"><Link href="/register">Create an account <ArrowRight /></Link></Button>
        </div>
      </section>
    </>
  );
}
