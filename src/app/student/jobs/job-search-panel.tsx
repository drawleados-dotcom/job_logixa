"use client";
import * as React from "react";
import Link from "next/link";
import { useOpenInPage } from "@/components/app/in-page";
import { Suggest } from "@/components/app/job-search";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";

const MODES = [["ONSITE", "In office"], ["HYBRID", "Hybrid"], ["REMOTE", "Remote"]] as const;
const FIELD = "h-11 w-full rounded-xl border-0 bg-muted text-sm";

function toQuery(current: Record<string, string>, changes: Record<string, string>) {
  const q = new URLSearchParams(current);
  for (const [k, v] of Object.entries(changes)) {
    if (v.trim()) q.set(k, v.trim());
    else q.delete(k);
  }
  return q;
}

/**
 * The Jobs page's search: a keyword, a location and a work mode, applied together with Apply Filters (or Enter).
 * A keyword or location searches every open job; a work mode alone narrows the list the student is on, as
 * everything does on their own applications. `clearHref`: shown as Clear filters when the list is narrowed.
 */
export function JobSearchPanel({ current, view, locations, clearHref }: { current: Record<string, string>; view: string; locations: string[]; clearHref?: string }) {
  const open = useOpenInPage();
  const keyword = current.q ?? "", location = current.location ?? "", mode = current.mode ?? "";
  // A saved search or a link may name a place no open job is in.
  const places = location && !locations.some((l) => l.toLowerCase() === location.toLowerCase()) ? [location, ...locations] : locations;
  const picked = places.find((l) => l.toLowerCase() === location.toLowerCase()) ?? "";

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (k: string) => String(data.get(k) ?? "").trim();
    const q = toQuery(current, { q: value("q"), location: value("location"), mode: value("mode") });
    const mine = ["applied", "rejected", "withdrawn"].includes(view);
    q.set("view", !mine && (value("q") || value("location")) ? "all" : view);
    open(`/student/jobs?${q.toString()}`);
  }

  return (
    <section aria-labelledby="search-jobs" className="panel mb-6 p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="search-jobs" className="text-lg font-semibold">Search jobs</h2>
        {clearHref && <Link href={clearHref} className="text-sm font-medium text-primary hover:underline">Clear filters</Link>}
      </div>
      {/* Remounts when the search changes, so the fields always show what's in the URL. */}
      <form key={`${keyword}|${location}|${mode}`} role="search" aria-label="Search jobs" onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12rem_11rem_auto]">
        <Suggest field="keyword" name="q" defaultValue={keyword} aria-label="Search title, company or skills" placeholder="Search title, company or skills..."
          inputClassName={`${FIELD} px-4 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring`} className="min-w-0 sm:max-lg:col-span-2" listClassName="top-[calc(100%+0.5rem)]" />
        <NativeSelect name="location" defaultValue={picked} aria-label="Location" className={FIELD}>
          <option value="">Location: All</option>
          {places.map((l) => <option key={l} value={l}>{l}</option>)}
        </NativeSelect>
        <NativeSelect name="mode" defaultValue={mode} aria-label="Work mode" className={FIELD}>
          <option value="">Mode: All</option>
          {MODES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </NativeSelect>
        <Button type="submit" className="h-11 rounded-xl px-6 sm:max-lg:col-span-2">Apply Filters</Button>
      </form>
    </section>
  );
}

type Option = { value: string; label: string };

/** Which list is shown and its order, beside the list's heading. Each applies at once and keeps the search. */
export function ListControls({ current, view, views, sort, sorts }: { current: Record<string, string>; view: string; views: Option[]; sort: string; sorts: Option[] }) {
  const open = useOpenInPage();
  const go = (changes: Record<string, string>) => open(`/student/jobs?${toQuery(current, changes).toString()}`);
  const select = "h-10 w-auto max-w-full rounded-xl border-0 bg-card text-sm shadow-sm ring-1 ring-black/[0.04]";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <NativeSelect value={view} onChange={(e) => go({ view: e.target.value })} aria-label="Show" className={select}>
        {views.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </NativeSelect>
      {sorts.length > 0 && (
        <NativeSelect value={sort} onChange={(e) => go({ view, sort: e.target.value })} aria-label="Sort" className={select}>
          {sorts.map((o) => <option key={o.value} value={o.value}>Sort: {o.label}</option>)}
        </NativeSelect>
      )}
    </div>
  );
}
