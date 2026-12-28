"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilterInput, FilterSelect } from "@/components/app/page";
import { humanize } from "@/lib/utils";

const PATH = "/student/saved-jobs";
const TYPING_MS = 300;

/** The search bar above the saved jobs: it filters as you type, and keeps the search in the address bar. */
export function SavedFilters({ current, locations, types, total }: { current: Record<string, string>; locations: string[]; types: string[]; total: number }) {
  const router = useRouter();
  const [q, setQ] = React.useState(current.q ?? "");
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const apply = (change: Record<string, string>) => {
    clearTimeout(timer.current);
    const params = new URLSearchParams(Object.entries({ ...current, q, ...change }).filter(([, v]) => v.trim()));
    router.replace(params.size ? `${PATH}?${params}` : PATH, { scroll: false });
  };
  return (
    <div className="panel mb-6 p-4">
      <div role="search" aria-label="Search and filter saved jobs" className="grid grid-cols-2 items-end gap-3 lg:flex">
        <FilterInput label="Search" type="search" placeholder="Search role or company" value={q} className="lg:flex-[2]"
          onChange={(e) => { const value = e.target.value; setQ(value); clearTimeout(timer.current); timer.current = setTimeout(() => apply({ q: value }), TYPING_MS); }}
          onKeyDown={(e) => { if (e.key === "Enter") apply({ q }); }} />
        <FilterSelect label="Location" allLabel="All locations" options={locations.map((l) => ({ value: l, label: l }))} value={current.location ?? ""} onChange={(e) => apply({ location: e.target.value })} className="lg:flex-1" />
        <FilterSelect label="Job type" allLabel="All job types" options={types.map((t) => ({ value: t, label: humanize(t).replace(" Time", "-time") }))} value={current.type ?? ""} onChange={(e) => apply({ type: e.target.value })} className="lg:flex-1" />
      </div>
      {Object.keys(current).length > 0 && (
        <p className="mt-3 pl-1 text-sm text-muted-foreground" aria-live="polite">Showing {total} · <Link href={PATH} scroll={false} onClick={() => { clearTimeout(timer.current); setQ(""); }} className="font-medium text-primary hover:underline">Show all</Link></p>
      )}
    </div>
  );
}
