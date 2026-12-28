"use client";
import * as React from "react";
import { Briefcase, MapPin, Search, X } from "lucide-react";
import { useOpenInPage } from "@/components/app/in-page";
import { Suggest } from "@/components/app/job-search";
import { NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const STIPENDS = [5_000, 10_000, 15_000, 25_000, 40_000].map((n) => ({ value: String(n), label: `${inr(n)} / month & above` }));

const MODES = [["ONSITE", "Onsite"], ["HYBRID", "Hybrid"], ["REMOTE", "Remote"]] as const;
/** Jobs that ask for at most this many years: what a student with that much experience can apply to. */
const EXPERIENCE = [[0, "Fresher"], [1, "1 year"], [2, "2 years"], [3, "3 years"], [5, "5 years"], [7, "7 years"], [10, "10+ years"]] as const;

const pill = "rounded-full bg-card shadow-sm ring-1 ring-black/[0.04]";
const select = (on: boolean) => cn(pill, "h-11 w-full min-w-0 border-0 pl-4 sm:w-auto sm:flex-[1_1_20%]", on && "font-medium text-brand-teal ring-brand-teal/40");

/**
 * The Internships page's search and filters: keyword, city, stipend, work mode and years of experience. They
 * keep the rest of the search and apply at once: a picked option or suggestion, or Enter. A keyword or city
 * searches all open internships; clearing both stays there. The dropdowns narrow the list the student is on,
 * as everything does on Applied, Rejected and Withdrawn.
 */
export function JobFilters({ current, view }: { current: Record<string, string>; view: string }) {
  const open = useOpenInPage();
  const form = React.useRef<HTMLFormElement>(null);
  const pay = current.stipendMin ?? "";
  const location = current.location ?? "";
  const keyword = current.q ?? "";
  // A saved search or a link may hold an amount that isn't in the list.
  const payOptions = pay && !STIPENDS.some((o) => o.value === pay) && Number(pay) > 0
    ? [...STIPENDS, { value: pay, label: `${inr(Number(pay))} / month & above` }].sort((a, b) => Number(a.value) - Number(b.value))
    : STIPENDS;
  const filtered = !!(keyword || location || current.stipendMin || current.mode || current.experience);

  function apply(changes: Record<string, string>) {
    const q = new URLSearchParams(current);
    for (const [k, v] of Object.entries(changes)) {
      if (v.trim()) q.set(k, v.trim());
      else q.delete(k);
    }
    const mine = ["applied", "rejected", "withdrawn"].includes(view);
    if (!mine && (q.get("q") || q.get("location"))) q.delete("view");
    else q.set("view", !mine && view !== "all" && ("q" in changes || "location" in changes) ? "recommended" : view);
    open(`/student/internships?${q.toString()}`);
  }
  /** Both bars at once, so a keyword typed before picking a city isn't lost. */
  function search(picked: { q?: string; location?: string } = {}) {
    const data = new FormData(form.current!);
    apply({ q: String(data.get("q") ?? ""), location: String(data.get("location") ?? ""), ...picked });
  }
  const input = "h-11 w-full min-w-0 bg-transparent px-2 text-sm outline-none text-ellipsis placeholder:text-muted-foreground";
  const clear = "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground";
  const go = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90";

  // One row as soon as everything fits: the searches keep room to type and the dropdowns give way. Before
  // that: the searches on one row, the dropdowns on the next.
  // Either search button submits both bars, so the city one makes way where its text needs the room.
  const row = { bar: "xl:flex-nowrap", keyword: "xl:flex-[4_0_13.5rem]", city: "xl:flex-[2_0_12.5rem]", cityGo: location && "xl:hidden", select: "xl:flex-[1_1_auto]", clear: "xl:w-11 xl:px-0", clearText: "xl:sr-only" };
  const searchBar = "col-span-2 flex h-11 w-full items-center gap-1 pl-4 pr-1 sm:w-auto sm:min-w-0 sm:flex-[1_1_40%]";

  return (
    <div className={cn("mb-5 grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap", row.bar)}>
      <form ref={form} role="search" aria-label="Search internships" onSubmit={(e) => { e.preventDefault(); search(); }}
        className="contents">
        {/* The inputs remount when the search changes, so they always show what's in the URL. */}
        <div className={cn(pill, searchBar, row.keyword, keyword && "ring-brand-teal/40")}>
          <Briefcase aria-hidden="true" className={cn("h-4 w-4 shrink-0", keyword ? "text-brand-teal" : "text-muted-foreground")} />
          <Suggest key={`q:${keyword}`} field="keyword" name="q" defaultValue={keyword} aria-label="Job title, skill or company" placeholder="Job title, skill or company"
            inputClassName={input} className="min-w-0 flex-1" listClassName="-left-9 top-[calc(100%+0.5rem)] lg:w-80" onPick={(v) => search({ q: v })} />
          {keyword && <button type="button" aria-label="Clear keyword" onClick={() => apply({ q: "" })} className={clear}><X className="h-4 w-4" /></button>}
          <button type="submit" aria-label="Search" className={go}><Search className="h-4 w-4" /></button>
        </div>
        <div className={cn(pill, searchBar, row.city, location && "ring-brand-teal/40")}>
          <MapPin aria-hidden="true" className={cn("h-4 w-4 shrink-0", location ? "text-brand-teal" : "text-muted-foreground")} />
          <Suggest key={`l:${location}`} field="location" name="location" defaultValue={location} aria-label="Location" placeholder="City, or Remote"
            inputClassName={input} className="min-w-0 flex-1" listClassName="-left-9 top-[calc(100%+0.5rem)] lg:w-80" onPick={(v) => search({ location: v })} />
          {location && <button type="button" aria-label="Clear location" onClick={() => apply({ location: "" })} className={clear}><X className="h-4 w-4" /></button>}
          <button type="submit" aria-label="Search this location" className={cn(go, row.cityGo)}><Search className="h-4 w-4" /></button>
        </div>
      </form>

      <NativeSelect
        value={pay}
        onChange={(e) => apply({ stipendMin: e.target.value })}
        aria-label="Minimum stipend"
        className={cn(select(!!pay), row.select)}
      >
        <option value="">Any stipend</option>
        {payOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </NativeSelect>

      <NativeSelect value={current.mode ?? ""} onChange={(e) => apply({ mode: e.target.value })} aria-label="Work mode" className={cn(select(!!current.mode), row.select)}>
        <option value="">Any work mode</option>
        {MODES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </NativeSelect>

      <NativeSelect value={current.experience ?? ""} onChange={(e) => apply({ experience: e.target.value })} aria-label="Years of experience" className={cn(select(!!current.experience), row.select)}>
        <option value="">Any experience</option>
        {EXPERIENCE.map(([v, label]) => <option key={v} value={String(v)}>{label}</option>)}
        {current.experience && !EXPERIENCE.some(([v]) => String(v) === current.experience) && <option value={current.experience}>{current.experience} years</option>}
      </NativeSelect>

      {filtered && (
        <button type="button" onClick={() => apply({ q: "", location: "", stipendMin: "", mode: "", experience: "" })} title="Clear filters" className={cn("col-span-2 inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground", row.clear)}>
          <X className="h-4 w-4" /> <span className={row.clearText}>Clear filters</span>
        </button>
      )}
    </div>
  );
}
