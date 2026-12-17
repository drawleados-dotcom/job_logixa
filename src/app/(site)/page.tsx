import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { placedCount, searchPublicJobs } from "@/lib/services/public-jobs";
import { ChevronRight } from "lucide-react";
import { publicContent } from "@/lib/services/platform";
import { SITE_BRAND } from "@/lib/brand";
import { DEFAULT_FAQS } from "@/lib/site-content";
import { SECTORS, isSector } from "@/lib/sectors";
import { SITE_IMAGES } from "@/lib/site-images";
import { ContactForm } from "@/components/site/contact-form";
import { JobCard } from "@/components/site/job-card";
import { JOB_FILTERS, filterHref, JobSearchFields, QuickFilters, type JobFilters } from "@/components/site/job-search";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLink, CheckList, CtaBand, Eyebrow, FaqList, Section, SectionHeading, Stories, TextLink } from "@/components/site/marketing";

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
  { photo: SITE_IMAGES.studying, t: "Students", d: "Turn your education into a career. Discover job opportunities, internships, industry-oriented training and practical live projects to build the skills employers seek.", tag: "Learn. Build. Apply. Get Hired.", c: "/#jobs", cl: "Explore Student Opportunities" },
  { photo: SITE_IMAGES.lecture, t: "Colleges", d: "Strengthen your placement ecosystem through industry connections, student development programs, internships, live projects and campus recruitment opportunities.", tag: "Empower Students. Enhance Placements.", c: "/register?type=COLLEGE", cl: "Register Your Institution" },
  { photo: SITE_IMAGES.handshake, t: "Corporates", d: "Find the right talent for your organization. Post job requirements, connect with qualified candidates, shortlist applicants and streamline your recruitment process.", tag: "Discover Talent. Hire Smarter.", c: "/register?type=COMPANY", cl: "Hire Talent" },
];

