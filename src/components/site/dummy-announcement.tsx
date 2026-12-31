import type { LandingSections } from "@/lib/landing/schema";
import { SITE_ICONS } from "./site-icons";

/**
 * The running line under the header bar on /dummy (announcement-spot.tsx places it): the messages in the display
 * face, in navy on a white strip. It scrolls away with the page; hover pauses it.
 */
export function DummyAnnouncement({ s }: { s: LandingSections["announcement"] }) {
  // Two equal halves: the animation moves by one half, so the loop has no visible seam.
  // A few messages are repeated within a half, which has to be wider than the window.
  const half = Array.from({ length: Math.ceil(6 / s.items.length) }, () => s.items).flat();
  const run = [...half, ...half].map((m) => ({ text: m.text, Icon: SITE_ICONS[m.icon] }));
  return (
    // Thin lines above and below set the white strip apart from the white header and the page under it
    <div className="group relative overflow-hidden border-y border-brand-navy/10 bg-white text-brand-navy">
      <p className="sr-only">{s.items.map((m) => `${m.text}.`).join(" ")}</p>
      <div aria-hidden="true" className="relative flex h-11 w-max animate-marquee items-center [animation-duration:70s] group-hover:[animation-play-state:paused]">
        {run.map((m, i) => (
          <span key={i} className="flex shrink-0 items-center whitespace-nowrap pr-16 font-display text-sm font-medium tracking-[0.01em]">
            <span className="mr-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-brand-teal/10 ring-1 ring-brand-teal/20">
              <m.Icon className="h-3.5 w-3.5 text-brand-teal" />
            </span>
            {m.text}
          </span>
        ))}
      </div>
    </div>
  );
}
