"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** The sections of the landing page in the menu, in page order (the ids are in app/(site)/page.tsx). */
const SECTIONS = [
  ["home", "Home"], ["who", "Who We Serve"], ["offer", "What We Offer"], ["how", "How It Works"], ["why", "Why Us"],
  ["industries", "Industries"], ["training", "Training"], ["corporates", "Corporates"],
] as const;

/** The section in view on the landing page, or "" between menu sections and on other pages. */
function useCurrentSection(path: string) {
  const [current, setCurrent] = React.useState("");
  React.useEffect(() => {
    setCurrent("");
    // A section is current while it crosses a line a little above the middle of the window.
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) setCurrent((c) => (e.isIntersecting ? e.target.id : c === e.target.id ? "" : c));
    }, { rootMargin: "-40% 0px -60% 0px" });
    document.querySelectorAll("#main > [id]").forEach((s) => seen.observe(s));
    return () => seen.disconnect();
  }, [path]);
  return current;
}

/** Links that scroll to the sections of the landing page. */
export function SiteNav({ label, className, linkClassName, onNavigate }: { label: string; className: string; linkClassName: string; onNavigate?: () => void }) {
  const path = usePathname();
  const current = useCurrentSection(path);
  return (
    <nav aria-label={label} className={className}>
      {SECTIONS.map(([id, name]) => (
        // On the landing page only the hash changes, so a job search in the address is kept.
        <Link key={id} href={path === "/" ? `#${id}` : `/#${id}`} onClick={onNavigate} aria-current={current === id ? "location" : undefined}
          className={cn("whitespace-nowrap rounded-full transition-colors hover:bg-muted hover:text-foreground", linkClassName, current === id ? "font-semibold text-primary" : "text-foreground/75")}>{name}</Link>
      ))}
    </nav>
  );
}
