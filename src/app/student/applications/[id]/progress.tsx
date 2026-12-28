"use client";
import * as React from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ProgressStep = { label: string; note: string; state: "done" | "current" | "upcoming" | "closed" };

/** The stages of an application from left to right. Where they don't fit (phones), the row scrolls and starts at the current one. */
export function ApplicationProgress({ steps }: { steps: ProgressStep[] }) {
  const row = React.useRef<HTMLOListElement>(null);
  const at = steps.findIndex((s) => s.state === "current" || s.state === "closed");
  React.useEffect(() => {
    const el = row.current, step = el?.children[at] as HTMLElement | undefined;
    if (el && step) el.scrollLeft = step.offsetLeft - (el.clientWidth - step.offsetWidth) / 2;
  }, [at]);
  return (
    <ol ref={row} tabIndex={0} aria-label="Application progress" className="relative flex overflow-x-auto rounded-lg pb-1 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {steps.map((s, i) => (
        <li key={s.label} aria-current={s.state === "current" || s.state === "closed" ? "step" : undefined} className="relative min-w-[6.75rem] flex-1 px-1.5 pt-0.5 text-center">
          {i > 0 && <span aria-hidden="true" className={cn("absolute right-1/2 top-[13px] h-0.5 w-full", s.state === "upcoming" ? "bg-border" : s.state === "closed" ? "bg-destructive/40" : "bg-emerald-600")} />}
          <span className={cn("relative z-[1] mx-auto flex h-6 w-6 items-center justify-center rounded-full border-2",
            s.state === "done" ? "border-emerald-600 bg-emerald-600 text-white" : s.state === "current" ? "border-primary bg-primary text-white" : s.state === "closed" ? "border-destructive bg-destructive text-white" : "border-border bg-card")}>
            {s.state === "done" && <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3} />}
            {s.state === "current" && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-white" />}
            {s.state === "closed" && <X aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3} />}
          </span>
          <span className={cn("mt-2 block text-sm font-medium leading-tight", s.state === "current" && "text-primary", s.state === "closed" && "text-destructive", s.state === "upcoming" && "text-muted-foreground")}>{s.label}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{s.note}</span>
        </li>
      ))}
    </ol>
  );
}
