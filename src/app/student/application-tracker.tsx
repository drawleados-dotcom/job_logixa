"use client";
import * as React from "react";
import Link from "next/link";
import type { TrackerStep } from "@/lib/services/analytics";
import { cn } from "@/lib/utils";

const STEPS: { key: TrackerStep; label: string; title: string; empty: string }[] = [
  { key: "applied", label: "Applied", title: "Applied jobs", empty: "You haven't applied to any jobs yet." },
  { key: "shortlisted", label: "Shortlisted", title: "Shortlisted jobs", empty: "No shortlisted jobs yet. When an employer shortlists you, the job appears here." },
  { key: "interviews", label: "Interviews", title: "Jobs with interviews", empty: "No interviews yet. When an employer schedules one, the job appears here." },
  { key: "offers", label: "Offers", title: "Jobs with offers", empty: "No offers yet. When an employer sends you one, the job appears here." },
];

/** The colour a step takes while it is chosen: its box, and its arrow over the next one. */
const CHOSEN: Record<TrackerStep, { bg: string; fill: string }> = {
  applied: { bg: "bg-blue-600", fill: "fill-blue-600" },
  shortlisted: { bg: "bg-violet-600", fill: "fill-violet-600" },
  interviews: { bg: "bg-orange-700", fill: "fill-orange-700" },
  offers: { bg: "bg-pink-700", fill: "fill-pink-700" },
};

/**
 * The application tracker. A step lists its jobs below, on this page; pressing it again goes back to
 * the latest activity. `rows`: every application, the last one to change first; `recent`: how many
 * of them show while no step is chosen.
 */
export function ApplicationTracker({ head, rows, recent }: { head: React.ReactNode; rows: { id: string; steps: TrackerStep[]; row: React.ReactNode }[]; recent: number }) {
  const [key, setKey] = React.useState<TrackerStep | null>(null);
  const step = STEPS.find((s) => s.key === key);
  const shown = step ? rows.filter((r) => r.steps.includes(step.key)) : rows.slice(0, recent);
  return (
    <section aria-label="Application tracker" className="panel min-w-0 overflow-hidden">
      <div className="bg-primary p-5 text-primary-foreground">
        {head}
        <ol className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl sm:grid-cols-4 sm:gap-0">
          {STEPS.map((s, i) => {
            const on = s.key === key;
            return (
              // From sm up each step ends in an arrow over the next one; the last one is teal, the chosen one takes its own colour.
              <li key={s.key} className={cn("relative", on ? CHOSEN[s.key].bg : i === STEPS.length - 1 ? "bg-brand-teal" : "bg-sidebar-accent")}>
                {i > 0 && <svg aria-hidden="true" viewBox="0 0 12 60" preserveAspectRatio="none" className="pointer-events-none absolute inset-y-0 left-0 hidden h-full w-3 sm:block"><path d="M0 0L12 30L0 60Z" className={STEPS[i - 1]!.key === key ? CHOSEN[STEPS[i - 1]!.key].fill : "fill-sidebar-accent"} /><path d="M0 0L12 30L0 60" fill="none" stroke="white" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>}
                <button type="button" aria-pressed={on} aria-controls="tracker-jobs" onClick={() => setKey(on ? null : s.key)}
                  className={cn("block w-full px-5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white", !on && "hover:bg-white/10")}>
                  <span className={cn("block text-sm", on && "font-semibold")}>{s.label}</span>
                  <span className="font-display text-2xl font-semibold tabular-nums">{rows.filter((r) => r.steps.includes(s.key)).length}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div id="tracker-jobs" className="p-5">
        <h3 aria-live="polite" className="text-sm font-semibold">{step ? `${step.title} (${shown.length})` : "Recent application activity"}</h3>
        {shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{step?.empty ?? "Jobs you apply to are tracked here."} {rows.length === 0 && <Link href="/student/jobs" className="font-semibold text-primary hover:underline">Explore jobs</Link>}</p>
        ) : (
          // A step's jobs scroll in about the height of the latest three; the cut-off row shows there is more.
          <ul key={key} className={cn("mt-1 divide-y", step && "max-h-80 overflow-y-auto pr-2 sm:max-h-56")}>{shown.map((r) => <li key={r.id}>{r.row}</li>)}</ul>
        )}
      </div>
    </section>
  );
}
