"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendChart } from "@/components/app/charts";

type Range = { key: string; label: string };

/** Short button labels for phones, where six full labels don't fit on one line. */
const SHORT: Record<string, string> = { "7d": "7D", "1m": "1M", "3m": "3M", "6m": "6M", "12m": "1Y", all: "All" };

/** True below Tailwind's sm breakpoint (640px). */
function useIsPhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return phone;
}

/**
 * Applications and hires chart with a period filter. Every period's data arrives with the page,
 * so switching period happens in place: no reload, no loading screen, no jump back to the top.
 * The address bar still shows ?range= so the choice survives a refresh or a shared link.
 */
export function TrendCard({ ranges, trends, initial, className }: { ranges: Range[]; trends: Record<string, any[]>; initial: string; className?: string }) {
  const [range, setRange] = useState(initial);
  const phone = useIsPhone();
  const label = range === "all" ? "all time" : `last ${ranges.find((r) => r.key === range)?.label}`;
  const choose = (key: string) => {
    setRange(key);
    const url = new URL(window.location.href);
    if (key === "1m") url.searchParams.delete("range");
    else url.searchParams.set("range", key);
    window.history.replaceState(window.history.state, "", url);
  };
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader className="flex-col items-stretch gap-3 space-y-0 p-4 pb-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-6 sm:pb-3">
        <CardTitle className="text-[15px] sm:text-base">Applications and hires · {label}</CardTitle>
        <div role="group" aria-label="Chart period" className="grid grid-cols-6 gap-1 rounded-full bg-muted p-1 sm:flex sm:flex-wrap">
          {ranges.map((r) => (
            <button key={r.key} type="button" onClick={() => choose(r.key)} aria-pressed={r.key === range} aria-label={r.label}
              className={cn("h-8 rounded-full px-1 text-xs font-medium transition-colors sm:h-auto sm:px-3 sm:py-1", r.key === range ? "bg-brand-navy text-white shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              <span className="sm:hidden">{SHORT[r.key] ?? r.label}</span>
              <span className="hidden sm:inline">{r.label}</span>
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="px-2 pb-4 sm:p-6 sm:pt-0">
        <TrendChart data={trends[range] ?? []} height={phone ? 220 : 260} maxTicks={phone ? 4 : 7}
          series={[{ key: "count", label: "Applications" }, { key: "hires", label: "Hires" }]} />
      </CardContent>
    </Card>
  );
}
