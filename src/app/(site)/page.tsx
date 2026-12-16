import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { publicHomeStats } from "@/lib/services/public-jobs";
import { publicContent } from "@/lib/services/platform";
import { SITE_BRAND } from "@/lib/brand";
import { SITE_IMAGES } from "@/lib/site-images";
import { JobCard } from "@/components/site/job-card";
import { JobSearchFields, QuickFilters } from "@/components/site/job-search";
import { ArrowLink, CheckList, CtaBand, Eyebrow, Section, SectionHeading, Testimonials, TextLink } from "@/components/site/marketing";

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
  { photo: SITE_IMAGES.studying, t: "Students", d: "Turn your education into a career. Discover job opportunities, internships, industry-oriented training and practical live projects to build the skills employers seek.", tag: "Learn. Build. Apply. Get Hired.", h: "/for-students", c: "/jobs", cl: "Explore Student Opportunities" },
  { photo: SITE_IMAGES.lecture, t: "Colleges", d: "Strengthen your placement ecosystem through industry connections, student development programs, internships, live projects and campus recruitment opportunities.", tag: "Empower Students. Enhance Placements.", h: "/for-colleges", c: "/register?type=COLLEGE", cl: "Register Your Institution" },
  { photo: SITE_IMAGES.handshake, t: "Corporates", d: "Find the right talent for your organization. Post job requirements, connect with qualified candidates, shortlist applicants and streamline your recruitment process.", tag: "Discover Talent. Hire Smarter.", h: "/for-employers", c: "/register?type=COMPANY", cl: "Hire Talent" },
];

const OFFERS = [
  { photo: SITE_IMAGES.offerJobs, t: "Job Opportunities", d: "Discover job openings across industries and apply directly." },
  { photo: SITE_IMAGES.offerTraining, t: "Skill Development & Training", d: "Industry-oriented training programs to enhance technical and professional skills." },
  { photo: SITE_IMAGES.offerProjects, t: "Live Projects & Internships", d: "Gain practical experience through real-world projects and internship opportunities." },
  { photo: SITE_IMAGES.offerRecruitment, t: "Corporate Recruitment", d: "Post vacancies, discover candidates, shortlist profiles and manage hiring." },
  { photo: SITE_IMAGES.graduate, t: "Campus Recruitment", d: "Connect colleges, students and employers through campus hiring initiatives." },
  { photo: SITE_IMAGES.offerReadiness, t: "Career Readiness", d: "Improve communication, interview preparation, workplace readiness and employability." },
];

const JOURNEYS = [
  { t: "Students", steps: [
    "Register and create your professional profile.", "Explore training, projects and internship opportunities.", "Develop skills and improve your employability.",
    "Discover jobs and apply to suitable opportunities.", "Track applications and progress towards your career.",
  ] },
  { t: "Colleges", steps: [
    "Register your institution and onboard students.", "Identify student development requirements.", "Connect with training and industry opportunities.",
    "Coordinate campus recruitment and placement activities.", "Monitor student participation and outcomes.",
  ] },
  { t: "Corporates", steps: [
    "Register your company and create a corporate profile.", "Post job openings and hiring requirements.", "Search and discover suitable candidates.",
    "Shortlist applicants and schedule interviews.", "Hire the right talent for your organization.",
  ] },
];

const REASONS = [
  { t: "One Connected Ecosystem", d: "Students, colleges, trainers and corporates under one platform." },
  { t: "Industry-Relevant Skills", d: "Training programs aligned with evolving industry requirements." },
  { t: "Practical Learning", d: "Live projects and internships that help students gain hands-on experience." },
  { t: "Direct Corporate Connections", d: "Connect students with employers and real job opportunities." },
  { t: "Simplified Recruitment", d: "Help companies manage candidate discovery and hiring." },
  { t: "Career-Focused Approach", d: "Focus on employability, practical exposure and career progression." },
];

