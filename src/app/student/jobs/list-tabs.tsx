import { Fragment } from "react";
import Link from "next/link";
import { Briefcase, CircleCheck, CircleX, Star, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The tabs: value, label, icon and the icon's colour while the tab isn't picked (white when it is). Eligible jobs
 * has no tab: the dashboard and job preferences still link to it (?view=eligible), with no tab picked.
 */
const VIEWS = [
  ["recommended", "Recommended for you", Star, "fill-current text-primary"],
  ["all", "Open jobs", Briefcase, "text-brand-teal"],
  ["applied", "Applied jobs", CircleCheck, "text-blue-500"],
  ["withdrawn", "Withdrawn jobs", Undo2, "text-muted-foreground"],
  ["rejected", "Not selected", CircleX, "text-destructive"],
] as const;
export type ListView = (typeof VIEWS)[number][0];
/** The Internships page's labels, kept short enough to fit beside its title. */
const INTERNSHIP_LABELS: Partial<Record<ListView, string>> = { all: "Open internships", applied: "Applied", withdrawn: "Withdrawn" };
/** Tab labels where the full ones don't fit beside the title. */
const SHORT = { recommended: "For you", all: "Open", applied: "Applied", withdrawn: "Withdrawn", rejected: "Not selected" } as const;

/**
 * The Explore jobs and Internships tabs, in one straight row from sm up: full labels where they fit beside the
 * title, short ones below that. Phones show them as separate pills on two rows, so every tab is in view without
 * scrolling sideways. Each tab shows how many it lists with the current search and filters; tablets and phones
 * drop the icons. A tab keeps the search and filters.
 */
export function ListTabs({ basePath, current, picked, counts, internships, matching = true }: {
  basePath: string; current: Record<string, string>; picked: string; counts: Record<ListView, number>; internships?: boolean;
  /** Student–Job Matching is on (AI Control Center). Off: no Recommended for you tab. */
  matching?: boolean;
}) {
  const views = VIEWS.filter(([view]) => matching || view !== "recommended");
  return (
    <nav aria-label={internships ? "Internship lists" : "Job lists"} className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-1 sm:overflow-x-auto sm:rounded-full sm:bg-card/50 sm:p-1 sm:ring-2 sm:ring-primary sm:scrollbar-none">
      {views.map(([view, jobLabel, Icon, tone], i) => {
        const label = (internships && INTERNSHIP_LABELS[view]) || jobLabel;
        const params = new URLSearchParams(Object.entries({ ...current, view }));
        const on = picked === view;
        const count = counts[view];
        const noun = internships ? "internship" : "job";
        return (
          <Fragment key={view}>
            {i > 0 && <span aria-hidden="true" className="h-4 w-px shrink-0 bg-primary/40 max-sm:hidden" />}
            <Link
              href={`${basePath}?${params.toString()}`}
              aria-label={`${label}, ${count} ${noun}${count === 1 ? "" : "s"}`}
              aria-current={on ? "page" : undefined}
              scroll={false}
              className={cn(
                "flex h-11 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[13px] font-medium shadow-sm transition-colors sm:h-10 sm:flex-none sm:gap-1 xl:gap-1.5 xl:px-3 xl:text-sm",
                // Phones: five tabs as three and two, four as two and two.
                views.length > 4 ? "basis-[30%]" : "basis-[40%]",
                on ? "bg-primary text-primary-foreground" : "bg-card text-primary hover:bg-muted",
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0 max-xl:hidden", tone, on && "text-primary-foreground")} />
              <span className="min-[1470px]:hidden">{SHORT[view]}</span><span className="hidden min-[1470px]:inline">{label}</span>
              <span className={cn("min-w-5 shrink-0 rounded-full px-1.5 text-center text-xs font-semibold leading-5 tabular-nums", on ? "bg-primary-foreground/20" : "bg-primary/10")}>{count}</span>
            </Link>
          </Fragment>
        );
      })}
    </nav>
  );
}
