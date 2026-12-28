import Link from "next/link";
import { cn } from "@/lib/utils";

/** Links between the pages that share one sidebar item, e.g. Interviews and Events. */
export function PageTabs({ label, tabs, current }: { label: string; tabs: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label={label} className="mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-card p-1 shadow-sm ring-1 ring-black/[0.04]">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.href === current ? "page" : undefined}
          className={cn("whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors", t.href === current ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export const CALENDAR_TABS = { label: "Calendar & interviews", tabs: [{ href: "/student/interviews", label: "Interviews" }, { href: "/student/events", label: "Events" }] };
export const RESUME_TABS = { label: "Resume & portfolio", tabs: [{ href: "/student/resumes", label: "Resume" }, { href: "/student/portfolio", label: "Portfolio" }] };