const OFFERS = [
  { photo: SITE_IMAGES.offerJobs, t: "Job Opportunities", d: "Discover job openings across industries and apply directly." },
  { photo: SITE_IMAGES.offerTraining, t: "Skill Development & Training", d: "Industry-oriented training programs to enhance technical and professional skills." },
  { photo: SITE_IMAGES.offerProjects, t: "Live Projects & Internships", d: "Gain practical experience through real-world projects and internship opportunities." },
  { photo: SITE_IMAGES.offerRecruitment, t: "Corporate Recruitment", d: "Post vacancies, discover candidates, shortlist profiles and manage hiring." },
  { photo: SITE_IMAGES.graduate, t: "Campus Recruitment", d: "Connect colleges, students and employers through campus hiring initiatives." },
  { photo: SITE_IMAGES.offerReadiness, t: "Career Readiness", d: "Improve communication, interview preparation, workplace readiness and employability." },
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

const REASONS = [
  { t: "One Connected Ecosystem", d: "Students, colleges, trainers and corporates under one platform." },
  { t: "Industry-Relevant Skills", d: "Training programs aligned with evolving industry requirements." },
  { t: "Practical Learning", d: "Live projects and internships that help students gain hands-on experience." },
  { t: "Direct Corporate Connections", d: "Connect students with employers and real job opportunities." },
  { t: "Simplified Recruitment", d: "Help companies manage candidate discovery and hiring." },
  { t: "Career-Focused Approach", d: "Focus on employability, practical exposure and career progression." },
];

const INDUSTRIES = [
  { photo: SITE_IMAGES.sectorIt, sector: "it" }, { photo: SITE_IMAGES.sectorPharma, sector: "pharma" }, { photo: SITE_IMAGES.sectorManufacturing, sector: "manufacturing" },
  { photo: SITE_IMAGES.sectorBanking, sector: "banking" }, { photo: SITE_IMAGES.sectorBusiness, sector: "business" }, { photo: SITE_IMAGES.sectorEngineering, sector: "engineering" },
] as const;

const FOCUS_AREAS = [
  "Technical skills and emerging technologies", "Artificial Intelligence, Machine Learning and Data Science", "Programming and software development",
  "Communication and interpersonal skills", "Aptitude and logical reasoning", "Interview preparation and workplace readiness", "Industry-oriented live projects",
];

const CORPORATE_BENEFITS = [
  "Post job openings and hiring requirements", "Access student and professional talent pools", "Search and shortlist suitable candidates",
  "Connect with colleges for campus recruitment", "Manage applications and interview processes", "Discover internship and entry-level talent",
];

const OBJECTIVES = [
  "Simplify and digitize campus recruitment", "Connect students directly with employers", "Help colleges manage placement activities and student outcomes",
  "Let employers post jobs, screen applicants and conduct interviews", "Track student progress from registration to employment", "Give every stakeholder clear reports and analytics",
];

const FAQ_GROUPS = [["GENERAL", "General"], ["STUDENT", "Students"], ["COLLEGE", "Colleges"], ["EMPLOYER", "Corporates"]] as const;

/** Jobs shown on the page; the rest are in the student portal. */
const JOBS_SHOWN = 6;

const H2 = "mt-2 text-balance text-3xl font-semibold leading-tight tracking-tight md:text-4xl md:leading-tight";
const SPLIT = "grid items-center gap-10 lg:grid-cols-2 lg:gap-16";

/** The whole public website: one page whose sections are the menu (components/site/site-nav.tsx). */
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const text = (v: string | string[] | undefined) => (typeof v === "string" && v.trim() ? v : undefined);
  const filters: JobFilters = Object.fromEntries(JOB_FILTERS.map((k) => [k, text(sp[k])]));
  const searching = Object.values(filters).some(Boolean);
  const [jobs, placed, banners, testimonials, faqItems] = await Promise.all([searchPublicJobs(filters), placedCount(), publicContent("BANNER"), publicContent("TESTIMONIAL"), publicContent("FAQ")]);
  const faqs = faqItems.length ? faqItems.map((f) => ({ q: f.title, a: f.body, audience: f.audience ?? "GENERAL" })) : DEFAULT_FAQS;
  const topic = text(sp.topic);
  const banner = banners[0];
  return (
    <>
      {/* The hero keeps the grey canvas, which continues behind the floating header. */}
      <div id="home" className="-mt-[4.75rem] bg-background pb-12 pt-[4.75rem] md:pb-16">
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
            <ArrowLink href="/#jobs" tone="teal">Explore Opportunities</ArrowLink>
            <ArrowLink href="/?topic=PARTNERSHIP#contact" tone="light">Partner with Us</ArrowLink>
          </div>
        </div>
      </section>
      </div>

      {/* ───── Find jobs and internships ───── */}
      <Section id="jobs" labelledBy="jobs-title">
        <SectionHeading id="jobs-title" title="Latest opportunities" action={<TextLink href="/student/jobs">View all jobs</TextLink>} />
        {/* The key refills the fields when a quick filter or a link changes the search. */}
        <form key={JSON.stringify(filters)} action="/#jobs" role="search" aria-label="Search jobs">
          <JobSearchFields q={filters.q} location={filters.location} />
          {JOB_FILTERS.filter((k) => k !== "q" && k !== "location" && filters[k]).map((k) => <input key={k} type="hidden" name={k} value={filters[k]} />)}
        </form>
        <QuickFilters filters={filters} className="mt-4" />
        {searching && <p role="status" className="mt-6 font-semibold">{jobs.total} open role{jobs.total === 1 ? "" : "s"}{filters.q && <> matching “{filters.q}”</>}{isSector(filters.sector) && <> in {SECTORS[filters.sector].label}</>}</p>}
        {jobs.items.length === 0 ? <p className="mt-6 text-muted-foreground">{filters.sector && jobs.total === 0 && !filters.q ? "No open jobs in this industry right now. Check back soon or clear the filters." : searching ? "Nothing matches your search. Try a different keyword or clear the filters." : "No open jobs yet. Check back soon."}</p>
          : <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{jobs.items.slice(0, JOBS_SHOWN).map((j) => <JobCard key={j.id} job={j} />)}</div>}
        {placed > 0 && <p className="mt-5 text-sm text-muted-foreground">{placed} student{placed === 1 ? "" : "s"} hired through {SITE_BRAND.name} so far.</p>}
      </Section>

      {/* ───── Who we serve ───── */}
      <Section tone="tint" id="who" labelledBy="who-title">
        <SectionHeading id="who-title" eyebrow="Who We Serve" title="A connected ecosystem for education, skill development and employment." intro={SITE_BRAND.message} />
        <div className="grid gap-x-8 gap-y-12 md:grid-cols-3">
          {AUDIENCES.map((c) => (
            <article key={c.t} className="flex flex-col">
              <div className="relative aspect-[3/2] overflow-hidden rounded-2xl"><Image src={c.photo.src} alt={c.photo.alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover object-[65%_50%]" /></div>
              <h3 className="mt-5 text-xl font-semibold">For {c.t}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{c.d}</p>
              <p className="my-3 text-sm font-semibold text-brand-teal">{c.tag}</p>
              <div className="mt-auto"><TextLink href={c.c}>{c.cl}</TextLink></div>
            </article>
          ))}
        </div>
      </Section>

      {/* ───── What we offer ───── */}
      <Section id="offer" labelledBy="offer-title">
        <SectionHeading id="offer-title" eyebrow="What We Offer" title="Everything You Need to Move Forward" intro="A complete ecosystem designed to prepare students for the professional world and help organizations access emerging talent." />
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
      <Section tone="tint" id="how" labelledBy="how-title">
        <Tabs defaultValue={JOURNEYS[0]!.t}>
          <SectionHeading id="how-title" eyebrow="How It Works" title="One Platform. Three Stakeholders. Endless Opportunities."
            action={<TabsList aria-label="How it works for">{JOURNEYS.map((g) => <TabsTrigger key={g.t} value={g.t} className="sm:px-6">{g.t}</TabsTrigger>)}</TabsList>} />
          {JOURNEYS.map((g) => (
            // Every tab stays in the page, so search engines find its text.
            <TabsContent key={g.t} value={g.t} forceMount className="mt-0 grid items-center gap-8 data-[state=inactive]:hidden data-[state=active]:animate-in data-[state=active]:fade-in-0 lg:grid-cols-2 lg:gap-16">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl lg:aspect-[5/4]"><Image src={g.photo.src} alt={g.photo.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className={`object-cover ${g.focus}`} /></div>
              <div>
                <ol className="divide-y divide-primary/10">
                  {g.steps.map((st, i) => (
                    <li key={st} className="flex items-center gap-4 py-4 first:pt-0 md:gap-6 md:py-5">
                      <span aria-hidden="true" className="w-7 shrink-0 font-display text-2xl font-semibold tabular-nums text-brand-teal md:text-3xl">{i + 1}</span>
                      <p className="font-medium leading-relaxed md:text-lg">{st}</p>
                    </li>
                  ))}
                </ol>
                <ArrowLink href={g.href} className="mt-6">{g.cta}</ArrowLink>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </Section>

      {/* ───── Why choose us ───── */}
      <Section id="why" labelledBy="why-title" className={SPLIT}>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl"><Image src={SITE_IMAGES.teamLaptop.src} alt={SITE_IMAGES.teamLaptop.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div>
        <div>
          <Eyebrow>Why Choose Us?</Eyebrow>
          <h2 id="why-title" className={H2}>Transforming the Way Talent Meets Opportunity</h2>
          <dl className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2">
            {REASONS.map((r) => <div key={r.t}><dt className="font-display font-semibold">{r.t}</dt><dd className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{r.d}</dd></div>)}
          </dl>
        </div>
      </Section>

      {/* ───── Our industry connect ───── */}
      <Section tone="tint" id="industries" labelledBy="industries-title">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5 xl:grid-cols-4">
          <div className="pb-4 sm:col-span-2 lg:col-span-3 xl:col-span-2 xl:self-center xl:pb-0 xl:pr-10">
            <Eyebrow>Our Industry Connect</Eyebrow>
            <h2 id="industries-title" className="mt-2 text-balance text-4xl font-semibold leading-[1.15] tracking-tight md:text-5xl md:leading-[1.15]">Connecting Talent Across Industries</h2>
            <p className="mt-4 max-w-md text-muted-foreground md:text-lg">Our platform aims to create career opportunities across multiple sectors.</p>
            <div className="mt-5"><TextLink href="/#jobs">Explore Opportunities</TextLink></div>
          </div>
          {INDUSTRIES.map(({ photo, sector }) => {
            const { label } = SECTORS[sector];
            return (
              <Link key={sector} href={filterHref({ sector })} className="group relative isolate flex h-48 flex-col overflow-hidden rounded-3xl border bg-gradient-to-b from-card to-card p-6 transition-[border-color,box-shadow] duration-300 hover:border-primary hover:to-tint hover:shadow-xl focus-visible:border-primary focus-visible:to-tint sm:h-64 lg:h-72">
                <h3 className="text-xl font-semibold leading-snug transition-colors group-hover:text-primary">{label}</h3>
                {/* The name again as large outlined letters behind the person */}
                <span aria-hidden="true" className="pointer-events-none absolute left-10 top-1/2 -z-10 whitespace-nowrap font-display text-5xl font-extrabold text-transparent [-webkit-text-stroke:1.5px_hsl(var(--primary)/0.08)]">{label}</span>
                <Image src={photo.src} alt="" width={photo.width} height={photo.height} className="absolute bottom-0 right-0 -z-10 h-[70%] w-auto max-w-[63%] sm:h-[62%] object-contain object-right-bottom transition-transform duration-300 group-hover:scale-105 [transform-origin:bottom_right]" />
                <span className="-ml-3 mt-auto inline-flex w-fit items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground">View jobs <ChevronRight aria-hidden="true" className="h-4 w-4" /></span>
              </Link>
            );
          })}
        </div>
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
          <ArrowLink href="/register?type=STUDENT" className="mt-8">Explore Training Programs</ArrowLink>
        </div>
        <div className="relative order-first aspect-[4/3] overflow-hidden rounded-2xl lg:order-none"><Image src={SITE_IMAGES.classroom.src} alt={SITE_IMAGES.classroom.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" /></div>
      </Section>

      {/* ───── Corporate section ───── */}
      <Section tone="tint" id="corporates" labelledBy="corporates-title" className={SPLIT}>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl"><Image src={SITE_IMAGES.corporateTeam.src} alt={SITE_IMAGES.corporateTeam.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover object-[65%_50%]" /></div>
        <div>
          <Eyebrow>For Corporates</Eyebrow>
          <h2 id="corporates-title" className={H2}>Find the Right Talent. Build Your Future Workforce.</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">Simplify your recruitment journey by connecting directly with emerging talent from colleges and across the industry.</p>
          <h3 className="mb-4 mt-8 text-lg font-semibold">Corporate benefits</h3>
          <CheckList items={CORPORATE_BENEFITS} />
          <ArrowLink href="/register?type=COMPANY" className="mt-8">Register Your Company</ArrowLink>
        </div>
      </Section>

      {/* ───── About us ───── */}
      <Section id="about" labelledBy="about-title" className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <Eyebrow>About {SITE_BRAND.name}</Eyebrow>
          <h2 id="about-title" className={H2}>One ecosystem for students, colleges and corporates.</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">Grad2Prof is a subsidiary of Logixa Technologies, established with a vision to bridge the gap between education and employment. We connect students, educational institutions, training providers and corporates through an integrated platform focused on skill development, practical learning, internships and recruitment opportunities.</p>
        </div>
        <div>
          <Eyebrow>Our Mission</Eyebrow>
          <h3 className="mb-6 mt-2 text-2xl font-semibold tracking-tight">What we set out to do</h3>
          <CheckList items={OBJECTIVES} className="" />
        </div>
      </Section>

      {testimonials.length > 0 && <Stories id="stories" eyebrow="Stories" title="What our users say" items={testimonials.slice(0, 8)} />}

      {/* ───── FAQs ───── */}
      <Section id="faq" tone={testimonials.length > 0 ? "white" : "tint"} labelledBy="faq-title">
        <SectionHeading id="faq-title" eyebrow="FAQs" title="Frequently asked questions" />
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-2">
          {FAQ_GROUPS.map(([key, label]) => {
            const list = faqs.filter((f) => f.audience === key);
            return list.length > 0 && <div key={key}><h3 className="mb-3 text-lg font-semibold">{label}</h3><FaqList items={list} /></div>;
          })}
        </div>
      </Section>

      <CtaBand title="Your Journey Starts Here." body="Whether you are a student looking for your first opportunity, a college preparing students for the future, or a corporate searching for talent, we bring everyone together. Let's build a stronger connection between education, skills and employment." href="/#who" label="Join Our Ecosystem" />

      {/* ───── Contact ───── */}
      <Section id="contact" tone="tint" labelledBy="contact-title" className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <div>
          <Eyebrow>Contact us</Eyebrow>
          <h2 id="contact-title" className={H2}>Let&apos;s talk.</h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted-foreground md:text-lg">Questions about onboarding your college, hiring on Grad2Prof, partnerships or your account? Send us a message and the team will get back to you.</p>
          <h3 className="mt-8 font-semibold">Already have an account?</h3>
          <p className="mb-1 mt-1 max-w-md text-[15px] text-muted-foreground">Sign in and raise a ticket under Help &amp; Support for account-specific help.</p>
          <TextLink href="/login">Sign in</TextLink>
        </div>
        <div className="h-fit rounded-2xl border bg-card p-6 sm:p-10">
          <h3 className="text-2xl font-semibold tracking-tight">How can we help?</h3>
          <p className="mb-8 mt-2 text-muted-foreground">Fill in the form and we&apos;ll reply to the email address you give us.</p>
          <ContactForm key={topic} topic={topic} />
        </div>
      </Section>
    </>
  );
}
