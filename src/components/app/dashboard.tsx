import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn, timeAgo } from "@/lib/utils";

/**
 * Label pill + hatched bar + count per row (pipeline by stage, placements by department…), scaled
 * to the largest value. Rows with a link open the records behind them.
 */
export function HatchRows({ rows, tone = "teal", empty = "No data yet." }: { rows: { name: string; value: number; href?: string; tone?: "teal" | "rose" | "navy" }[]; tone?: "teal" | "rose" | "navy"; empty?: string }) {
  if (!rows.length || rows.every((r) => !r.value)) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const color = { teal: "border-brand-teal/50 bg-brand-teal/10 text-brand-teal/45", rose: "border-destructive/40 bg-destructive/[0.06] text-destructive/35", navy: "border-primary/35 bg-primary/[0.06] text-primary/30" };
  return (
    <ul className="space-y-2">
      {rows.map((r) => {
        const body = (
          <>
            <span className="w-28 shrink-0 truncate rounded-full sm:w-36 bg-card px-3 py-1.5 text-xs font-medium shadow-sm ring-1 ring-black/[0.05]">{r.name}</span>
            <span className="h-7 flex-1 rounded-full bg-foreground/[0.04] p-0.5">
              <span className={cn("hatch block h-full rounded-full border transition-[width] duration-700", color[r.tone ?? tone])} style={{ width: `${r.value ? Math.max(6, (r.value / max) * 100) : 0}%` }} />
            </span>
            <span className="w-10 shrink-0 text-right font-display text-sm font-semibold tabular-nums">{r.value}</span>
          </>
        );
        return (
          <li key={r.name}>
            {r.href ? <Link href={r.href} className="flex items-center gap-3 rounded-full p-1 transition-colors hover:bg-muted">{body}</Link> : <div className="flex items-center gap-3 p-1">{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Recent activity as a timeline. */
export function ActivityFeed({ items, empty = "No activity yet." }: { items: { id: string; summary: string; actor?: { name: string } | null; createdAt: Date }[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {items.map((a) => (
        <li key={a.id} className="relative">
          <span aria-hidden="true" className="absolute -left-[1.6rem] top-1.5 h-3 w-3 rounded-full border-2 border-card bg-brand-teal" />
          <div className="text-sm">{a.summary}</div>
          <div className="text-xs text-muted-foreground">{a.actor?.name ?? "System"} · {timeAgo(a.createdAt)}</div>
        </li>
      ))}
    </ol>
  );
}

/** The one figure that matters most on a dashboard: a navy panel with a big number. */
export function Spotlight({ label, value, hint, href, children }: { label: string; value: React.ReactNode; hint?: React.ReactNode; href?: string; children?: React.ReactNode }) {
  return (
    <div className="relative flex h-full flex-col rounded-3xl bg-primary p-6 text-primary-foreground">
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm font-medium text-primary-foreground/75">{label}</div>
        {href && <Link href={href} aria-label={`Open ${label.toLowerCase()}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-teal text-white transition-transform hover:scale-105"><ArrowUpRight className="h-4 w-4" /></Link>}
      </div>
      <div className="mt-3 font-display text-5xl font-medium tracking-tight tabular-nums">{value}</div>
      {hint && <div className="mt-2 text-xs text-primary-foreground/70">{hint}</div>}
      {children && <div className="mt-auto pt-5">{children}</div>}
    </div>
  );
}
