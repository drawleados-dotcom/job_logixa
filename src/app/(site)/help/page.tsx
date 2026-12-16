import type { Metadata } from "next";
import Link from "next/link";
import { FaqList, Section, TextLink } from "@/components/site/marketing";
import { publicContent } from "@/lib/services/platform";
import { DEFAULT_FAQS } from "@/lib/site-content";

export const metadata: Metadata = { title: "Help center", description: "Guides and answers for students, colleges and employers using Grad2Prof." };

const GUIDES = [
  { t: "Students", items: ["Register and verify your email and mobile number", "Complete your profile: skills with proficiency, experience, projects", "Search jobs, check eligibility and apply", "Respond to interviews and offers, or ask the employer a question"], h: "/for-students" },
  { t: "Colleges", items: ["Set up departments, courses and batches", "Import students from CSV / Excel and verify academics", "Create placement drives and invite employers", "Set your placement policy and verify placements"], h: "/for-colleges" },
  { t: "Corporates", items: ["Complete company verification", "Post a job with eligibility, skills and hiring stages", "Screen candidates and schedule interviews", "Issue offers from approved templates and confirm joining"], h: "/for-employers" },
  { t: "Account security", items: ["Reset a forgotten password from the sign-in page", "Turn on two-factor authentication in Settings", "Sign out other devices from Settings → Active sessions", "Report suspicious jobs through Contact us"], h: "/login" },
];

export default async function Help() {
  const items = await publicContent("FAQ");
  const faqs = items.length ? items.map((f) => ({ q: f.title, a: f.body })) : DEFAULT_FAQS;
  return (
    <>
      <Section>
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Help center</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">Step-by-step guides for every role. Signed-in users can raise a support ticket from <b>Help &amp; Support</b> in their portal.</p>
        <div className="mt-12 grid gap-x-16 gap-y-12 md:grid-cols-2">
          {GUIDES.map((g) => (
            <section key={g.t} className="border-t-2 border-primary/15 pt-5">
              <h2 className="text-xl font-semibold">{g.t}</h2>
              <ol className="mb-4 mt-4 list-decimal space-y-2.5 pl-5 leading-relaxed marker:font-semibold marker:text-brand-teal">{g.items.map((i) => <li key={i} className="pl-1.5">{i}</li>)}</ol>
              <TextLink href={g.h}>Learn more</TextLink>
            </section>
          ))}
        </div>
      </Section>
      <Section tone="tint" className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Popular questions</h2>
          <p className="mt-4">Still stuck? <Link href="/contact?topic=SUPPORT" className="font-semibold text-primary hover:underline">Contact support</Link></p>
        </div>
        <FaqList items={faqs.slice(0, 8)} />
      </Section>
    </>
  );
}
