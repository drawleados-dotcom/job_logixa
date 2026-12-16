import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Building2, Check, GraduationCap, School } from "lucide-react";
import { ArrowLink, CtaBand, Eyebrow, PageHero } from "@/components/site/marketing";
import { Button } from "@/components/ui/button";
import { SITE_IMAGES } from "@/lib/site-images";

export const metadata: Metadata = { title: "About us", description: "Grad2Prof is a subsidiary of Logixa Technologies, established with a vision to bridge the gap between education and employment." };

const OBJECTIVES = [
  "Simplify and digitize campus recruitment",
  "Connect students directly with employers",
  "Help colleges manage placement activities and student outcomes",
  "Let employers post jobs, screen applicants and conduct interviews",
  "Track student progress from registration to employment",
  "Give every stakeholder clear reports and analytics",
];

export default function About() {
  const credits = [...new Set(Object.values(SITE_IMAGES).map((i) => i.credit))];
  return (
    <>
      <PageHero eyebrow="About Grad2Prof" title="One ecosystem for students, colleges and corporates." image={SITE_IMAGES.friends}
        intro="Grad2Prof is a subsidiary of Logixa Technologies, established with a vision to bridge the gap between education and employment. We connect students, educational institutions, training providers and corporates through an integrated platform focused on skill development, practical learning, internships and recruitment opportunities."
        actions={<><ArrowLink href="/register?type=STUDENT">Create an account</ArrowLink><Button asChild size="lg" variant="outline"><Link href="/contact">Contact us</Link></Button></>} />

      <section className="mx-auto max-w-[1320px] px-3 py-20 sm:px-4">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="panel p-7 md:p-10">
            <Eyebrow>Our Mission</Eyebrow>
            <h2 className="mt-4 font-display text-3xl font-medium tracking-tight md:text-4xl">What we set out to do</h2>
            <ul className="mt-6 space-y-2.5">
              {OBJECTIVES.map((o) => <li key={o} className="flex items-center gap-3 rounded-full bg-muted px-4 py-2.5 text-sm"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-teal text-white"><Check className="h-3.5 w-3.5" /></span>{o}</li>)}
            </ul>
          </div>
          <div className="grid gap-3">
            {[
              { icon: GraduationCap, t: "Students", d: "Build verified profiles, discover jobs and internships, and track progress to employment." },
              { icon: School, t: "Colleges", d: "Manage student records, placement drives, policies and outcomes." },
              { icon: Building2, t: "Corporates", d: "Post roles, screen and interview applicants, and issue offers." },
            ].map((c, i) => (
              <div key={c.t} className={`flex items-start gap-5 rounded-[2rem] p-7 ${i === 0 ? "bg-primary text-primary-foreground" : "panel"}`}>
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${i === 0 ? "bg-brand-teal text-white" : "bg-brand-teal/10 text-brand-teal"}`}><c.icon className="h-5 w-5" /></span>
                <div><h3 className="text-lg font-semibold">{c.t}</h3><p className={`mt-1 text-sm ${i === 0 ? "text-primary-foreground/75" : "text-muted-foreground"}`}>{c.d}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-3 sm:px-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
          <div className="relative min-h-[20rem] overflow-hidden rounded-[2.5rem]">
            <Image src={SITE_IMAGES.classroom.src} alt={SITE_IMAGES.classroom.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          </div>
          <div className="panel space-y-4 p-7 text-[15px] leading-relaxed md:p-12">
            <Eyebrow>How we work</Eyebrow>
            <h2 className="font-display text-3xl font-medium tracking-tight md:text-4xl">Trust, by design.</h2>
            <p>Every employer and college is verified before it can post jobs or run drives. Students verify their email and mobile number, and their college confirms their enrolment and academic record. Role-based access means each person sees only what their organization and role allow.</p>
            <p>Live projects, industry training and career-readiness programs are coming next. Taking part in them will always be optional: buying training is never a condition for applying to ordinary jobs.</p>
            <p className="text-muted-foreground">Backed by Logixa Technologies, Grad2Prof aims to build meaningful industry connections and create pathways for students to transition successfully from classrooms to professional careers.</p>
          </div>
        </div>
      </section>

      <CtaBand title="Join students, colleges and corporates on Grad2Prof." href="/register?type=STUDENT" label="Create an account" />
      <p className="mx-auto mt-6 max-w-[1320px] px-6 text-xs text-muted-foreground">Photos on this site are from Unsplash, by {credits.join(", ")}.</p>
    </>
  );
}
