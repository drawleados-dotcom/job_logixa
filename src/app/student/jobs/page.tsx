import { Fragment } from "react";
import Link from "next/link";
import { Briefcase, CircleCheck, CircleX, MapPin, Sparkles, Star, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth/current";
import { searchJobs, JOB_PAGE_SIZE } from "@/lib/services/jobs";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { cn } from "@/lib/utils";
import { JobTiles } from "./job-tiles";
import { VerifyMobile } from "../verify-mobile";
import { SavedSearches } from "./saved-searches";
import { JobFilters } from "./job-filters";
import { listSavedSearches } from "@/lib/services/saved-searches";

/** The tabs: value, label, icon and the icon's colour while the tab isn't picked (white when it is). */
const VIEWS = [
  ["recommended", "Recommended for You", Star, "fill-current text-primary"],
  ["applied", "Applied Jobs", CircleCheck, "text-blue-500"],
  ["withdrawn", "Withdrawn Jobs", CircleX, "text-destructive"],
] as const;
/** Tab labels below xl. */
const SHORT = { recommended: "For you", applied: "Applied", withdrawn: "Withdrawn" } as const;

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

  // One straight row at every width: full labels from xl, where they fit beside the title, short ones below.
  // Each tab shows how many jobs it lists with the current search and filters; narrow phones drop the icon to fit it.
  const tabs = (
    <nav aria-label="Job lists" className="flex items-center gap-1 rounded-full bg-card/50 p-1 ring-2 ring-primary sm:gap-2">
      {VIEWS.map(([view, label, Icon, tone], i) => {
        const params = new URLSearchParams(Object.entries({ ...current, view }));
        const picked = tab === view;
        const count = res.counts[view];
        return (
          <Fragment key={view}>
            {i > 0 && <span aria-hidden="true" className="h-4 w-px shrink-0 bg-primary/40" />}
            <Link
              href={`/student/jobs?${params.toString()}`}
              aria-label={`${label}, ${count} job${count === 1 ? "" : "s"}`}
              aria-current={picked ? "page" : undefined}
              className={cn(
                "flex h-10 min-w-0 flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-full px-1.5 text-[13px] font-medium shadow-sm transition-colors max-[359px]:text-[11px] sm:flex-none sm:gap-2 sm:px-3 sm:text-sm xl:px-5",
                picked ? "bg-primary text-primary-foreground" : "bg-card text-primary hover:bg-muted",
              )}
            >
              <Icon className={cn("h-3.5 w-3.5 shrink-0 max-[429px]:hidden sm:h-4 sm:w-4", tone, picked && "text-primary-foreground")} />
              <span className="truncate xl:hidden">{SHORT[view]}</span><span className="hidden xl:inline">{label}</span>
              <span className={cn("shrink-0 rounded-full px-1.5 text-[11px] font-semibold leading-5 tabular-nums sm:min-w-5 sm:text-center sm:text-xs sm:leading-5", picked ? "bg-primary-foreground/20" : "bg-primary/10")}>{count}</span>
            </Link>
          </Fragment>
        );
      })}
    </nav>
  );

  return (
    <>
      <PageHeader
        title="Find Jobs"
        bold
        tabs={tabs}
        description={recommended ? `${roles} you're eligible for${filtered ? ", matching your filters" : ""}` : searching || filtered ? `${roles} matching your ${searching ? "search" : "filters"}` : roles}
      />
      {!actor!.phoneVerified && <VerifyMobile />}
      {!res.hasPreferences && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-primary px-6 py-5 text-sm text-primary-foreground">
          <span className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal"><Sparkles className="h-5 w-5" /></span> Tell us the role, location, skills and salary you want, and Find Jobs will show the jobs that fit you first.</span>
          <Button asChild variant="accent"><Link href="/student/profile#preferences">Set job preferences</Link></Button>
        </div>
      )}

      <JobFilters current={current} view={tab} />
      <SavedSearches saved={saved.map((s) => ({ id: s.id, name: s.name, query: s.query as Record<string, string> }))} current={current} />

      {res.items.length === 0 ? (
        filtered ? (
          <EmptyState icon={MapPin} title="No jobs match these filters" description="Try another location, salary or job type."
            action={<Button asChild variant="outline"><Link href={href({ q: undefined, location: undefined, salaryMin: undefined, stipendMin: undefined, mode: undefined, type: undefined, experience: undefined, view: res.view, page: undefined })}>Clear filters</Link></Button>} />
        ) : res.view === "applied" ? (
          <EmptyState icon={CircleCheck} title="You haven't applied to any jobs yet" description="Jobs you apply to move here from Recommended for You, with where each application stands."
            action={<Button asChild><Link href="/student/jobs">Find jobs</Link></Button>} />
        ) : res.view === "withdrawn" ? (
          <EmptyState icon={Undo2} title="No withdrawn applications" description="Applications you withdraw are listed here." />
        ) : recommended ? (
          <EmptyState icon={Sparkles} title="No open jobs you're eligible for right now" description="Add more roles or skills to your job preferences, or search to see every job, including ones you aren't eligible for."
            action={<Button asChild><Link href="/student/profile#preferences">Edit job preferences</Link></Button>} />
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
