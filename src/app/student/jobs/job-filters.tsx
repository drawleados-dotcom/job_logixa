"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { MapPin, Search, X } from "lucide-react";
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
 * The Find Jobs filters: location, salary, work mode, job type and years of experience. They keep
 * the list the student is on (Recommended, Applied, Withdrawn, or a search) and the rest of the search,
 * and apply at once: a picked option or place, or Enter.
 */
export function JobFilters({ current, view }: { current: Record<string, string>; view: string }) {
  const router = useRouter();
  const internship = current.type === "INTERNSHIP";
  const payKey = internship ? "stipendMin" : "salaryMin";
  const pay = current[payKey] ?? "";
  const location = current.location ?? "";
  const options = internship ? STIPENDS : SALARIES;
  // A saved search or a link may hold an amount that isn't in the list.
  const payOptions = pay && !options.some((o) => o.value === pay) && Number(pay) > 0
    ? [...options, { value: pay, label: internship ? `${inr(Number(pay))} / month & above` : `${inr(Number(pay))} a year & above` }].sort((a, b) => Number(a.value) - Number(b.value))
    : options;
  const filtered = !!(location || current.salaryMin || current.stipendMin || current.mode || current.type || current.experience);

  function apply(changes: Record<string, string>) {
    const q = new URLSearchParams(current);
    for (const [k, v] of Object.entries(changes)) {
      if (v.trim()) q.set(k, v.trim());
      else q.delete(k);
    }
    q.set("view", view);
    router.push(`/student/jobs?${q.toString()}`);
  }

  return (
    <div className="mb-5 grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
      <form
        role="search"
        aria-label="Filter jobs by location"
        onSubmit={(e) => { e.preventDefault(); apply({ location: String(new FormData(e.currentTarget).get("location") ?? "") }); }}
        className={cn(pill, "col-span-2 flex h-11 w-full items-center gap-1 pl-4 pr-1 sm:w-80", location && "ring-brand-teal/40")}
      >
        <MapPin aria-hidden="true" className={cn("h-4 w-4 shrink-0", location ? "text-brand-teal" : "text-muted-foreground")} />
        {/* Remounts when the filter changes, so it always shows the location in the URL. */}
        <Suggest
          key={location}
          field="location"
          name="location"
          defaultValue={location}
          aria-label="Location"
          placeholder="City, or Remote"
          inputClassName="h-11 w-full min-w-0 bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
          className="min-w-0 flex-1"
          listClassName="-left-9 top-[calc(100%+0.5rem)] lg:w-80"
          onPick={(v) => apply({ location: v })}
        />
        {location && (
          <button type="button" aria-label="Clear location" onClick={() => apply({ location: "" })} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        )}
        <button type="submit" aria-label="Filter by this location" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90">
          <Search className="h-4 w-4" />
        </button>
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
      <NativeSelect value={current.type ?? ""} onChange={(e) => apply({ type: e.target.value, [e.target.value === "INTERNSHIP" ? "salaryMin" : "stipendMin"]: "" })} aria-label="Job type" className={cn(select(!!current.type), "sm:min-w-[10rem]")}>
        <option value="">Any job type</option>
        {TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </NativeSelect>

      <NativeSelect value={current.experience ?? ""} onChange={(e) => apply({ experience: e.target.value })} aria-label="Years of experience" className={cn(select(!!current.experience), "sm:min-w-[11rem]")}>
        <option value="">Any experience</option>
        {EXPERIENCE.map(([v, label]) => <option key={v} value={String(v)}>{label}</option>)}
        {current.experience && !EXPERIENCE.some(([v]) => String(v) === current.experience) && <option value={current.experience}>{current.experience} years</option>}
      </NativeSelect>

      {filtered && (
        <button type="button" onClick={() => apply({ location: "", salaryMin: "", stipendMin: "", mode: "", type: "", experience: "" })} className="col-span-2 inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-3 sm:justify-start text-sm text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" /> Clear filters
        </button>
      )}
    </div>
  );
}
