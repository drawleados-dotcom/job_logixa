"use client";
import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/**
 * Settings split into tabs. Every panel stays rendered (only hidden), so a link to a card such as
 * /student/settings#mobile opens the tab that holds it and scrolls to it.
 */
export function SettingsTabs({ tabs, wrap = tabs.length > 5, children }: { tabs: { value: string; label: string }[]; /** In a narrow space, onto a second row instead of scrolling sideways. The bar is as wide as the page and the tabs share it. */ wrap?: boolean; children: React.ReactNode }) {
  const [value, setValue] = React.useState(tabs[0]!.value);
  const [target, setTarget] = React.useState<HTMLElement | null>(null);
  // Scroll once the tab holding the card is showing.
  React.useEffect(() => { if (target) { target.scrollIntoView({ block: "start" }); setTarget(null); } }, [target, value]);
  React.useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const card = id ? document.getElementById(id) : null;
      const tab = card?.closest("[data-settings-tab]")?.getAttribute("data-settings-tab");
      if (!tab) return;
      setValue(tab);
      setTarget(card);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return (
    <Tabs value={value} onValueChange={setValue}>
      <TabsList variant="boxes" aria-label="Settings sections" className={wrap ? "max-sm:grid-cols-2 sm:flex sm:h-auto sm:w-full sm:flex-wrap sm:rounded-3xl" : undefined}>{tabs.map((t) => <TabsTrigger key={t.value} value={t.value} className={wrap ? "sm:flex-auto" : undefined}>{t.label}</TabsTrigger>)}</TabsList>
      {children}
    </Tabs>
  );
}

export function SettingsPanel({ value, className, children }: { value: string; className?: string; children: React.ReactNode }) {
  return (
    <TabsContent value={value} forceMount data-settings-tab={value} className={cn("mt-6 data-[state=inactive]:hidden [&>*]:min-w-0 [&_[id]]:scroll-mt-24", className)}>
      {children}
    </TabsContent>
  );
}
