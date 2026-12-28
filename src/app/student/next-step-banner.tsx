"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export type Step = { icon: React.ReactNode; title: string; note: string; when?: string; href?: string; action: React.ReactNode };

const ARROW = "flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:pointer-events-none disabled:opacity-40";

/**
 * The navy banner on the dashboard. With several interviews on the same day it shows one at a time, with
 * "1 of 2" and arrows to the others; `label` says which day ("interviews today").
 */
export function NextStepBanner({ steps, label }: { steps: Step[]; label?: string }) {
  const [i, setI] = React.useState(0);
  const n = steps.length;
  const s = steps[Math.min(i, n - 1)]!;
  return (
    <section aria-label="Next step" className="relative flex min-w-0 flex-col gap-4 rounded-2xl bg-primary p-5 text-primary-foreground sm:flex-row sm:items-center">
      <span className="relative hidden shrink-0 sm:block">
        {s.icon}
        {/* Like the bell's count: how many there are that day. */}
        {n > 1 && <span aria-hidden="true" className="absolute -right-2.5 -top-2.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-300 px-1 text-xs font-bold tabular-nums text-amber-950">{n}</span>}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold">
          {/* The link covers the whole banner; the buttons stay above it. */}
          {s.href ? <Link href={s.href} className="after:absolute after:inset-0 after:rounded-2xl hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-white">{s.title}</Link> : s.title}
        </h2>
        <p className="text-sm">{s.note}{s.when && <> · <span className="font-semibold text-amber-300 underline underline-offset-4">{s.when}</span></>}</p>
        {n > 1 && (
          <div className="relative z-10 mt-2.5 flex flex-wrap items-center gap-2 text-sm">
            <button type="button" className={ARROW} aria-label="Previous interview" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft className="h-4 w-4" /></button>
            <span aria-live="polite" className="font-semibold tabular-nums">{i + 1} of {n}</span>
            <button type="button" className={ARROW} aria-label="Next interview" disabled={i === n - 1} onClick={() => setI(i + 1)}><ChevronRight className="h-4 w-4" /></button>
            {label && <span className="text-primary-foreground/80">{n} {label}</span>}
          </div>
        )}
      </div>
      <div className="relative z-10 shrink-0">{s.action}</div>
    </section>
  );
}
