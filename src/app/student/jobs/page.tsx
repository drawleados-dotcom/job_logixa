import Link from "next/link";
import { Briefcase, CircleCheck, MapPin, SlidersHorizontal, Smartphone, Sparkles, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth/current";
import { searchJobs, JOB_PAGE_SIZE } from "@/lib/services/jobs";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { cn } from "@/lib/utils";
import { JobTiles } from "./job-tiles";
import { SavedSearches } from "./saved-searches";
import { JobFilters } from "./job-filters";
import { listSavedSearches } from "@/lib/services/saved-searches";

const VIEWS = [["recommended", "Recommended for you", Sparkles], ["applied", "Applied jobs", CircleCheck], ["withdrawn", "Withdrawn jobs", Undo2]] as const;
const CRUMB = { all: "Search", recommended: "For you", applied: "Applied", withdrawn: "Withdrawn" } as const;

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  // Find Jobs opens on Recommended for you: every open job the student is eligible for. A search (the
  // keyword and city bars here, a saved search or a link) and saved jobs list all open jobs, with no tab picked,
  // and mark the ones the student is not eligible for. Recommended leaves out the jobs the student has applied to or withdrawn from; those
  // are under Applied jobs and Withdrawn jobs.
  const filterKeys = ["location", "salaryMin", "stipendMin", "mode", "type", "experience"];
  // The dropdowns on this page send the tab they were used on. A location or experience without one
  // comes from a search, which lists every job like a keyword does.
  const barSearch = !sp.view && filterKeys.some((k) => sp[k]);
  const searching = barSearch || Object.entries(sp).some(([k, v]) => !["page", "sort", "view", ...filterKeys].includes(k) && v);
  const [res, saved] = await Promise.all([searchJobs(actor, { ...sp, view: sp.view ?? (searching ? "all" : "recommended") }), listSavedSearches(actor)]);
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => k !== "page" && typeof v === "string" && v)) as Record<string, string>;
  // Recommended without preferences falls back to all open jobs, but its tab stays picked.
  const tab = sp.view === "recommended" || (!sp.view && !searching) ? "recommended" : res.view;
  const recommended = res.view === "recommended";
  const mine = res.view === "applied" || res.view === "withdrawn";
  const filtered = filterKeys.some((k) => current[k]);
  const roles = mine ? `${res.total} ${res.view === "applied" ? "application" : "withdrawn application"}${res.total === 1 ? "" : "s"}` : `${res.total} open role${res.total === 1 ? "" : "s"}`;
  const href = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...current, ...params })) if (v) q.set(k, v);
    return `/student/jobs?${q.toString()}`;
  };

  return (
    <>
      <PageHeader
        title="Find Jobs"
        crumb={CRUMB[tab]}
        description={recommended ? `${roles} you're eligible for${filtered ? ", matching your filters" : ""}` : searching || filtered ? `${roles} matching your ${searching ? "search" : "filters"}` : roles}
        actions={<Button asChild variant="outline"><Link href="/student/preferences"><SlidersHorizontal /> Job preferences</Link></Button>}
      />
      {/* Find Jobs is where the student portal opens, so the reminder lives here. */}
      {!actor!.phoneVerified && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-warning/[0.08] px-5 py-4 text-sm ring-1 ring-warning/20">
          <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-warning/15 text-warning"><Smartphone className="h-4 w-4" /></span> Verify your mobile number so employers and your college can reach you.</span>
          <Button asChild size="sm" variant="outline"><Link href="/student/settings#mobile">Verify now</Link></Button>
        </div>
      )}
      {!res.hasPreferences && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-primary px-6 py-5 text-sm text-primary-foreground">
          <span className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal"><Sparkles className="h-5 w-5" /></span> Tell us the role, location, skills and salary you want, and Find Jobs will show the jobs that fit you first.</span>
          <Button asChild variant="accent"><Link href="/student/preferences">Set job preferences</Link></Button>
        </div>
      )}

      <nav aria-label="Job lists" className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:w-fit sm:max-w-full sm:items-center sm:gap-1 sm:overflow-x-auto sm:rounded-full sm:bg-primary sm:p-1">
        {VIEWS.map(([view, label, Icon]) => {
          const params = new URLSearchParams(Object.entries({ ...current, view }));
          return (
            <Link
              key={view}
              href={`/student/jobs?${params.toString()}`}
              aria-current={tab === view ? "page" : undefined}
              className={cn(
                "flex h-12 min-w-0 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-medium shadow-sm transition-colors sm:h-10 sm:shrink-0 sm:justify-start sm:rounded-full sm:px-4 sm:shadow-none",
                tab === view
                  ? "bg-primary text-primary-foreground sm:bg-card sm:text-foreground sm:shadow-sm"
                  : "bg-card text-foreground ring-1 ring-black/[0.04] hover:bg-muted sm:bg-transparent sm:text-primary-foreground/75 sm:ring-0 sm:hover:bg-transparent sm:hover:text-primary-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" /><span className="truncate sm:hidden">{CRUMB[view]}</span><span className="hidden sm:inline">{label}</span>
            </Link>
          );
        })}
      </nav>

      <JobFilters current={current} view={tab} />
      <SavedSearches saved={saved.map((s) => ({ id: s.id, name: s.name, query: s.query as Record<string, string> }))} current={current} />

      {res.items.length === 0 ? (
        filtered ? (
          <EmptyState icon={MapPin} title="No jobs match these filters" description="Try another location, salary or job type."
            action={<Button asChild variant="outline"><Link href={href({ q: undefined, location: undefined, salaryMin: undefined, stipendMin: undefined, mode: undefined, type: undefined, experience: undefined, view: res.view, page: undefined })}>Clear filters</Link></Button>} />
        ) : res.view === "applied" ? (
          <EmptyState icon={CircleCheck} title="You haven't applied to any jobs yet" description="Jobs you apply to move here from Recommended for you, with where each application stands."
            action={<Button asChild><Link href="/student/jobs">Find jobs</Link></Button>} />
        ) : res.view === "withdrawn" ? (
          <EmptyState icon={Undo2} title="No withdrawn applications" description="Applications you withdraw are listed here." />
        ) : recommended ? (
          <EmptyState icon={Sparkles} title="No open jobs you're eligible for right now" description="Add more roles or skills to your job preferences, or search to see every job, including ones you aren't eligible for."
            action={<Button asChild><Link href="/student/preferences">Edit job preferences</Link></Button>} />
        ) : tab === "recommended" && !searching ? (
          <EmptyState icon={Sparkles} title="No open jobs you're eligible for right now" description="Search to see every open job, including ones you aren't eligible for." />
        ) : (
          <EmptyState icon={Briefcase} title={searching ? "No jobs match your search" : "No open jobs right now"} description={searching ? "Try other keywords or a wider location." : "Check back soon."}
            action={searching ? <Button asChild variant="outline"><Link href="/student/jobs">Clear search</Link></Button> : undefined} />
        )
      ) : (
        <>
          <JobTiles jobs={res.items} mine={mine} studentId={actor!.studentId!} />
          {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/student/jobs" /></div>}
        </>
      )}
    </>
  );
}
