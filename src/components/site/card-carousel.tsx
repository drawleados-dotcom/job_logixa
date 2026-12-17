"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Heading with round previous/next arrows, and a row of cards that scrolls sideways when they don't fit.
 * The arrows show only when there is something to scroll to.
 */
export function CardCarousel({ heading, label, children }: { heading: React.ReactNode; label: string; children: React.ReactNode }) {
  const track = React.useRef<HTMLDivElement>(null);
  const [edge, setEdge] = React.useState({ prev: false, next: false });

  const update = React.useCallback(() => {
    const t = track.current;
    if (!t) return;
    setEdge({ prev: t.scrollLeft > 4, next: t.scrollLeft + t.clientWidth < t.scrollWidth - 4 });
  }, []);

  React.useEffect(() => {
    update();
    const t = track.current;
    if (!t) return;
    const ro = new ResizeObserver(update);
    ro.observe(t);
    return () => ro.disconnect();
  }, [update]);

  const go = (dir: 1 | -1) => {
    const t = track.current;
    const card = t?.firstElementChild as HTMLElement | null;
    if (t && card) t.scrollBy({ left: dir * (card.offsetWidth + 20), behavior: "smooth" });
  };

  const arrow = "flex h-9 w-9 items-center justify-center rounded-full text-white transition-colors disabled:cursor-default disabled:bg-neutral-300 enabled:bg-neutral-700 enabled:hover:bg-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
  return (
    <>
      <div className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="max-w-3xl">{heading}</div>
        {(edge.prev || edge.next) && (
          <div className="flex shrink-0 gap-3 self-end sm:self-auto">
            <button type="button" className={arrow} onClick={() => go(-1)} disabled={!edge.prev} aria-label="Previous"><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" className={arrow} onClick={() => go(1)} disabled={!edge.next} aria-label="Next"><ChevronRight className="h-5 w-5" /></button>
          </div>
        )}
      </div>
      <div ref={track} onScroll={update} role="list" aria-label={label} className="-mx-4 -mb-16 -mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-4 px-4 pb-16 pt-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
    </>
  );
}
