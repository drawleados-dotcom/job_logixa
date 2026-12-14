import * as React from "react";
import { cn, initials } from "@/lib/utils";

export const Skeleton = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={cn("animate-pulse rounded-xl bg-foreground/[0.06]", className)} {...p} />;

export function Progress({ value, className, tone = "primary" }: { value: number; className?: string; tone?: "primary" | "teal" }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-foreground/[0.07]", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-[width] duration-700", tone === "teal" ? "bg-brand-teal" : "bg-primary")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/**
 * A pill-shaped bar with diagonal hatching, filled to `value` % (match rates, profile strength).
 * `tone`: teal for good, rose for a gap, navy for neutral.
 */
export function HatchBar({ value, tone = "teal", className, label }: { value: number; tone?: "teal" | "rose" | "navy" | "grey"; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const color = { teal: "border-brand-teal/50 bg-brand-teal/[0.08] text-brand-teal/45", rose: "border-destructive/40 bg-destructive/[0.06] text-destructive/35", navy: "border-primary/40 bg-primary/[0.06] text-primary/35", grey: "border-foreground/15 bg-foreground/[0.03] text-foreground/20" }[tone];
  return (
    <div className={cn("h-7 w-full rounded-full bg-foreground/[0.04] p-0.5", className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn("hatch h-full rounded-full border transition-[width] duration-700", color)} style={{ width: `${Math.max(v, 8)}%` }} />
    </div>
  );
}

export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  return (
    <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/[0.08] text-xs font-semibold text-primary", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={name} className="h-full w-full object-cover" /> : initials(name)}
    </span>
  );
}

export const Separator = ({ className }: { className?: string }) => <div className={cn("h-px w-full bg-border", className)} />;

export function Table({ className, ...p }: React.TableHTMLAttributes<HTMLTableElement>) {
  return <div className="relative w-full overflow-x-auto scrollbar-thin"><table className={cn("w-full caption-bottom text-sm", className)} {...p} /></div>;
}
export const THead = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <thead className="[&_tr]:border-b [&_tr]:hover:bg-transparent" {...p} />;
export const TBody = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <tbody className="[&_tr:last-child]:border-0" {...p} />;
export const TR = ({ className, ...p }: React.HTMLAttributes<HTMLTableRowElement>) => <tr className={cn("border-b border-border/70 transition-colors hover:bg-muted/60", className)} {...p} />;
export const TH = ({ className, ...p }: React.ThHTMLAttributes<HTMLTableCellElement>) => <th className={cn("h-12 whitespace-nowrap px-4 text-left align-middle text-[11px] font-semibold uppercase tracking-wider text-muted-foreground first:pl-6 last:pr-6", className)} {...p} />;
export const TD = ({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => <td className={cn("px-4 py-3.5 align-middle first:pl-6 last:pr-6", className)} {...p} />;