const INDUSTRIES = [
  { photo: SITE_IMAGES.sectorIt, t: "IT & Software" }, { photo: SITE_IMAGES.sectorPharma, t: "Pharma & Healthcare" }, { photo: SITE_IMAGES.sectorManufacturing, t: "Manufacturing" },
  { photo: SITE_IMAGES.sectorBanking, t: "Banking & Finance" }, { photo: SITE_IMAGES.sectorBusiness, t: "Business Services" }, { photo: SITE_IMAGES.sectorEngineering, t: "Engineering" },
];

const FOCUS_AREAS = [
  "Technical skills and emerging technologies", "Artificial Intelligence, Machine Learning and Data Science", "Programming and software development",
  "Communication and interpersonal skills", "Aptitude and logical reasoning", "Interview preparation and workplace readiness", "Industry-oriented live projects",
];

const CORPORATE_BENEFITS = [
  "Post job openings and hiring requirements", "Access student and professional talent pools", "Search and shortlist suitable candidates",
  "Connect with colleges for campus recruitment", "Manage applications and interview processes", "Discover internship and entry-level talent",
];

const H2 = "mt-2 text-balance text-3xl font-semibold leading-tight tracking-tight md:text-4xl md:leading-tight";
const SPLIT = "grid items-center gap-10 lg:grid-cols-2 lg:gap-16";

