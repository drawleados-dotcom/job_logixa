import Link from "next/link";
import { Briefcase, CircleCheck, CircleX, MapPin, Sparkles, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requirePortal } from "@/lib/auth/current";
import { openJobLocations, searchJobs, JOB_PAGE_SIZE } from "@/lib/services/jobs";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { JobRows } from "./job-rows";
import { VerifyMobile } from "../verify-mobile";
import { SavedSearches } from "./saved-searches";
import { JobSearchPanel, ListControls } from "./job-search-panel";
import { listSavedSearches } from "@/lib/services/saved-searches";

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await requirePortal("STUDENT");
  // Find Jobs opens on Recommended for you: the open jobs the student is eligible for that match the skills in
  // their resume. Open jobs has every open job, and marks the ones the student is not eligible for; a search (the
  // search here, a saved search or a link) and saved jobs are listed there too. Eligible jobs (also linked from the
  // dashboard) has every one they can apply to. Jobs the student has applied to are under Applied,
  // Rejected and Withdrawn jobs instead.
  // Salary, job type and experience have no field on this page, but a saved search or a link can still narrow by them.
  const filterKeys = ["location", "salaryMin", "stipendMin", "mode", "type", "experience"];
  // The search on this page sends the list it was used on. A filter without one comes from a link, which lists
  // every job like a keyword does.
  const barSearch = !sp.view && filterKeys.some((k) => sp[k]);
  const searching = barSearch || Object.entries(sp).some(([k, v]) => !["page", "sort", "view", ...filterKeys].includes(k) && v);
  const [res, saved, locations] = await Promise.all([searchJobs(actor, { ...sp, view: sp.view ?? (searching ? "all" : "recommended") }, { rankByMatch: true }), listSavedSearches(actor), openJobLocations(actor)]);
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => k !== "page" && typeof v === "string" && v)) as Record<string, string>;
  // Recommended without skills or preferences falls back to all open jobs, but it stays the picked list. With
  // Student–Job Matching switched off there is no Recommended list, so the page opens on Open jobs.
  const tab = res.matching && (sp.view === "recommended" || (!sp.view && !searching)) ? "recommended" : res.view;
  const recommended = res.view === "recommended";
  const eligible = res.view === "eligible";
  const mine = res.view === "applied" || res.view === "rejected" || res.view === "withdrawn";
  const filtered = filterKeys.some((k) => current[k]);
  const cleared = `/student/jobs?${new URLSearchParams({ view: res.view, ...(current.sort ? { sort: current.sort } : {}) }).toString()}`;
  const narrowed = Object.entries(current).some(([k, v]) => !["view", "sort"].includes(k) && v);
  const heading = mine ? { applied: "Applied jobs", withdrawn: "Withdrawn jobs", rejected: "Not selected" }[res.view as "applied" | "withdrawn" | "rejected"]
    : recommended ? "Recommended jobs for you" : eligible ? "Jobs you're eligible for" : narrowed ? "Jobs matching your search" : "Open jobs";
  const views = [
    ...(res.matching ? [{ value: "recommended", label: `Recommended (${res.counts.recommended})` }] : []),
    { value: "all", label: `Open jobs (${res.counts.all})` },
    { value: "eligible", label: `Eligible (${res.counts.eligible})` },
    { value: "applied", label: `Applied (${res.counts.applied})` },
    { value: "withdrawn", label: `Withdrawn (${res.counts.withdrawn})` },
    { value: "rejected", label: `Not selected (${res.counts.rejected})` },
  ];
  // The student's own applications are always newest first.
  const sorts = mine ? [] : [
    ...(recommended || res.hasPreferences ? [{ value: "match", label: "Best match" }] : []),
    { value: "recent", label: "Newest" }, { value: "salary", label: "Highest salary" }, { value: "deadline", label: "Closing soon" },
  ];

  return (
    <>
      <PageHeader title="Explore Jobs" compact description="Find jobs matching your skills, experience and career goals." />
      {!actor!.phoneVerified && <VerifyMobile />}
      {res.matching && !res.hasPreferences && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-primary px-6 py-5 text-sm text-primary-foreground">
          <span className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal"><Sparkles className="h-5 w-5" /></span> Tell us the role, location, skills and salary you want, and we&apos;ll show the jobs that fit you first.</span>
          <Button asChild variant="accent"><Link href="/student/profile#preferences">Set job preferences</Link></Button>
        </div>
      )}

      <JobSearchPanel current={current} view={tab} locations={locations} clearHref={narrowed ? cleared : undefined} />
      <SavedSearches saved={saved.map((s) => ({ id: s.id, name: s.name, query: s.query as Record<string, string> }))} current={current} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{heading}</h2>
        <ListControls current={current} view={tab} views={views} sort={sorts.some((o) => o.value === res.sort) ? res.sort! : "recent"} sorts={sorts} />
      </div>

      {res.items.length === 0 ? (
        filtered ? (
          <EmptyState icon={MapPin} title="No jobs match these filters" description="Try another location or work mode."
            action={<Button asChild variant="outline"><Link href={cleared}>Clear filters</Link></Button>} />
        ) : res.view === "applied" ? (
          <EmptyState icon={CircleCheck} title="You haven't applied to any jobs yet" description="Jobs you apply to move here from Recommended for you, with where each application stands."
            action={<Button asChild><Link href="/student/jobs">Explore jobs</Link></Button>} />
        ) : res.view === "rejected" ? (
          <EmptyState icon={CircleX} title="No applications here" description="Applications that employers did not select are listed here." />
        ) : res.view === "withdrawn" ? (
          <EmptyState icon={Undo2} title="No withdrawn applications" description="Applications you withdraw are listed here." />
        ) : recommended && res.counts.eligible > 0 ? (
          <EmptyState icon={Sparkles} title="No open jobs match your skills closely right now" description={`You can still apply to ${res.counts.eligible} open job${res.counts.eligible === 1 ? "" : "s"}. Listing more of your skills in your resume can bring up more here.`}
            action={<Button asChild><Link href="/student/jobs?view=eligible">View eligible jobs</Link></Button>} />
        ) : recommended || eligible ? (
          <EmptyState icon={Sparkles} title="No matching jobs are available right now" description="Update your skills and job preferences to discover more opportunities, or see every open job under Open jobs."
            action={<Button asChild><Link href="/student/profile#preferences">Update job preferences</Link></Button>} />
        ) : tab === "recommended" && !searching ? (
          <EmptyState icon={Sparkles} title="No matching jobs are available right now" description="Every open job, including ones you aren't eligible for, is under Open jobs."
            action={<Button asChild><Link href="/student/jobs?view=all">View open jobs</Link></Button>} />
        ) : (
          <EmptyState icon={Briefcase} title={searching ? "No jobs match your search" : "No open jobs right now"} description={searching ? "Try other keywords or a wider location." : "Check back soon."}
            action={searching ? <Button asChild variant="outline"><Link href="/student/jobs?view=all">Clear search</Link></Button> : undefined} />
        )
      ) : (
        <>
          <JobRows jobs={res.items} mine={mine} />
          {res.total > JOB_PAGE_SIZE
            ? <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/student/jobs" /></div>
            : <p className="mt-6 px-2 text-sm text-muted-foreground">Showing {res.total} job{res.total === 1 ? "" : "s"}</p>}
        </>
      )}
    </>
  );
}
