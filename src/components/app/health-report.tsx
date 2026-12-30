"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { HEALTH_BAR, HEALTH_STROKE, HEALTH_TEXT } from "@/lib/health-tone";
import { HEALTH_BANDS, healthBand, healthBasis, indicatorTone, type HealthAdvice, type HealthKey, type HealthPart } from "@/lib/recruitment-health";
import { cn } from "@/lib/utils";

type Props = {
  score: number | null;
  parts: HealthPart[];
  previousParts: HealthPart[] | null;
  /** Advice for the indicators below Good, weakest first. */
  recommendations: HealthAdvice[];
  /** "30 days": the length of the period, for the comparison with the one before. */
  period: string;
};

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** "View full report" on the Recruitment Health card, and the report it opens. */
export function HealthReport({ className, ...report }: Props & { className?: string }) {
  return (
    <Dialog>
      <DialogTrigger className={className}>View full report<ArrowRight aria-hidden="true" className="h-4 w-4" /></DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Recruitment health report</DialogTitle>
          <DialogDescription>Select an indicator to see what is behind it and what to do next.</DialogDescription>
        </DialogHeader>
        <Report {...report} />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted each time the report opens, so it always starts on the indicator that needs attention most. */
function Report({ score, parts, previousParts, recommendations, period }: Props) {
  const [open, setOpen] = React.useState<HealthKey | null>(recommendations[0]?.key ?? null);
  const [hovered, setHovered] = React.useState<HealthKey | null>(null);
  const toggle = (key: HealthKey) => setOpen((now) => (now === key ? null : key));
  const band = score == null ? null : healthBand(score);
  const basis = healthBasis(parts);
  // What the indicators with data weigh together: the score is out of this much.
  const counted = parts.reduce((n, p) => n + (p.percent == null ? 0 : p.weight), 0);
  return (
    <>
      <div className="flex flex-col items-center gap-5 rounded-2xl bg-muted/50 p-5 sm:flex-row sm:gap-6">
        <WeightRing score={score} parts={parts} open={open} hovered={hovered} onHover={setHovered} onSelect={toggle} />
        <div className="text-center sm:text-left">
          <p className={cn("text-lg font-semibold", band && HEALTH_TEXT[band.tone])}>{band ? band.label : "No score yet"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{band ? `${band.meaning}.` : "The score appears once an indicator has data."}</p>
          {basis && <p className="mt-1 text-xs text-muted-foreground">{basis}</p>}
          <p className="mt-2 text-xs text-muted-foreground">Each part of the ring is one indicator, sized by its weight.</p>
        </div>
      </div>
      <ul className="space-y-2">
        {parts.map((p, i) => (
          <Indicator key={p.key} part={p} share={p.weight / (counted || 1)} index={i} before={previousParts?.find((x) => x.key === p.key)} advice={recommendations.find((r) => r.key === p.key)} period={period}
            open={open === p.key} highlighted={hovered === p.key} onToggle={() => toggle(p.key)} onHover={(on) => setHovered(on ? p.key : null)} />
        ))}
      </ul>
      <ScoreGuide parts={parts} score={score} />
      <Button asChild variant="outline"><Link href="/company/analytics/health">Open Recruitment Health</Link></Button>
    </>
  );
}

/**
 * The five indicators around the score; the one pointed at takes the score's place. Pointer only: the list below does the same from the keyboard
 * and for screen readers.
 */
function WeightRing({ score, parts, open, hovered, onHover, onSelect }: { score: number | null; parts: HealthPart[]; open: HealthKey | null; hovered: HealthKey | null; onHover: (key: HealthKey | null) => void; onSelect: (key: HealthKey) => void }) {
  const GAP = 1.5;
  const shown = parts.find((p) => p.key === hovered);
  const value = shown ? shown.percent : score;
  const tone = value == null ? null : indicatorTone(value);
  return (
    <div aria-hidden="true" className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        {parts.map((p, i) => {
          const start = parts.slice(0, i).reduce((sum, x) => sum + x.weight * 100, GAP / 2);
          const length = p.weight * 100 - GAP;
          const arc = (size: number) => ({ cx: 60, cy: 60, r: 51, fill: "none", pathLength: 100, strokeDasharray: `${size} ${100 - size}`, strokeDashoffset: -start });
          const width = (hovered ?? open) === p.key ? 16 : 11;
          return (
            <g key={p.key} className={cn("cursor-pointer transition-opacity", hovered && hovered !== p.key && "opacity-40")} onMouseEnter={() => onHover(p.key)} onMouseLeave={() => onHover(null)} onClick={() => onSelect(p.key)}>
              <circle {...arc(length)} strokeWidth={width} className="stroke-foreground/10 transition-[stroke-width]" />
              {!!p.percent && <circle {...arc((length * p.percent) / 100)} strokeWidth={width} className={cn("transition-[stroke-width]", HEALTH_STROKE[indicatorTone(p.percent)])} />}
            </g>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
        <span className={cn("font-display text-3xl font-semibold leading-none tracking-tight tabular-nums", tone && HEALTH_TEXT[tone])}>{value == null ? "–" : shown ? `${value}%` : value}</span>
        <span className="mt-1 text-[11px] leading-tight text-muted-foreground">{shown ? shown.label : "out of 100"}</span>
      </div>
    </div>
  );
}

function Indicator({ part: p, share, index, before, advice, period, open, highlighted, onToggle, onHover }: {
  part: HealthPart; /** Its weight in this score, 0 to 1, with that of the indicators without data shared out. */ share: number; index: number; before?: HealthPart; advice?: HealthAdvice; period: string; open: boolean; highlighted: boolean; onToggle: () => void; onHover: (on: boolean) => void;
}) {
  const id = React.useId();
  const tone = p.percent == null ? null : indicatorTone(p.percent);
  const change = p.percent == null || before?.percent == null ? null : p.percent - before.percent;
  return (
    <li className={cn("rounded-2xl border transition-colors", open ? "border-primary/30 bg-primary/[0.03]" : highlighted && "bg-muted/60")} onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className={cn("block w-full rounded-2xl px-4 py-3 text-left focus-visible:ring-inset", focusRing)}>
        <span className="mb-2 flex items-center gap-2 text-sm">
          {advice && <TriangleAlert aria-hidden="true" className={cn("h-4 w-4 shrink-0", HEALTH_TEXT[advice.tone])} />}
          <span className="min-w-0 flex-1 font-medium">{p.label}</span>
          {!!change && <span className={cn("text-xs font-medium tabular-nums", change > 0 ? "text-success" : "text-destructive")}>{change > 0 ? "+" : "−"}{Math.abs(change)} {Math.abs(change) === 1 ? "pt" : "pts"}</span>}
          <span className="font-semibold tabular-nums">{p.percent == null ? "No data" : `${p.percent}%`}</span>
          <ChevronDown aria-hidden="true" className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </span>
        <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-foreground/[0.07]">
          {tone && <span className={cn("animate-grow block h-full rounded-full", HEALTH_BAR[tone])} style={{ width: `${p.percent}%`, animationDelay: `${index * 80}ms` }} />}
        </span>
      </button>
      <div id={id} hidden={!open} className="space-y-3 px-4 pb-4 pt-1 text-sm">
        <p className="text-muted-foreground">{p.hint}.</p>
        {p.percent == null ? <p>Nothing came due in this period, so there is nothing to measure yet.</p> : (
          <dl className="grid grid-cols-3 gap-2">
            <Figure label="On time" value={p.met} />
            <Figure label="Late" value={p.total - p.met} />
            <Figure label="Score points" value={`${Math.round(p.percent * share * 10) / 10} of ${Math.round(share * 1000) / 10}`} />
          </dl>
        )}
        {before?.percent != null && <p className="text-xs text-muted-foreground">Previous {period}: {before.percent}%</p>}
        {advice && (
          <div className="space-y-2">
            <p>{advice.recommendation}</p>
            <Button asChild size="sm"><Link href={advice.href}>{advice.action}<ArrowRight aria-hidden="true" /></Link></Button>
          </div>
        )}
      </div>
    </li>
  );
}

const Figure = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex flex-col-reverse rounded-xl bg-card px-3 py-2 ring-1 ring-black/5"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>
);

/** How the score is worked out and what it means, closed until asked for. */
function ScoreGuide({ parts, score }: { parts: HealthPart[]; score: number | null }) {
  const band = score == null ? null : healthBand(score);
  return (
    <details className="group rounded-2xl border">
      <summary className={cn("flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden", focusRing)}>
        How the score is worked out<ChevronDown aria-hidden="true" className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-4 pb-4 text-xs">
        <p className="text-muted-foreground">Each indicator&apos;s percentage counts by its weight: {parts.map((p) => `${p.label} ${Math.round(p.weight * 100)}%`).join(", ")}. The weight of an indicator without data is shared among the others.</p>
        <ul className="space-y-1">
          {HEALTH_BANDS.map((b) => (
            <li key={b.label} className={cn("flex gap-3 rounded-lg px-2 py-1.5", b === band && "bg-muted")}>
              <span className={cn("w-36 shrink-0 font-semibold", HEALTH_TEXT[b.tone])}>{b.min}–{b.max} · {b.label}</span>
              <span className="text-muted-foreground">{b.meaning}</span>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
