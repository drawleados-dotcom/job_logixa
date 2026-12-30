"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { MovableId } from "@/lib/landing/schema";
import { DUMMY_HIDDEN } from "./dummy-sections";

/** The sections of the landing page in the menu, in page order: [id, name] (landingMenu in lib/landing/schema.ts). */
export type MenuSection = [id: string, name: string];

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

/** Sections without a menu entry of their own that light up another one: Training is part of Solutions (What We Offer). */
const PART_OF: Record<string, string> = { training: "offer" };

/** Pages of their own at the end of the menu, after the sections. */
const PAGES: [href: string, name: string][] = [["/contact", "Contact Us"]];

/** The website menu: links that scroll to the sections of the landing page, then the pages. */
export function SiteNav({ sections, label, className, linkClassName, onNavigate }: { sections: MenuSection[]; label: string; className: string; linkClassName: string; onNavigate?: () => void }) {
  const path = usePathname();
  const current = useCurrentSection(path);
  const onPage = path === "/" || path === "/site-preview" || path === "/dummy";
  // /dummy leaves some sections out, so their links would lead nowhere there; /contact has the same menu
  const listed = path === "/dummy" || path === "/contact" ? sections.filter(([id]) => !DUMMY_HIDDEN.includes(id as MovableId)) : sections;
  const active = listed.some(([id]) => id === current) ? current : PART_OF[current] ?? "";
  const look = (on: boolean) => cn("whitespace-nowrap rounded-full transition-colors hover:bg-muted hover:text-foreground", linkClassName, on ? "font-semibold text-primary" : "text-foreground/75");
  return (
    <nav aria-label={label} className={className}>
      {listed.map(([id, name]) => (
        // On the landing page only the hash changes, so a job search in the address is kept.
        <Link key={id} href={onPage ? `#${id}` : `/#${id}`} onClick={onNavigate} aria-current={active === id ? "location" : undefined}
          className={look(active === id)}>{name}</Link>
      ))}
      {PAGES.map(([href, name]) => <Link key={href} href={href} onClick={onNavigate} aria-current={path === href ? "page" : undefined} className={cn(look(path === href), path === href && "relative after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-full after:bg-brand-teal max-lg:after:hidden")}>{name}</Link>)}
    </nav>
  );
}
