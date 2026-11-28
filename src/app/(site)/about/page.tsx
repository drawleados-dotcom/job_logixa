import type { Metadata } from "next";
import Link from "next/link";
import { Building2, GraduationCap, School, Target } from "lucide-react";
import { PageHero } from "@/components/site/marketing";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "About us", description: "About Logixa — campus recruitment, employment and career readiness." };

const OBJECTIVES = [
  "Simplify and digitize campus recruitment",
  "Connect students directly with employers",
  "Help colleges manage placement activities and student outcomes",
  "Let employers post jobs, screen applicants and conduct interviews",
  "Track student progress from registration to employment",
  "Give every stakeholder clear reports and analytics",
];

export default function About() {
  return (
    <>
      <PageHero eyebrow="About Logixa" title="One ecosystem for students, colleges and employers." intro="Logixa is a campus recruitment, employment and career-readiness platform. We bring recruitment, internships and placement management together so talented students reach the right opportunities — and colleges and employers can see every step." />
      <section className="container grid gap-10 py-14 lg:grid-cols-2">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-semibold"><Target className="h-6 w-6 text-brand-teal" /> What we set out to do</h2>
          <ul className="mt-4 space-y-2 text-sm">{OBJECTIVES.map((o) => <li key={o} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-teal" />{o}</li>)}</ul>
        </div>
        <div className="space-y-4">
          {[
            { icon: GraduationCap, t: "Students", d: "Build verified profiles, discover jobs and internships, and track progress to employment." },
            { icon: School, t: "Colleges", d: "Manage student records, placement drives, policies and outcomes." },
            { icon: Building2, t: "Employers", d: "Post roles, screen and interview applicants, and issue offers." },
          ].map((c) => <div key={c.t} className="flex gap-4 rounded-xl border bg-card p-5"><c.icon className="h-6 w-6 shrink-0 text-primary" /><div><h3 className="font-semibold">{c.t}</h3><p className="text-sm text-muted-foreground">{c.d}</p></div></div>)}
        </div>
      </section>
      <section className="border-y bg-muted/40 py-14">
        <div className="container max-w-3xl space-y-4 text-sm leading-relaxed">
          <h2 className="text-2xl font-semibold">How we work</h2>
          <p>Every employer and college is verified before it can post jobs or run drives. Students verify their email and mobile number, and their college confirms their enrolment and academic record. Role-based access means each person sees only what their organization and role allow.</p>
          <p>Live projects, industry training and career-readiness programs are coming next. Taking part in them will always be optional — buying training is never a condition for applying to ordinary jobs.</p>
          <p>Logixa is built by the Logixa team (IT services · staffing · lead generation).</p>
        </div>
      </section>
      <section className="container flex flex-wrap gap-3 py-10">
        <Button asChild size="lg"><Link href="/register">Create an account</Link></Button>
        <Button asChild size="lg" variant="outline"><Link href="/contact">Contact us</Link></Button>
      </section>
    </>
  );
}
