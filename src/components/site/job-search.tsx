import Link from "next/link";
import { Briefcase, MapPin, Search } from "lucide-react";
import { Suggest } from "@/components/app/job-search";
import { cn } from "@/lib/utils";

/** Keyword and location with suggestions, and the search button. Goes inside a GET form. */
export function JobSearchFields({ q = "", location = "" }: { q?: string; location?: string }) {
  const input = "h-12 w-full min-w-0 bg-transparent px-3 text-[15px] outline-none placeholder:text-muted-foreground";
  const field = "flex min-w-0 flex-1 items-center pl-4";
  return (
    <div className="flex flex-col rounded-2xl border border-input bg-card p-1.5 shadow-sm focus-within:border-primary/50 sm:flex-row sm:items-center">
      <div className={field}>
        <Briefcase aria-hidden="true" className="h-5 w-5 shrink-0 text-muted-foreground" />
        <Suggest field="keyword" name="q" defaultValue={q} aria-label="Job title, skill or company" placeholder="Job title, skill or company" inputClassName={input} className="min-w-0 flex-1" listClassName="-left-9" />
      </div>
      <span aria-hidden="true" className="mx-4 h-px bg-border sm:mx-0 sm:h-7 sm:w-px" />
      <div className={field}>
        <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-muted-foreground" />
        <Suggest field="location" name="location" defaultValue={location} aria-label="Location" placeholder="City or Remote" inputClassName={input} className="min-w-0 flex-1" listClassName="-left-9" />
      </div>
      <button type="submit" className="mt-1 flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-7 text-[15px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:mt-0">
        <Search aria-hidden="true" className="h-4 w-4" /> Search jobs
      </button>
    </div>
  );
}

/** The search and quick filters of the Jobs section, kept in the address of the landing page. */
export const JOB_FILTERS = ["q", "location", "type", "mode", "experience", "closingWithin", "sector"] as const;
export type JobFilters = Partial<Record<(typeof JOB_FILTERS)[number], string>>;

const QUICK: { label: string; key: (typeof JOB_FILTERS)[number]; value: string }[] = [
  { label: "Internships", key: "type", value: "INTERNSHIP" },
  { label: "Freshers welcome", key: "experience", value: "0" },
  { label: "Remote", key: "mode", value: "REMOTE" },
  { label: "Hybrid", key: "mode", value: "HYBRID" },
  { label: "Full Time", key: "type", value: "FULL_TIME" },
  { label: "Part Time", key: "type", value: "PART_TIME" },
  { label: "Closing in a week", key: "closingWithin", value: "7" },
];

export function filterHref(filters: JobFilters) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  return `/${query ? `?${query}` : ""}#jobs`;
}

/** One-tap filters that switch on and off and keep the rest of the search. The page stays where it is. */
export function QuickFilters({ filters, className }: { filters: JobFilters; className?: string }) {
  const chip = "inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors";
  return (
    <div className={cn("-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0", className)}>
      {QUICK.map((c) => {
        const on = filters[c.key] === c.value;
        return (
          <Link key={c.label} scroll={false} href={filterHref({ ...filters, [c.key]: on ? undefined : c.value })} aria-current={on || undefined}
            className={cn(chip, on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-primary hover:text-primary")}>{c.label}</Link>
        );
      })}
      {Object.values(filters).some(Boolean) && <Link scroll={false} href={filterHref({})} className={cn(chip, "border-transparent text-primary hover:underline")}>Clear filters</Link>}
    </div>
  );
}
