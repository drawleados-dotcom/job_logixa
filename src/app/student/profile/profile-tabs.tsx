"use client";
import * as React from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * The profile's tab bar. Links to a section (#academic, #resume, … from the completion list,
 * notifications and emails) open the tab that holds it and scroll to it.
 */
export function ProfileTabs({ tabs, sectionTab, children }: { tabs: { value: string; label: string }[]; sectionTab: Record<string, string>; children: React.ReactNode }) {
  const [tab, setTab] = React.useState(tabs[0]!.value);
  React.useEffect(() => {
    const sync = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = sectionTab[id];
      if (!target) return;
      setTab(target);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [sectionTab]);
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList aria-label="Profile sections" className="w-full justify-start sm:w-auto">
        {tabs.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
      </TabsList>
      {children}
    </Tabs>
  );
}
