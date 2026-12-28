import * as React from "react";
import { PageHeader } from "@/components/app/page";
import { Progress } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

/** The header of a page under Resume & Portfolio, with the way back to the main page. */
export function ResumePageHeader(props: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return <PageHeader compact back={{ href: "/student/resumes", label: "Resume & Portfolio" }} {...props} />;
}

/** A white card with a title, and actions beside it. */
export function Box({ title, actions, className, children }: { title: string; actions?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className={cn("panel min-w-0 p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold leading-tight tracking-tight">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** A name, a bar and its figure out of 100. */
export function ScoreBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(4rem,7.5rem)_1.75rem] items-center gap-3 text-sm">
      <span>{label}</span>
      <Progress value={score} tone="teal" />
      <span className="text-right font-medium tabular-nums">{score}<span className="sr-only"> out of 100</span></span>
    </div>
  );
}

/** A link or a small text button inside a card. */
export const textLink = "rounded font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
