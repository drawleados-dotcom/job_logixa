"use client";
import * as React from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OPEN_SECTION_EVENT } from "@/components/app/open-section";

/**
 * The profile's tab bar. Links to a section (#academic, #projects, … from the completion list,
 * notifications and emails) open the tab that holds it and scroll to it.
 *
 * In-page clicks are caught here rather than through `hashchange`: Next.js <Link href="#x">
 * updates the hash with history.pushState, which fires no `hashchange`, and clicking the
 * same link twice changes nothing either.
 */
export function ProfileTabs({ tabs, sectionTab, children }: { tabs: { value: string; label: string }[]; sectionTab: Record<string, string>; children: React.ReactNode }) {
  const [tab, setTab] = React.useState(tabs[0]!.value);
  // The section to scroll to once its tab has rendered; `n` re-triggers the same section.
  // `open`: also open the section's form (the profile strength links).
  const [jump, setJump] = React.useState<{ id: string; n: number; open?: boolean } | null>(null);

  React.useEffect(() => {
    const open = (id: string, openForm = false) => {
      const target = sectionTab[id];
      if (!target) return false;
      setTab(target);
      setJump((j) => ({ id, n: (j?.n ?? 0) + 1, open: openForm }));
      return true;
    };
    const fromHash = () => open(decodeURIComponent(window.location.hash.slice(1)));
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href^='#']");
      if (!a) return;
      const id = decodeURIComponent(a.getAttribute("href")!.slice(1));
      if (!open(id, a.hasAttribute("data-open-form"))) return;
      e.preventDefault();
      if (window.location.hash !== `#${id}`) history.pushState(history.state, "", `#${id}`);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    // Capture phase, so this runs before Next.js's own Link click handler.
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick, true);
    };
  }, [sectionTab]);

  React.useEffect(() => {
    if (!jump) return;
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(jump.id);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      if (!jump.open || !el) return;
      // Open the section's form; sections without one are highlighted instead.
      window.dispatchEvent(new CustomEvent(OPEN_SECTION_EVENT, { detail: jump.id }));
      el.classList.add("section-flash");
      window.setTimeout(() => el.classList.remove("section-flash"), 1600);
    });
    return () => cancelAnimationFrame(raf);
  }, [jump]);

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList variant="boxes" aria-label="Profile sections">
        {/* Tighter just above xl, where the side column leaves too little room for every tab. */}
        {tabs.map((t) => <TabsTrigger key={t.value} value={t.value} className="xl:max-[1365px]:px-2.5">{t.label}</TabsTrigger>)}
      </TabsList>
      {children}
    </Tabs>
  );
}
