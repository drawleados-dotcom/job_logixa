"use client";
import * as React from "react";

/** Compact from this far down the page; large again only near the top, so the bar doesn't flicker at the threshold. */
const SHRINK_AT = 50;
const GROW_AT = 20;

/**
 * The website's header bar, across the full width of the window. It stays at the top while the page scrolls:
 * roomy at first, a little lower once scrolled (on large screens). It always takes the same room in the page
 * (the large size), so shrinking never moves the content; the empty band left under the lower bar lets clicks
 * through. Children style themselves with group-data-[compact=true]/hdr.
 */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [compact, setCompact] = React.useState(false);
  React.useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const y = window.scrollY;
      setCompact((c) => (c ? y > GROW_AT : y > SHRINK_AT));
    };
    // At most one check per frame, and only when the page actually scrolls.
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header data-compact={compact} className="group/hdr pointer-events-none sticky top-0 z-40 h-16 lg:h-20">
      <a href="#main" className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <div className="pointer-events-auto relative border-b border-black/[0.06] bg-card/95 backdrop-blur-md transition-shadow duration-300 group-data-[compact=true]/hdr:shadow-[0_10px_30px_-18px_rgba(15,23,42,0.35)]">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-3 px-4 transition-[height] duration-300 ease-out lg:h-20 lg:group-data-[compact=true]/hdr:h-16">
          {children}
        </div>
      </div>
    </header>
  );
}
