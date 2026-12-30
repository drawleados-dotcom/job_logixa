import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, GraduationCap, Landmark, type LucideIcon } from "lucide-react";
import { ContactFaq } from "./contact-faq";
import { ContactForm } from "./contact-form";
import { WRAP } from "./marketing";

/** /contact, from the supplied design, in /dummy's look: its colours, type and 30px between blocks. */

const TITLE = "text-3xl font-bold leading-tight tracking-tight text-[#0f1a3a] md:text-[2.25rem]";

/** An envelope with a chat bubble over it. */
function MessageArt() {
  return (
    <svg viewBox="0 0 250 180" aria-hidden="true" className="h-auto w-full max-w-[300px] text-brand-teal" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="none" fill="#7fe3cf" fillOpacity=".45">
        <rect x="4" y="90" width="228" height="78" rx="39" />
        <circle cx="122" cy="72" r="50" fillOpacity=".5" />
      </g>
      <path d="M19 50l20 9M35 29l17 19M58 14l7 21" />
      <rect x="50" y="70" width="136" height="88" rx="12" fill="#e4faf5" />
      <path d="M54 75l54 48c6 5 14 5 20 0l54-48M54 153l43-38M182 153l-43-38" />
      <path d="M160 6h52a34 34 0 0 1 0 72h-38l-24 18 3-23A36 36 0 0 1 160 6z" fill="#f3fdfb" />
      <g stroke="none" fill="currentColor"><circle cx="164" cy="42" r="7" /><circle cx="186" cy="42" r="7" /><circle cx="208" cy="42" r="7" /></g>
    </svg>
  );
}

const HELP: { icon: LucideIcon; title: string; text: string; tile: string }[] = [
  { icon: GraduationCap, title: "Student Support", text: "Get help with your profile, applications, or career tools.", tile: "bg-[#d8f4ee]" },
  { icon: Landmark, title: "College Partnerships", text: "Ask about campus drives, placement tools, or onboarding your college.", tile: "bg-[#dcf6e9]" },
  { icon: BriefcaseBusiness, title: "Employer Partnerships", text: "Get help posting opportunities, finding candidates, or organizing campus hiring.", tile: "bg-[#dcf1f8]" },
];

export function ContactPage({ topic }: { topic?: string }) {
  return (
    <>
      <section aria-labelledby="contact-title" className="relative isolate overflow-hidden bg-[linear-gradient(100deg,#e6f1fc_0%,#dff0fc_40%,#c3e7fb_72%,#a1d8f8_100%)]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(160deg,transparent_45%,rgba(255,255,255,0.45)_58%,transparent_72%)]" />
        <div className={`${WRAP} grid items-center gap-6 py-[30px] sm:grid-cols-[1fr_auto] md:py-10`}>
          <div>
            <h1 id="contact-title" className="text-[2.75rem] leading-[1.1] tracking-tight text-[#0f1a3a] md:text-6xl">Let’s Connect</h1>
            <p className="mt-3 max-w-[34rem] text-lg leading-snug md:text-2xl md:leading-snug">Questions about careers, campus partnerships or hiring? Reach the TalentSphere team.</p>
          </div>
          <div className="hidden w-[220px] sm:block md:w-[300px]"><MessageArt /></div>
        </div>
      </section>

      <div className="bg-[linear-gradient(180deg,#eef5fd_0%,#f6f9fe_100%)]">
        <div className={`${WRAP} grid items-start gap-[30px] py-[30px] lg:grid-cols-[1.55fr_1fr]`}>
          <section id="message" aria-labelledby="message-title" className="scroll-mt-24 rounded-[20px] bg-white p-5 shadow-[0_18px_44px_-28px_rgba(15,35,90,0.45)] ring-1 ring-[#dfe8f3] sm:p-8">
            <h2 id="message-title" className={TITLE}>Send us a message</h2>
            <ContactForm topic={topic} />
          </section>
          <section aria-labelledby="help-title" className="lg:pt-5">
            <h2 id="help-title" className={TITLE}>How can we help?</h2>
            <ul className="mt-6 grid gap-5">
              {HELP.map((h) => (
                <li key={h.title} className="flex items-center gap-5 rounded-[18px] bg-white p-5 shadow-[0_14px_34px_-24px_rgba(15,35,90,0.45)] ring-1 ring-black/[0.04]">
                  <span aria-hidden="true" className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl text-brand-teal sm:h-[88px] sm:w-[88px] ${h.tile}`}><h.icon className="h-12 w-12" strokeWidth={1.7} /></span>
                  <div>
                    <h3 className="text-xl leading-tight tracking-tight text-[#0f1a3a] sm:text-[1.4rem]">{h.title}</h3>
                    <p className="mt-1.5 leading-snug">{h.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <div className="bg-[linear-gradient(180deg,#e9f5f8_0%,#eaf7f3_60%,#f3faf9_100%)]">
        <div className={`${WRAP} space-y-[30px] py-[30px]`}>
          <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24">
            <h2 id="faq-title" className={`${TITLE} mb-5`}>Frequently Asked Questions</h2>
            <ContactFaq />
          </section>
          <section aria-labelledby="find-title" className="rounded-[20px] bg-[linear-gradient(100deg,#a9edda_0%,#d3f6ea_45%,#a5ecd9_100%)] px-5 py-7 text-center ring-1 ring-brand-teal">
            <h2 id="find-title" className={TITLE}>Find your place in TalentSphere</h2>
            <Link href="/" className="group mt-4 inline-flex h-12 items-center gap-3 rounded-xl bg-[#0c2350] px-7 text-lg font-semibold text-white transition-colors hover:bg-[#13306e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c2350] focus-visible:ring-offset-2">
              Explore TalentSphere <ArrowRight aria-hidden="true" className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
