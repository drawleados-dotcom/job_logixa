import type { Metadata } from "next";
import Link from "next/link";
import { Building2, GraduationCap, LifeBuoy, School, ShieldCheck } from "lucide-react";
import { publicContent } from "@/lib/services/platform";
import { DEFAULT_FAQS } from "@/lib/site-content";

export const metadata: Metadata = { title: "Help center", description: "Guides and answers for students, colleges and employers using Logixa." };

const GUIDES = [
  { icon: GraduationCap, t: "Students", items: ["Register and verify your email and mobile number", "Complete your profile: skills with proficiency, documents, coding profiles", "Search jobs, check eligibility and apply", "Respond to interviews and offers, or ask the employer a question"], h: "/for-students" },
  { icon: School, t: "Colleges", items: ["Set up departments, courses and batches", "Import students from CSV / Excel and verify academics", "Create placement drives and invite employers", "Set your placement policy and verify placements"], h: "/for-colleges" },
  { icon: Building2, t: "Employers", items: ["Complete company verification", "Post a job with eligibility, skills and hiring stages", "Screen candidates and schedule interviews", "Issue offers from approved templates and confirm joining"], h: "/for-employers" },
  { icon: ShieldCheck, t: "Account security", items: ["Reset a forgotten password from the sign-in page", "Turn on two-factor authentication in Settings", "Sign out other devices from Settings → Active sessions", "Report suspicious jobs through Contact us"], h: "/login" },
];

export default async function Help() {
  const items = await publicContent("FAQ");
  const faqs = items.length ? items.map((f) => ({ q: f.title, a: f.body })) : DEFAULT_FAQS;
  return (
    <div className="container py-12">
      <h1 className="text-3xl font-bold">Help center</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">Step-by-step guides for every role. Signed-in users can raise a support ticket from <b>Help &amp; Support</b> in their portal.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {GUIDES.map((g) => (
          <section key={g.t} className="rounded-3xl border border-black/[0.05] bg-card p-6">
            <h2 className="flex items-center gap-2 font-semibold"><g.icon className="h-5 w-5 text-primary" /> {g.t}</h2>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">{g.items.map((i) => <li key={i}>{i}</li>)}</ol>
            <Link href={g.h} className="mt-3 inline-block text-sm font-medium text-primary hover:underline">Learn more →</Link>
          </section>
        ))}
      </div>
      <section className="mt-12 max-w-3xl">
        <h2 className="text-xl font-semibold">Popular questions</h2>
        <div className="mt-4 divide-y rounded-3xl border border-black/[0.05] bg-card">{faqs.slice(0, 8).map((f) => <details key={f.q} className="p-4"><summary className="cursor-pointer font-medium">{f.q}</summary><p className="mt-2 text-sm text-muted-foreground">{f.a}</p></details>)}</div>
        <p className="mt-4 flex items-center gap-2 text-sm"><LifeBuoy className="h-4 w-4 text-primary" /> Still stuck? <Link href="/contact?topic=SUPPORT" className="font-medium text-primary hover:underline">Contact support</Link></p>
      </section>
    </div>
  );
}
