import Link from "next/link";
import { ArrowRight } from "lucide-react";

const LINK = "font-semibold text-brand-teal underline underline-offset-2";

/** A list whose items start with a bold name, or are plain sentences. */
function Points({ items }: { items: (string | [name: string, text: string])[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-brand-teal">
      {items.map((i) => (typeof i === "string" ? <li key={i}>{i}</li> : <li key={i[0]}><strong>{i[0]}:</strong> {i[1]}</li>))}
    </ul>
  );
}

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "What is TalentSphere, and who can join?",
    a: <>
      <p>TalentSphere by Logixa Technologies is a connected career development, campus placement, and recruitment platform designed for students, colleges, and employers.</p>
      <p>Students can discover opportunities and develop career-ready skills, colleges can manage placement activities and connect with employers, and employers can discover talent and streamline recruitment.</p>
    </>,
  },
  {
    q: "How do I register on TalentSphere?",
    a: <>
      <p>Getting started with TalentSphere is simple:</p>
      <ol className="list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-brand-teal">
        <li>Click <Link href="/register?type=STUDENT" className={LINK}>Join Now</Link> on the homepage.</li>
        <li>Select your account type: <Link href="/register?type=STUDENT" className={LINK}>Student</Link>, <Link href="/register?type=COLLEGE" className={LINK}>College</Link>, or <Link href="/register?type=COMPANY" className={LINK}>Employer</Link>.</li>
        <li>Enter the required registration details.</li>
        <li>Verify your email address.</li>
        <li>Complete your profile to start exploring TalentSphere.</li>
      </ol>
      <p>Colleges and employers may need to complete additional organization verification before accessing certain features.</p>
    </>,
  },
  {
    q: "What opportunities can students explore?",
    a: <>
      <p>TalentSphere helps students discover opportunities that support their career growth, including:</p>
      <Points items={[
        ["Jobs", "Explore employment opportunities aligned with your skills and qualifications."],
        ["Internships", "Gain practical industry experience."],
        ["Training Programs", "Develop technical and professional skills."],
        ["Live Projects", "Work on real-world challenges and strengthen your portfolio."],
        ["Campus Recruitment", "Participate in eligible recruitment drives organized through colleges and employers."],
      ]} />
      <p>Students can explore opportunities based on their interests, skills, and career goals.</p>
    </>,
  },
  {
    q: "How does campus recruitment work?",
    a: <>
      <p>TalentSphere connects students, colleges, and employers through a streamlined campus recruitment process.</p>
      <p>Employers publish recruitment opportunities and define eligibility requirements. Colleges coordinate campus drives and share relevant opportunities with eligible students.</p>
      <p>Students can register for drives, submit applications, and track their recruitment progress. Employers manage shortlisting, assessments, interviews, and selection, while colleges monitor placement activities and outcomes.</p>
      <p>This creates a more connected and organized recruitment experience for everyone involved.</p>
    </>,
  },
  {
    q: "How does TalentSphere help students become job-ready?",
    a: <>
      <p>TalentSphere supports students throughout their career preparation journey with tools designed to improve employability.</p>
      <p>Students can:</p>
      <Points items={[
        ["Assess Career Readiness", "Understand their strengths and identify skill gaps through Career Health."],
        ["Get AI Career Guidance", "Receive personalized recommendations through AI Career Copilot."],
        ["Build Resumes and Portfolios", "Showcase education, skills, projects, and achievements."],
        ["Develop Skills", "Explore training programs, assessments, and learning plans."],
        ["Gain Practical Experience", "Discover internships and live projects."],
        ["Track Career Progress", "Monitor applications and work toward career goals."],
      ]} />
      <p>TalentSphere focuses not only on finding opportunities but also on helping students prepare for them.</p>
    </>,
  },
  {
    q: "How can colleges and employers partner with TalentSphere?",
    a: <>
      <p>TalentSphere enables colleges and employers to collaborate on student career development, campus recruitment, and hiring.</p>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <h4 className="text-[#0f1a3a]">For Colleges:</h4>
          <Points items={["Manage student placement activities.", "Connect with potential recruiting employers.", "Organize campus recruitment drives.", "Monitor student career readiness.", "Access placement insights and analytics."]} />
        </div>
        <div className="space-y-2">
          <h4 className="text-[#0f1a3a]">For Employers:</h4>
          <Points items={["Publish jobs and internships.", "Discover candidates with relevant skills.", "Connect with participating colleges.", "Organize campus hiring activities.", "Manage applications and recruitment progress."]} />
        </div>
      </div>
      <p>Colleges and employers interested in partnering with TalentSphere can visit the <a href="#message" className={LINK}>Contact Us</a> page to submit a partnership inquiry.</p>
    </>,
  },
];

/** The questions as white rows that open in place; the arrow turns down when one is open. */
export function ContactFaq() {
  return (
    <div className="space-y-3">
      {FAQ.map((f) => (
        <details key={f.q} className="group rounded-2xl bg-white shadow-[0_10px_26px_-18px_rgba(15,35,90,0.4)] ring-1 ring-black/[0.04]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 outline-none focus-visible:ring-2 focus-visible:ring-brand-teal sm:px-7 [&::-webkit-details-marker]:hidden">
            <h3 className="text-lg leading-snug tracking-tight text-[#0f1a3a] sm:text-xl">{f.q}</h3>
            <ArrowRight aria-hidden="true" className="h-6 w-6 shrink-0 text-brand-teal transition-transform duration-200 group-open:rotate-90" />
          </summary>
          <div className="max-w-5xl space-y-3 px-5 pb-6 text-base leading-relaxed sm:px-7">{f.a}</div>
        </details>
      ))}
    </div>
  );
}
