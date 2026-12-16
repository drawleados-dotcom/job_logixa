import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLink, CheckList, CtaBand, Eyebrow, PageHero, Section, WRAP } from "@/components/site/marketing";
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
  const credits = [...new Set(Object.values(SITE_IMAGES).map((i) => i.credit).filter(Boolean))];
  return (
    <>
      <PageHero eyebrow="About Grad2Prof" title="One ecosystem for students, colleges and corporates." image={SITE_IMAGES.friends}
        intro="Grad2Prof is a subsidiary of Logixa Technologies, established with a vision to bridge the gap between education and employment. We connect students, educational institutions, training providers and corporates through an integrated platform focused on skill development, practical learning, internships and recruitment opportunities."
        actions={<><ArrowLink href="/register?type=STUDENT">Create an account</ArrowLink><Button asChild size="lg" variant="outline"><Link href="/contact">Contact us</Link></Button></>} />

      <Section className="grid gap-14 lg:grid-cols-2 lg:gap-16">
        <div>
          <Eyebrow>Our Mission</Eyebrow>
          <h2 className="mb-8 mt-2 text-3xl font-semibold tracking-tight md:text-4xl">What we set out to do</h2>
          <CheckList items={OBJECTIVES} className="" />
        </div>
        <dl className="divide-y border-y">
          {[
            { t: "Students", d: "Build verified profiles, discover jobs and internships, and track progress to employment." },
            { t: "Colleges", d: "Manage student records, placement drives, policies and outcomes." },
            { t: "Corporates", d: "Post roles, screen and interview applicants, and issue offers." },
          ].map((c) => (
            <div key={c.t} className="py-6"><dt className="font-display text-lg font-semibold">{c.t}</dt><dd className="mt-1 leading-relaxed text-muted-foreground">{c.d}</dd></div>
          ))}
        </dl>
      </Section>

      <Section tone="tint" className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
          <Image src={SITE_IMAGES.classroom.src} alt={SITE_IMAGES.classroom.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
        <div className="space-y-4 leading-relaxed">
          <Eyebrow>How we work</Eyebrow>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Trust, by design.</h2>
          <p>Every employer and college is verified before it can post jobs or run drives. Students verify their email and mobile number, and their college confirms their enrolment and academic record. Role-based access means each person sees only what their organization and role allow.</p>
          <p>Live projects, industry training and career-readiness programs are coming next. Taking part in them will always be optional: buying training is never a condition for applying to ordinary jobs.</p>
          <p className="text-muted-foreground">Backed by Logixa Technologies, Grad2Prof aims to build meaningful industry connections and create pathways for students to transition successfully from classrooms to professional careers.</p>
        </div>
      </Section>

      <CtaBand photo={SITE_IMAGES.teamLaptop} title="Join students, colleges and corporates on Grad2Prof." href="/register?type=STUDENT" label="Create an account" />
      <p className={`${WRAP} pb-10 text-xs text-muted-foreground`}>Photos on this site include work from Unsplash by {credits.join(", ")}.</p>
    </>
  );
}
