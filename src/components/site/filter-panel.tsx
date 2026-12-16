"use client";
import * as React from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

/** The job filters: always open beside the list on large screens, behind a button on small ones. */
export function FilterPanel({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="h-fit lg:sticky lg:top-24">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="job-filters"
        className="flex h-12 w-full items-center gap-2 rounded-xl border border-input bg-card px-4 text-sm font-semibold lg:hidden">
        <SlidersHorizontal className="h-4 w-4" /> Filters
        {count > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{count}</span>}
        <ChevronDown className={cn("ml-auto h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      <div id="job-filters" className={cn("mt-4 space-y-4 lg:mt-0 lg:block", !open && "hidden")}>
        <p className="hidden text-lg font-semibold lg:block">Filters</p>
        {children}
      </div>
    </div>
  );
}
