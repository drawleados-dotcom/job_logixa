import Link from "next/link";
import { Search, MapPin, Building2, GraduationCap, School, Laptop, Briefcase, Layers } from "lucide-react";
import { publicHomeStats } from "@/lib/services/public-jobs";
import { JobCard } from "@/components/site/job-card";
import { Button } from "@/components/ui/button";

export default async function Home() {
  const s = await publicHomeStats();
  return (
    <>
      <section className="border-b bg-gradient-to-b from-primary/10 to-background">
        <div className="container py-16 md:py-24">
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">Find your first job or internship — and apply in minutes.</h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{s.jobs} open roles from {s.companies} verified companies. Track every application from applied to hired.</p>
          <form action="/jobs" className="mt-8 flex max-w-3xl flex-col gap-2 rounded-xl border bg-background p-2 shadow-sm sm:flex-row">
            <label className="flex flex-1 items-center gap-2 px-3"><Search className="h-4 w-4 text-muted-foreground" /><input name="q" placeholder="Job title, skill or company" className="h-10 w-full bg-transparent text-sm outline-none" /></label>
            <label className="flex flex-1 items-center gap-2 border-t px-3 sm:border-l sm:border-t-0"><MapPin className="h-4 w-4 text-muted-foreground" /><input name="location" placeholder="City or Remote" className="h-10 w-full bg-transparent text-sm outline-none" /></label>
            <Button type="submit" size="lg">Search jobs</Button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {[["React", "/jobs?q=React"], ["Python", "/jobs?q=Python"], ["Data", "/jobs?q=Data"], ["Internships", "/jobs?type=INTERNSHIP"], ["Remote", "/jobs?mode=REMOTE"]].map(([l, h]) => <Link key={h} href={h} className="rounded-full border bg-background px-3 py-1 hover:border-primary">{l}</Link>)}
          </div>
        </div>
      </section>

      <section className="container grid gap-4 py-10 sm:grid-cols-3">
        {[{ icon: Briefcase, n: s.jobs, l: "Open roles", h: "/jobs" }, { icon: Layers, n: s.internships, l: "Internships", h: "/jobs?type=INTERNSHIP" }, { icon: Laptop, n: (s.byMode.REMOTE ?? 0) + (s.byMode.HYBRID ?? 0), l: "Remote & hybrid", h: "/jobs?mode=REMOTE" }].map((x) => (
          <Link key={x.l} href={x.h} className="flex items-center gap-4 rounded-xl border bg-card p-5 hover:border-primary"><x.icon className="h-8 w-8 text-primary" /><div><div className="text-2xl font-bold">{x.n}</div><div className="text-sm text-muted-foreground">{x.l}</div></div></Link>
        ))}
      </section>

      <section className="container">
        <div className="mb-4 flex items-end justify-between"><h2 className="text-2xl font-semibold">Latest jobs</h2><Link href="/jobs" className="text-sm font-medium text-primary hover:underline">View all jobs →</Link></div>
        {s.latest.length === 0 ? <p className="text-muted-foreground">No open jobs yet.</p> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{s.latest.map((j) => <JobCard key={j.id} job={j} />)}</div>}
      </section>

      <section className="container mt-16 grid gap-4 md:grid-cols-3">
        {[
          { icon: GraduationCap, t: "For students", d: "Build a profile and resume, apply with one click, and follow each application through interviews and offers.", a: "Student sign in", h: "/login?as=student" },
          { icon: Building2, t: "For companies", d: "Post jobs, manage candidates on a drag-and-drop pipeline, schedule interviews and send offers.", a: "Company sign in", h: "/login?as=company" },
          { icon: School, t: "For colleges", d: "Run placement drives, share internships, and track placements by department.", a: "College sign in", h: "/login?as=college" },
        ].map((c) => (
          <div key={c.t} className="rounded-xl border bg-card p-6"><c.icon className="h-6 w-6 text-primary" /><h3 className="mt-3 font-semibold">{c.t}</h3><p className="mt-1 text-sm text-muted-foreground">{c.d}</p><Link href={c.h} className="mt-4 inline-block text-sm font-medium text-primary hover:underline">{c.a} →</Link></div>
        ))}
      </section>
    </>
  );
}