export default async function Home() {
  const [s, banners, testimonials] = await Promise.all([publicHomeStats(), publicContent("BANNER"), publicContent("TESTIMONIAL")]);
  const banner = banners[0];
  return (
    <>
      {/* The hero keeps the grey canvas, which continues behind the floating header. */}
      <div className="-mt-[4.75rem] bg-background pb-12 pt-[4.75rem] md:pb-16">
      {banner && (
        <div className="mx-auto mt-3 max-w-[1320px] px-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-full bg-brand-teal px-5 py-2.5 text-center text-sm text-white">
            <span>{banner.title}</span>
            {banner.body.startsWith("/") && <Link href={banner.body} className="font-semibold underline underline-offset-2">Learn more</Link>}
          </div>
        </div>
      )}

      {/* ───── Hero: intro, one sign-in card per audience, closing line ───── */}
      <section className="mx-auto max-w-[1320px] space-y-3 px-3 pt-6 sm:px-4">
        <div className="dot-grid flex flex-col items-center rounded-[2.5rem] bg-card px-7 py-10 text-center shadow-sm ring-1 ring-black/[0.04] md:px-14">
          <h1 className="max-w-4xl animate-rise text-balance font-display text-4xl font-medium leading-[1.2] tracking-tight md:text-5xl md:leading-[1.2]">
            Bridging the Gap Between Education and <span className="inline-block whitespace-nowrap rounded-full bg-brand-teal px-4 pb-[0.1em] text-white">Employment</span>
          </h1>
          <p className="mt-4 max-w-3xl animate-rise text-balance text-lg text-muted-foreground [animation-delay:80ms]">Empowering students with industry-ready skills, connecting colleges with career opportunities, and helping corporates discover the right talent.</p>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {PORTALS.map((p, i) => (
            <article key={p.t} className="flex animate-rise pt-3 flex-col items-center text-center" style={{ animationDelay: `${160 + i * 80}ms` }}>
              <div className="relative z-10 h-36 w-36 overflow-hidden rounded-full bg-primary shadow-lg ring-8 ring-card">
                <Image src={p.photo.src} alt={p.photo.alt} fill priority sizes="144px" className={`object-cover ${p.focus}`} />
              </div>
              <div className="panel -mt-16 flex w-full flex-1 flex-col items-center px-6 pb-6 pt-20">
                <h2 className="font-display text-2xl font-semibold">{p.t}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{p.d}</p>
                <div className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-4">
                  <ArrowLink href={p.login}>{p.cta}</ArrowLink>
                  <Link href={p.register} aria-label={`Register: ${p.t}`} className="py-2 text-sm font-semibold text-brand-teal hover:underline">Register</Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="flex animate-rise flex-col items-center justify-between gap-5 rounded-[2.5rem] bg-primary px-7 py-7 text-center text-primary-foreground [animation-delay:400ms] md:px-12 lg:flex-row lg:text-left">
          <p className="max-w-2xl text-lg">A single platform where learning meets opportunity and talent meets industry.</p>
          <div className="flex flex-wrap items-center justify-center gap-3 lg:shrink-0 lg:flex-nowrap">
            <ArrowLink href="/jobs" tone="teal">Explore Opportunities</ArrowLink>
            <ArrowLink href="/contact?topic=PARTNERSHIP" tone="light">Partner with Us</ArrowLink>
          </div>
        </div>
      </section>
      </div>

      {/* ───── Find jobs and internships ───── */}
      <Section labelledBy="latest">
        <SectionHeading id="latest" title="Latest opportunities" action={<TextLink href="/jobs">View all jobs</TextLink>} />
        <form action="/jobs" role="search" aria-label="Search jobs"><JobSearchFields /></form>
        <QuickFilters internshipsLink className="mt-4" />
        {s.latest.length === 0 ? <p className="mt-10 text-muted-foreground">No open jobs yet. Check back soon.</p> : <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{s.latest.map((j) => <JobCard key={j.id} job={j} />)}</div>}
        {s.placed > 0 && <p className="mt-5 text-sm text-muted-foreground">{s.placed} student{s.placed === 1 ? "" : "s"} hired through {SITE_BRAND.name} so far.</p>}
      </Section>

      {/* ───── Who we serve ───── */}
      <Section tone="tint" labelledBy="who">
        <SectionHeading id="who" eyebrow="Who We Serve" title="A connected ecosystem for education, skill development and employment." intro={SITE_BRAND.message} />
        <div className="grid gap-x-8 gap-y-12 md:grid-cols-3">
          {AUDIENCES.map((c) => (
            <article key={c.t} className="flex flex-col">
              <div className="relative aspect-[3/2] overflow-hidden rounded-2xl"><Image src={c.photo.src} alt={c.photo.alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover object-[65%_50%]" /></div>
              <h3 className="mt-5 text-xl font-semibold"><Link href={c.h} className="hover:text-primary hover:underline">For {c.t}</Link></h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{c.d}</p>
              <p className="my-3 text-sm font-semibold text-brand-teal">{c.tag}</p>
              <div className="mt-auto"><TextLink href={c.c}>{c.cl}</TextLink></div>
            </article>
          ))}
        </div>
      </Section>

      {/* ───── What we offer ───── */}
      <Section labelledBy="offer">
        <SectionHeading id="offer" eyebrow="What We Offer" title="Everything You Need to Move Forward" intro="A complete ecosystem designed to prepare students for the professional world and help organizations access emerging talent." />
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-12">
          {OFFERS.map((o) => (
            <div key={o.t}>
              <div className="relative aspect-[16/9] overflow-hidden rounded-2xl"><Image src={o.photo.src} alt={o.photo.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover object-[50%_25%]" /></div>
              <h3 className="mt-4 text-lg font-semibold">{o.t}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{o.d}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ───── How it works ───── */}
      <Section tone="tint" labelledBy="how">
        <SectionHeading id="how" eyebrow="How It Works" title="One Platform. Three Stakeholders. Endless Opportunities." action={<ArrowLink href="/register?type=STUDENT">Register as a Student</ArrowLink>} />
        <div className="grid gap-12 md:grid-cols-3">
          {JOURNEYS.map((g) => (
            <div key={g.t}>
              <h3 className="text-xl font-semibold">{g.t}</h3>
              <ol className="mt-6">
                {g.steps.map((st, i) => (
                  <li key={st} className="relative flex gap-4 pb-6 last:pb-0">
                    {i < g.steps.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[15px] top-8 w-0.5 bg-primary/15" />}
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
                    <p className="pt-1 text-[15px] leading-relaxed">{st}</p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </Section>

      {/* ───── Why choose us ───── */}
      <Section labelledBy="why" className={SPLIT}>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl"><Image src={SITE_IMAGES.teamLaptop.src} alt={SITE_IMAGES.teamLaptop.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div>
        <div>
          <Eyebrow>Why Choose Us?</Eyebrow>
          <h2 id="why" className={H2}>Transforming the Way Talent Meets Opportunity</h2>
          <dl className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2">
            {REASONS.map((r) => <div key={r.t}><dt className="font-display font-semibold">{r.t}</dt><dd className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{r.d}</dd></div>)}
          </dl>
        </div>
      </Section>

      {/* ───── Our industry connect ───── */}
      <Section tone="tint" labelledBy="industries">
        <SectionHeading id="industries" eyebrow="Our Industry Connect" title="Connecting Talent Across Industries" intro="Our platform aims to create career opportunities across multiple sectors." action={<TextLink href="/jobs">Explore Opportunities</TextLink>} />
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-3 lg:grid-cols-6">
          {INDUSTRIES.map((r) => (
            <li key={r.t}>
              <div className="relative aspect-square overflow-hidden rounded-2xl"><Image src={r.photo.src} alt={r.photo.alt} fill sizes="(min-width: 1024px) 16vw, (min-width: 768px) 33vw, 50vw" className="object-cover" /></div>
              <p className="mt-3 font-display font-semibold">{r.t}</p>
            </li>
          ))}
        </ul>
      </Section>

      {/* ───── Training & skill development ───── */}
      <Section id="training" labelledBy="training-title" className={SPLIT}>
        <div>
          <Eyebrow>Training &amp; Skill Development</Eyebrow>
          <h2 id="training-title" className={H2}>Don&apos;t Just Earn a Degree. Build a Career.</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">Academic knowledge is important, but industry-ready skills make the difference.</p>
          <p className="mt-3 leading-relaxed text-muted-foreground">We facilitate structured training and development programs to help students bridge the gap between academic learning and corporate expectations.</p>
          <h3 className="mb-4 mt-8 text-lg font-semibold">Our focus areas</h3>
          <CheckList items={FOCUS_AREAS} />
          <ArrowLink href="/for-students" className="mt-8">Explore Training Programs</ArrowLink>
        </div>
        <div className="relative order-first aspect-[4/3] overflow-hidden rounded-2xl lg:order-none"><Image src={SITE_IMAGES.classroom.src} alt={SITE_IMAGES.classroom.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div>
      </Section>

      {/* ───── Corporate section ───── */}
      <Section tone="tint" labelledBy="corporate" className={SPLIT}>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl"><Image src={SITE_IMAGES.corporateTeam.src} alt={SITE_IMAGES.corporateTeam.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover object-[65%_50%]" /></div>
        <div>
          <Eyebrow>For Corporates</Eyebrow>
          <h2 id="corporate" className={H2}>Find the Right Talent. Build Your Future Workforce.</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">Simplify your recruitment journey by connecting directly with emerging talent from colleges and across the industry.</p>
          <h3 className="mb-4 mt-8 text-lg font-semibold">Corporate benefits</h3>
          <CheckList items={CORPORATE_BENEFITS} />
          <ArrowLink href="/register?type=COMPANY" className="mt-8">Register Your Company</ArrowLink>
        </div>
      </Section>

      {testimonials.length > 0 && (
        <Section labelledBy="stories">
          <SectionHeading id="stories" eyebrow="Stories" title="What our users say" />
          <Testimonials items={testimonials.slice(0, 6)} />
        </Section>
      )}

      <CtaBand title="Your Journey Starts Here." body="Whether you are a student looking for your first opportunity, a college preparing students for the future, or a corporate searching for talent, we bring everyone together. Let's build a stronger connection between education, skills and employment." href="/#who" label="Join Our Ecosystem" />
    </>
  );
}
