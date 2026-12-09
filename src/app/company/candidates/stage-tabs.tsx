"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type StageTab = { id: string; label: string; count: number; href: string };

/** The stage tabs above the candidates list. They scroll sideways when there are more than fit, with arrows to page through them. */
export function StageTabs({ tabs, current }: { tabs: StageTab[]; current: string }) {
  const ref = React.useRef<HTMLElement>(null);
  const [edges, setEdges] = React.useState({ start: false, end: false });
  const update = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft > 4, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  React.useEffect(() => {
    const el = ref.current;
    el?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [current, update]);
  const page = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.7, behavior: "smooth" });
  const arrow = "absolute top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-card text-foreground shadow-md ring-1 ring-black/5 hover:bg-muted";
  return (
    <div className="relative mb-5 max-w-full sm:w-fit">
      <nav ref={ref} aria-label="Stages" onScroll={update} className="flex gap-1 overflow-x-auto rounded-full bg-primary p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => {
          const active = t.id === current;
          return (
            <Link key={t.id || "all"} href={t.href} aria-current={active ? "page" : undefined} scroll={false}
              className={cn("flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
                active ? "bg-card text-foreground shadow-sm" : "text-primary-foreground/75 hover:text-primary-foreground")}>
              {t.label}
              <span className={cn("min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold tabular-nums", active ? "bg-primary text-primary-foreground" : "bg-primary-foreground/15 text-primary-foreground")}>{t.count}</span>
            </Link>
          );
        })}
      </nav>
      {edges.start && <button type="button" onClick={() => page(-1)} aria-label="Earlier stages" className={cn(arrow, "left-0 sm:-left-3")}><ChevronLeft className="h-4 w-4" /></button>}
      {edges.end && <button type="button" onClick={() => page(1)} aria-label="More stages" className={cn(arrow, "right-0 sm:-right-3")}><ChevronRight className="h-4 w-4" /></button>}
    </div>
  );
}
