"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Shows the first `rows` entries of the list inside and scrolls to the rest. The height is measured,
 * so it is still that many entries when long ones wrap onto a second line; `initial` is the height
 * in pixels until then.
 */
export function ScrollAfter({ rows, initial, label, className, children }: { rows: number; initial: number; label: string; className?: string; children: React.ReactNode }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [height, setHeight] = React.useState(initial);
  React.useEffect(() => {
    const list = box.current?.firstElementChild;
    if (!list) return;
    const measure = () => {
      const last = list.children[Math.min(rows, list.children.length) - 1];
      if (last) setHeight(Math.ceil(last.getBoundingClientRect().bottom - list.getBoundingClientRect().top));
    };
    const observer = new ResizeObserver(measure); // reports once straight away, then on every change of width
    observer.observe(list);
    return () => observer.disconnect();
  }, [rows]);
  return (
    // The left padding keeps the timeline's dots, which stick out of the list, from being cut off.
    <div ref={box} role="region" aria-label={label} tabIndex={0} style={{ maxHeight: height }}
      className={cn("-ml-2 overflow-y-auto overscroll-contain rounded-md pl-2 pr-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-foreground/20 [&::-webkit-scrollbar]:w-1.5", className)}>
      {children}
    </div>
  );
}
