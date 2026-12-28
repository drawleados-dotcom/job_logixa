"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { MapPin, Search } from "lucide-react";
import { Suggest } from "@/components/app/job-search";

/**
 * The job search on /dummy, working like the one on the student portal's Find Jobs: a keyword (job title, skill or
 * company) and a location, each with the portal's suggestions as you type. A picked suggestion or Search Jobs opens
 * Find Jobs with both filled in, under Open jobs; someone signed out signs in first and then lands on the results.
 */
export function DummyJobSearch({ button }: { button: string }) {
  const router = useRouter();
  const form = React.useRef<HTMLFormElement>(null);

  /** Both boxes at once, so a keyword typed before picking a city isn't lost; empty ones are left out. */
  function search(picked: { q?: string; location?: string } = {}) {
    const data = new FormData(form.current!);
    const values = { q: String(data.get("q") ?? ""), location: String(data.get("location") ?? ""), ...picked };
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(values)) if (v.trim()) q.set(k, v.trim());
    const query = q.toString();
    router.push(`/student/jobs${query ? `?${query}` : ""}`);
  }

  const field = "flex h-[60px] min-w-0 items-center gap-4 rounded-xl bg-[#f4f8f9] px-6 sm:h-[68px] sm:gap-5 sm:px-7";
  const input = "h-[60px] w-full min-w-0 bg-transparent text-lg text-[#0f2a4a] outline-none text-ellipsis placeholder:text-[#6b7a8c] sm:h-[68px] sm:text-xl";
  const list = "top-[calc(100%+0.75rem)] text-left lg:w-[24rem]";

  return (
    <form ref={form} role="search" aria-label="Search jobs" onSubmit={(e) => { e.preventDefault(); search(); }}
      className="mx-auto mt-14 flex max-w-[1318px] flex-col gap-3 rounded-[20px] bg-white p-4 shadow-[0_12px_30px_-24px_rgba(15,42,74,0.3)] md:flex-row md:gap-[18px] md:p-[18px]">
      <div className={`${field} md:flex-[3_1_0%]`}>
        <Search aria-hidden="true" className="h-6 w-6 shrink-0 text-[#0f9a9a]" strokeWidth={2.2} />
        <Suggest field="keyword" kind="jobs" name="q" defaultValue="" aria-label="Job title, skill or company" placeholder="Job title, skill or company"
          inputClassName={input} className="min-w-0 flex-1" listClassName={list} onPick={(v) => search({ q: v })} />
      </div>
      <div className={`${field} md:flex-[2_1_0%]`}>
        <MapPin aria-hidden="true" className="h-6 w-6 shrink-0 text-[#0f9a9a]" strokeWidth={2.2} />
        <Suggest field="location" kind="jobs" name="location" defaultValue="" aria-label="Location" placeholder="City, or Remote"
          inputClassName={input} className="min-w-0 flex-1" listClassName={list} onPick={(v) => search({ location: v })} />
      </div>
      <button type="submit" className="h-[60px] shrink-0 rounded-xl bg-[#0c2350] px-10 text-lg font-bold text-white transition-colors hover:bg-[#13306e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c2350] focus-visible:ring-offset-2 sm:h-[68px] md:w-[220px] sm:text-[21px]">{button}</button>
    </form>
  );
}
