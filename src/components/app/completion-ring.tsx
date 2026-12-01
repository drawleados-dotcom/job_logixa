import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * A photo (children) inside a ring that fills up with the profile completion percentage, with the
 * percentage on a label at the bottom. `labelClassName` sets the label's background to match the
 * surface it sits on.
 */
export function CompletionRing({ percent, size = 72, stroke = 4, labelClassName, children }: {
  percent: number; size?: number; stroke?: number; labelClassName?: string; children: React.ReactNode;
}) {
  const r = (size - stroke) / 2, circumference = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  const gap = stroke + 3;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {/* Inline size: menu items shrink every svg inside them to icon size. */}
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width: size, height: size }} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-border" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className="stroke-success"
          strokeDasharray={circumference} strokeDashoffset={circumference * (1 - p / 100)} />
      </svg>
      <div className="absolute" style={{ inset: gap }}>{children}</div>
      <span className={cn("absolute left-1/2 -translate-x-1/2 rounded-full bg-popover px-1.5 font-semibold text-success", size > 100 ? "-bottom-2.5 text-sm leading-5" : "-bottom-1.5 text-[11px] leading-4", labelClassName)}>{p}%</span>
    </div>
  );
}
