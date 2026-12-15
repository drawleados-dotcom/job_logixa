"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Briefcase, MapPin, Search, X } from "lucide-react";
import { Suggest } from "@/components/app/job-search";
import { NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const LAKH = 100_000;
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
/** Yearly salary (salaryMin); internships are filtered on their monthly stipend (stipendMin) instead. */
const SALARIES = [2, 3, 5, 8, 12, 20].map((l) => ({ value: String(l * LAKH), label: `₹${l} LPA & above` }));
const STIPENDS = [5_000, 10_000, 15_000, 25_000, 40_000].map((n) => ({ value: String(n), label: `${inr(n)} / month & above` }));

const MODES = [["ONSITE", "Onsite"], ["HYBRID", "Hybrid"], ["REMOTE", "Remote"]] as const;
const TYPES = [["FULL_TIME", "Full-time"], ["INTERNSHIP", "Internship"], ["PART_TIME", "Part-time"], ["CONTRACT", "Contract"]] as const;
/** Jobs that ask for at most this many years: what a student with that much experience can apply to. */
const EXPERIENCE = [[0, "Fresher"], [1, "1 year"], [2, "2 years"], [3, "3 years"], [5, "5 years"], [7, "7 years"], [10, "10+ years"]] as const;

const pill = "rounded-full bg-card shadow-sm ring-1 ring-black/[0.04]";
const select = (on: boolean) => cn(pill, "h-11 w-full min-w-0 border-0 pl-4 sm:w-auto", on && "font-medium text-brand-teal ring-brand-teal/40");

/**
 * The Find Jobs search and filters: keyword, city, salary, work mode, job type and years of
 * experience. They keep the rest of the search and apply at once: a picked option or suggestion, or
 * Enter. A keyword or city searches all open jobs; clearing both goes back to Recommended. The
 * dropdowns narrow the list the student is on, as everything does on Applied and Withdrawn jobs.
 * `internships`: the same search on the Internships page, for internships only.
 */
export function JobFilters({ current, view, internships }: { current: Record<string, string>; view: string; internships?: boolean }) {
  const router = useRouter();
  const form = React.useRef<HTMLFormElement>(null);
  const internship = internships || current.type === "INTERNSHIP";
  const payKey = internship ? "stipendMin" : "salaryMin";
  const pay = current[payKey] ?? "";
  const location = current.location ?? "";
  const keyword = current.q ?? "";
  const options = internship ? STIPENDS : SALARIES;
  // A saved search or a link may hold an amount that isn't in the list.
  const payOptions = pay && !options.some((o) => o.value === pay) && Number(pay) > 0
    ? [...options, { value: pay, label: internship ? `${inr(Number(pay))} / month & above` : `${inr(Number(pay))} a year & above` }].sort((a, b) => Number(a.value) - Number(b.value))
    : options;
  const filtered = !!(keyword || location || current.salaryMin || current.stipendMin || current.mode || (!internships && current.type) || current.experience);

  function apply(changes: Record<string, string>) {
    const q = new URLSearchParams(current);
    for (const [k, v] of Object.entries(changes)) {
      if (v.trim()) q.set(k, v.trim());
      else q.delete(k);
    }
    if (internships) {
      router.push(`/student/internships?${q.toString()}`, { scroll: false });
      return;
    }
    const mine = view === "applied" || view === "withdrawn";
    if (!mine && (q.get("q") || q.get("location"))) q.delete("view");
    else q.set("view", !mine && ("q" in changes || "location" in changes) ? "recommended" : view);
    router.push(`/student/jobs?${q.toString()}`);
  }
  /** Both bars at once, so a keyword typed before picking a city isn't lost. */
  function search(picked: { q?: string; location?: string } = {}) {
    const data = new FormData(form.current!);
    apply({ q: String(data.get("q") ?? ""), location: String(data.get("location") ?? ""), ...picked });
  }
  const input = "h-11 w-full min-w-0 bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground";
  const clear = "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground";
  const go = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90";

  return (
    <div className="mb-5 grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
      <form ref={form} role="search" aria-label={internships ? "Search internships" : "Search jobs"} onSubmit={(e) => { e.preventDefault(); search(); }}
        className="contents">
        {/* The inputs remount when the search changes, so they always show what's in the URL. */}
        <div className={cn(pill, "col-span-2 flex h-11 w-full items-center gap-1 pl-4 pr-1 sm:w-80", keyword && "ring-brand-teal/40")}>
          <Briefcase aria-hidden="true" className={cn("h-4 w-4 shrink-0", keyword ? "text-brand-teal" : "text-muted-foreground")} />
          <Suggest key={`q:${keyword}`} field="keyword" name="q" defaultValue={keyword} aria-label="Job title, skill or company" placeholder="Job title, skill or company"
            inputClassName={input} className="min-w-0 flex-1" listClassName="-left-9 top-[calc(100%+0.5rem)] lg:w-80" onPick={(v) => search({ q: v })} />
          {keyword && <button type="button" aria-label="Clear keyword" onClick={() => apply({ q: "" })} className={clear}><X className="h-4 w-4" /></button>}
          <button type="submit" aria-label="Search" className={go}><Search className="h-4 w-4" /></button>
        </div>
        <div className={cn(pill, "col-span-2 flex h-11 w-full items-center gap-1 pl-4 pr-1 sm:w-72", location && "ring-brand-teal/40")}>
          <MapPin aria-hidden="true" className={cn("h-4 w-4 shrink-0", location ? "text-brand-teal" : "text-muted-foreground")} />
          <Suggest key={`l:${location}`} field="location" name="location" defaultValue={location} aria-label="Location" placeholder="City, or Remote"
            inputClassName={input} className="min-w-0 flex-1" listClassName="-left-9 top-[calc(100%+0.5rem)] lg:w-80" onPick={(v) => search({ location: v })} />
          {location && <button type="button" aria-label="Clear location" onClick={() => apply({ location: "" })} className={clear}><X className="h-4 w-4" /></button>}
          <button type="submit" aria-label="Search this location" className={go}><Search className="h-4 w-4" /></button>
        </div>
      </form>

      <NativeSelect
        value={pay}
        onChange={(e) => apply({ [payKey]: e.target.value })}
        aria-label={internship ? "Minimum stipend" : "Minimum salary"}
        className={cn(select(!!pay), "sm:min-w-[13rem]")}
      >
        <option value="">{internship ? "Any stipend" : "Any salary"}</option>
        {payOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </NativeSelect>

      <NativeSelect value={current.mode ?? ""} onChange={(e) => apply({ mode: e.target.value })} aria-label="Work mode" className={cn(select(!!current.mode), "sm:min-w-[10rem]")}>
        <option value="">Any work mode</option>
        {MODES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </NativeSelect>

      {/* Internships are filtered on a monthly stipend, other jobs on a yearly salary, so a new type drops the other one. */}
      {!internships && <NativeSelect value={current.type ?? ""} onChange={(e) => apply({ type: e.target.value, [e.target.value === "INTERNSHIP" ? "salaryMin" : "stipendMin"]: "" })} aria-label="Job type" className={cn(select(!!current.type), "sm:min-w-[10rem]")}>
        <option value="">Any job type</option>
        {TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </NativeSelect>}

      <NativeSelect value={current.experience ?? ""} onChange={(e) => apply({ experience: e.target.value })} aria-label="Years of experience" className={cn(select(!!current.experience), "sm:min-w-[11rem]")}>
        <option value="">Any experience</option>
        {EXPERIENCE.map(([v, label]) => <option key={v} value={String(v)}>{label}</option>)}
        {current.experience && !EXPERIENCE.some(([v]) => String(v) === current.experience) && <option value={current.experience}>{current.experience} years</option>}
      </NativeSelect>

      {filtered && (
        <button type="button" onClick={() => apply({ q: "", location: "", salaryMin: "", stipendMin: "", mode: "", type: "", experience: "" })} className="col-span-2 inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-3 sm:justify-start text-sm text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" /> Clear filters
        </button>
      )}
    </div>
  );
}
