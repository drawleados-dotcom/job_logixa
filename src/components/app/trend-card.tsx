"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendChart } from "@/components/app/charts";

type Range = { key: string; label: string };

/**
 * Applications and hires chart with a period filter. Every period's data arrives with the page,
 * so switching period happens in place: no reload, no loading screen, no jump back to the top.
 * The address bar still shows ?range= so the choice survives a refresh or a shared link.
 */
export function TrendCard({ ranges, trends, initial, className }: { ranges: Range[]; trends: Record<string, any[]>; initial: string; className?: string }) {
  const [range, setRange] = useState(initial);
  const label = range === "all" ? "all time" : `last ${ranges.find((r) => r.key === range)?.label}`;
  const choose = (key: string) => {
    setRange(key);
    const url = new URL(window.location.href);
    if (key === "1m") url.searchParams.delete("range");
    else url.searchParams.set("range", key);
    window.history.replaceState(window.history.state, "", url);
  };
  return (
    <Card className={className}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle>Applications and hires · {label}</CardTitle>
        <div role="group" aria-label="Chart period" className="flex flex-wrap gap-1 rounded-full bg-muted p-1">
          {ranges.map((r) => (
            <button key={r.key} type="button" onClick={() => choose(r.key)} aria-pressed={r.key === range}
              className={cn("rounded-full px-3 py-1 text-xs font-medium transition-colors", r.key === range ? "bg-brand-navy text-white shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {r.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent><TrendChart data={trends[range] ?? []} series={[{ key: "count", label: "Applications" }, { key: "hires", label: "Hires" }]} /></CardContent>
    </Card>
  );
}
