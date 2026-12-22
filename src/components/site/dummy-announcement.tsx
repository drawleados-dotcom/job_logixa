import type { LucideIcon } from "lucide-react";
import { BriefcaseBusiness, FileText, GraduationCap, Landmark, Rocket, Sparkles, Wrench } from "lucide-react";
import { displayItalic } from "./fonts";

/** What the running line says on /dummy: one line per audience, each with an emphasised end. */
const MESSAGES: { icon: LucideIcon; text: string; accent: string }[] = [
  { icon: Rocket, text: "Bridging the gap between", accent: "education and employment" },
  { icon: GraduationCap, text: "Students: jobs, internships and campus drives,", accent: "all in one place" },
  { icon: FileText, text: "Build a resume and portfolio", accent: "recruiters notice" },
  { icon: Landmark, text: "Colleges: run campus placements", accent: "from start to offer" },
  { icon: BriefcaseBusiness, text: "Employers: discover", accent: "job-ready graduates" },
  { icon: Wrench, text: "Training and live projects for", accent: "industry-ready skills" },
];

/**
 * The running line under the header bar on /dummy (announcement-spot.tsx places it): the messages in the display
 * face on a navy-to-teal band. It scrolls away with the page; hover pauses it.
 */
export function DummyAnnouncement() {
  // Two equal halves: the animation moves by one half, so the loop has no visible seam.
  const run = [...MESSAGES, ...MESSAGES];
  return (
    <div className="group relative overflow-hidden bg-[linear-gradient(90deg,#0b1f5c_0%,#0f3d91_45%,#0d7d73_100%)] text-white">
      <p className="sr-only">{MESSAGES.map((m) => `${m.text} ${m.accent}.`).join(" ")}</p>
      {/* A soft shine across the band */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(40%_120%_at_50%_0%,rgba(255,255,255,0.14),transparent_70%)]" />
      <div aria-hidden="true" className="relative flex h-11 w-max animate-marquee items-center [animation-duration:70s] group-hover:[animation-play-state:paused]">
        {run.map((m, i) => (
          <span key={i} className="flex shrink-0 items-center whitespace-nowrap font-display text-sm font-medium tracking-[0.01em]">
            <span className="mr-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/20">
              <m.icon className="h-3.5 w-3.5 text-teal-200" />
            </span>
            {m.text}&nbsp;<em className={`${displayItalic.className} font-semibold text-teal-200`}>{m.accent}</em>
            <Sparkles className="mx-8 h-3.5 w-3.5 text-amber-300" />
          </span>
        ))}
      </div>
    </div>
  );
}
