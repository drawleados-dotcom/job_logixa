"use client";
import * as React from "react";

/** Compact from this far down the page; large again only near the top, so the bar doesn't flicker at the threshold. */
const SHRINK_AT = 50;
const GROW_AT = 20;

/**
 * The website's floating header: large and spacious at the top of the page, compact once the page is scrolled.
 * It always takes the same room in the page (the large size), so shrinking never moves the content; the empty
 * band left under the compact bar lets clicks through. Children style themselves with group-data-[compact=true]/hdr.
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
    <header data-compact={compact} className="group/hdr pointer-events-none sticky top-0 z-40 h-[4.75rem] px-3 pt-3 transition-[padding] duration-300 ease-out sm:px-4 lg:h-[6.5rem] lg:pt-4 lg:data-[compact=true]:pt-3">
      <a href="#main" className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <div className="pointer-events-auto relative mx-auto flex h-16 max-w-[1320px] items-center gap-3 rounded-full bg-card/90 pl-5 pr-2 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)] ring-1 ring-black/[0.05] backdrop-blur-md transition-[height,max-width,padding,box-shadow,background-color] duration-300 ease-out group-data-[compact=true]/hdr:h-14 group-data-[compact=true]/hdr:bg-card/80 group-data-[compact=true]/hdr:shadow-[0_12px_36px_-14px_rgba(15,23,42,0.28)] group-data-[compact=true]/hdr:backdrop-blur-xl lg:h-[5.5rem] lg:pl-8 lg:pr-3 lg:group-data-[compact=true]/hdr:h-16 lg:group-data-[compact=true]/hdr:max-w-[1180px] lg:group-data-[compact=true]/hdr:pl-5 lg:group-data-[compact=true]/hdr:pr-2">
        {children}
      </div>
    </header>
  );
}
