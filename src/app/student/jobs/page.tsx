import { Fragment } from "react";
import Link from "next/link";
import { BadgeCheck, Briefcase, CircleCheck, CircleX, MapPin, Sparkles, Star, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth/current";
import { searchJobs, JOB_PAGE_SIZE } from "@/lib/services/jobs";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { cn } from "@/lib/utils";
import { env } from "@/lib/env";
import { JobTiles } from "./job-tiles";
import { MatchBasis } from "./match-basis";
import { VerifyMobile } from "../verify-mobile";
import { SavedSearches } from "./saved-searches";
import { JobFilters } from "./job-filters";
import { listSavedSearches } from "@/lib/services/saved-searches";

/** The tabs: value, label, icon and the icon's colour while the tab isn't picked (white when it is). */
const VIEWS = [
  ["recommended", "Recommended for You", Star, "fill-current text-primary"],
  ["eligible", "Eligible Jobs", BadgeCheck, "text-success"],
  ["applied", "Applied Jobs", CircleCheck, "text-blue-500"],
  ["rejected", "Rejected Jobs", CircleX, "text-destructive"],
  ["withdrawn", "Withdrawn Jobs", Undo2, "text-muted-foreground"],
] as const;
/** Tab labels where the full ones don't fit beside the title. */
const SHORT = { recommended: "For you", eligible: "Eligible", applied: "Applied", rejected: "Rejected", withdrawn: "Withdrawn" } as const;

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  // Find Jobs opens on Recommended for you: the open jobs the student is eligible for that match the skills in
  // their resume. Eligible jobs has every one they can apply to. A search (the
  // keyword and city bars here, a saved search or a link) and saved jobs list all open jobs, with no tab picked,
  // and mark the ones the student is not eligible for. Jobs the student has applied to are under Applied, Rejected and Withdrawn jobs instead.
  const filterKeys = ["location", "salaryMin", "stipendMin", "mode", "type", "experience"];
  // The dropdowns on this page send the tab they were used on. A location or experience without one
  // comes from a search, which lists every job like a keyword does.
  const barSearch = !sp.view && filterKeys.some((k) => sp[k]);
  const searching = barSearch || Object.entries(sp).some(([k, v]) => !["page", "sort", "view", ...filterKeys].includes(k) && v);
  const [res, saved] = await Promise.all([searchJobs(actor, { ...sp, view: sp.view ?? (searching ? "all" : "recommended") }), listSavedSearches(actor)]);
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => k !== "page" && typeof v === "string" && v)) as Record<string, string>;
  // Recommended without skills or preferences falls back to all open jobs, but its tab stays picked.
  const tab = sp.view === "recommended" || (!sp.view && !searching) ? "recommended" : res.view;
  const recommended = res.view === "recommended";
  const eligible = res.view === "eligible";
  const mine = res.view === "applied" || res.view === "rejected" || res.view === "withdrawn";
  const filtered = filterKeys.some((k) => current[k]);
  const roles = mine ? `${res.total} ${res.view === "applied" ? "" : `${res.view} `}application${res.total === 1 ? "" : "s"}` : `${res.total} open role${res.total === 1 ? "" : "s"}`;
  const href = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...current, ...params })) if (v) q.set(k, v);
    return `/student/jobs?${q.toString()}`;
  };

  // One straight row at every width: full labels where they fit beside the title, short ones below that.
  // Each tab shows how many jobs it lists with the current search and filters; tablets and phones drop the icons, and the
  // narrowest phones scroll the row sideways.
  const tabs = (
    <nav aria-label="Job lists" className="flex items-center gap-0.5 overflow-x-auto rounded-full bg-card/50 p-1 ring-2 ring-primary [scrollbar-width:none] sm:gap-1 [&::-webkit-scrollbar]:hidden">
      {VIEWS.map(([view, label, Icon, tone], i) => {
        const params = new URLSearchParams(Object.entries({ ...current, view }));
        const picked = tab === view;
        const count = res.counts[view];
        return (
          <Fragment key={view}>
            {i > 0 && <span aria-hidden="true" className="h-4 w-px shrink-0 bg-primary/40 max-sm:hidden" />}
            <Link
              href={`/student/jobs?${params.toString()}`}
              aria-label={`${label}, ${count} job${count === 1 ? "" : "s"}`}
              aria-current={picked ? "page" : undefined}
              className={cn(
                "flex h-10 flex-auto items-center justify-center gap-0.5 whitespace-nowrap rounded-full px-1 text-[11px] font-medium shadow-sm transition-colors sm:flex-none sm:gap-1 sm:px-2 sm:text-[13px] xl:gap-1.5 xl:px-3 xl:text-sm",
                picked ? "bg-primary text-primary-foreground" : "bg-card text-primary hover:bg-muted",
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0 max-xl:hidden", tone, picked && "text-primary-foreground")} />
              <span className="min-[1440px]:hidden">{SHORT[view]}</span><span className="hidden min-[1440px]:inline">{label}</span>
              <span className={cn("shrink-0 rounded-full px-0.5 text-[11px] font-semibold leading-5 tabular-nums sm:min-w-5 sm:px-1.5 sm:text-center sm:text-xs sm:leading-5", picked ? "bg-primary-foreground/20" : "bg-primary/10")}>{count}</span>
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
        description={recommended || eligible ? `${roles} ${recommended ? "picked for you" : "you're eligible for"}${filtered ? ", matching your filters" : ""}` : searching || filtered ? `${roles} matching your ${searching ? "search" : "filters"}` : roles}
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

      {tab === "recommended" && (
        <MatchBasis from={res.basis.from} resumeName={res.basis.resume?.name ?? null} skills={res.basis.skills} ai={!!res.basis.resume?.ai} canUseAi={!!env.anthropicApiKey && !!res.basis.resume && !res.basis.resume.ai} />
      )}

      {res.items.length === 0 ? (
        filtered ? (
          <EmptyState icon={MapPin} title="No jobs match these filters" description="Try another location, salary or job type."
            action={<Button asChild variant="outline"><Link href={href({ q: undefined, location: undefined, salaryMin: undefined, stipendMin: undefined, mode: undefined, type: undefined, experience: undefined, view: res.view, page: undefined })}>Clear filters</Link></Button>} />
        ) : res.view === "applied" ? (
          <EmptyState icon={CircleCheck} title="You haven't applied to any jobs yet" description="Jobs you apply to move here from Recommended for You, with where each application stands."
            action={<Button asChild><Link href="/student/jobs">Find jobs</Link></Button>} />
        ) : res.view === "rejected" ? (
          <EmptyState icon={CircleCheck} title="No rejected applications" description="If an employer turns an application down, it's listed here." />
        ) : res.view === "withdrawn" ? (
          <EmptyState icon={Undo2} title="No withdrawn applications" description="Applications you withdraw are listed here." />
        ) : recommended && res.counts.eligible > 0 ? (
          <EmptyState icon={Sparkles} title="No open jobs match your skills closely right now" description={`You can still apply to ${res.counts.eligible} open job${res.counts.eligible === 1 ? "" : "s"}. Listing more of your skills in your resume can bring up more here.`}
            action={<Button asChild><Link href="/student/jobs?view=eligible">See eligible jobs</Link></Button>} />
        ) : recommended || eligible ? (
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
          <JobTiles jobs={res.items} mine={mine} bySkills={recommended && !!res.basis.from} studentId={actor!.studentId!} />
          {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/student/jobs" /></div>}
        </>
      )}
    </>
  );
}
