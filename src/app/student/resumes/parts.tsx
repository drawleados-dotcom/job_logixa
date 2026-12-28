import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** The title of a Resume & Portfolio page: navy, with the way back to the main page under it. */
export function ResumePageHeader({ title, here, description, actions }: { title: string; here?: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words font-display text-3xl font-bold tracking-tight text-primary md:text-4xl">{title}</h1>
        {here && (
          <nav aria-label="Breadcrumb" className="mt-1.5 text-sm text-muted-foreground">
            <Link href="/student/resumes" className="rounded hover:text-primary hover:underline">Resume &amp; Portfolio</Link> <span aria-hidden="true">/</span> <span aria-current="page">{here}</span>
          </nav>
        )}
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A white panel with a navy title. */
export function Box({ title, actions, className, children }: { title: string; actions?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className={cn("panel min-w-0 p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold tracking-tight text-primary">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** A name, a teal bar and its figure out of 100. */
export function ScoreBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(4rem,7.5rem)_1.75rem] items-center gap-3 text-sm">
      <span>{label}</span>
      <span aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-foreground/[0.07]"><span className="animate-grow block h-full rounded-full bg-brand-teal" style={{ width: `${score}%` }} /></span>
      <b className="text-right font-semibold tabular-nums text-primary">{score}<span className="sr-only"> out of 100</span></b>
    </div>
  );
}

export const tealLink = "rounded font-semibold text-brand-teal hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
