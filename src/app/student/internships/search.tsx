"use client";
import * as React from "react";
import { X } from "lucide-react";
import { useOpenInPage } from "@/components/app/in-page";
import { Suggest } from "@/components/app/job-search";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";

const MODES = [["ONSITE", "On-site"], ["HYBRID", "Hybrid"], ["REMOTE", "Remote"]] as const;
const FIELD = "h-11 w-full min-w-0 rounded-xl border-0 bg-muted text-sm";
const MINE = ["applied", "rejected", "withdrawn"];

function useOpenList(current: Record<string, string>) {
  const open = useOpenInPage();
  return (changes: Record<string, string>) => {
    const q = new URLSearchParams(current);
    for (const [k, v] of Object.entries(changes)) if (v.trim()) q.set(k, v.trim()); else q.delete(k);
    open(`/student/internships?${q.toString()}`);
  };
}

/**
 * Search by keyword, city and work mode, applied together with the button. A new keyword or city searches every
 * open internship; on the student's own applications it searches those.
 */
export function InternshipSearch({ current }: { current: Record<string, string> }) {
  const go = useOpenList(current);
  const form = React.useRef<HTMLFormElement>(null);
  const [resets, setResets] = React.useState(0);
  const { q = "", location = "", mode = "" } = current;
  const filtered = !!(q || location || mode || current.stipendMin || current.experience);
  function apply(picked: Record<string, string> = {}) {
    const data = new FormData(form.current!);
    const next = { q: String(data.get("q") ?? ""), location: String(data.get("location") ?? ""), mode: String(data.get("mode") ?? ""), ...picked };
    const words = next.q.trim() !== q || next.location.trim() !== location;
    // Without a list picked, a search opens Open internships and an empty one Recommended for you.
    go({ ...next, ...(words && !MINE.includes(current.view ?? "") && { view: "" }) });
  }
  return (
    <section className="panel mb-5 p-5 sm:p-6">
      <h2 className="mb-3 text-lg font-semibold">Search internships</h2>
      {/* The fields remount when the search changes, so they always show what's in the URL. */}
      <form key={`${q}|${location}|${mode}|${resets}`} ref={form} role="search" aria-label="Search internships" onSubmit={(e) => { e.preventDefault(); apply(); }}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_11rem_11rem_auto]">
        <Suggest field="keyword" name="q" defaultValue={q} aria-label="Title, company or skill" placeholder="Search title, company or skills..."
          inputClassName={`${FIELD} px-4 outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/40`} className="min-w-0 sm:col-span-2 lg:col-span-1" listClassName="left-0 top-[calc(100%+0.5rem)]" onPick={(v) => apply({ q: v })} />
        <Suggest field="location" name="location" defaultValue={location} aria-label="Location" placeholder="Location: All"
          inputClassName={`${FIELD} px-4 outline-none placeholder:text-foreground focus:ring-2 focus:ring-ring/40`} className="min-w-0" listClassName="left-0 top-[calc(100%+0.5rem)]" onPick={(v) => apply({ location: v })} />
        <NativeSelect name="mode" defaultValue={mode} aria-label="Work mode" className={`${FIELD} pl-4`}>
          <option value="">Mode: All</option>
          {MODES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </NativeSelect>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <Button type="submit" className="h-11 flex-1 rounded-xl px-5">Apply filters</Button>
          {filtered && <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 rounded-xl" aria-label="Clear filters" title="Clear filters"
            onClick={() => { setResets((n) => n + 1); go({ q: "", location: "", mode: "", stipendMin: "", experience: "", view: MINE.includes(current.view ?? "") ? current.view! : "" }); }}><X /></Button>}
        </div>
      </form>
    </section>
  );
}

export function SortInternships({ current, view, best }: { current: Record<string, string>; view: string; best: boolean }) {
  const go = useOpenList(current);
  const options = [...(best ? [["match", "Best match"]] : []), ["recent", "Newest"], ["deadline", "Closing soon"]] as [string, string][];
  const sort = options.some(([v]) => v === current.sort) ? current.sort : options[0]![0];
  return (
    <NativeSelect value={sort} onChange={(e) => go({ sort: e.target.value, view })} aria-label="Sort internships" className="h-9 w-auto border-0 bg-transparent text-sm text-muted-foreground">
      {options.map(([v, label]) => <option key={v} value={v}>Sort: {label}</option>)}
    </NativeSelect>
  );
}
