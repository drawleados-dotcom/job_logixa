import Link from "next/link";
import { ArrowUpRight, Briefcase, Check, CircleAlert, CircleCheck, Clock, MapPin, SlidersHorizontal, Smartphone, Sparkles, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth/current";
import { searchJobs, JOB_PAGE_SIZE } from "@/lib/services/jobs";
import { assetUrl } from "@/lib/storage";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { Avatar, HatchBar } from "@/components/ui/misc";
import { cn, formatDate, humanize, timeAgo } from "@/lib/utils";
import { SaveJobButton } from "./save-button";
import { SavedSearches } from "./saved-searches";
import { JobFilters } from "./job-filters";
import { listSavedSearches } from "@/lib/services/saved-searches";
import { companyTile, pay } from "@/components/site/job-card";
import { STUDENT_STAGE_LABEL, toStudentStage } from "@/lib/constants";

const VIEWS = [["recommended", "Recommended for you", Sparkles], ["applied", "Applied jobs", CircleCheck], ["withdrawn", "Withdrawn jobs", Undo2]] as const;
const CRUMB = { all: "Search", recommended: "For you", applied: "Applied", withdrawn: "Withdrawn" } as const;

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  // Find Jobs opens on Recommended for you: only jobs the student is eligible for (every eligible open
  // job until the student sets Job Preferences). A search from the header, saved jobs and the
  // internship links list all open jobs, with no tab picked, and mark the ones the student is not
  // eligible for. Recommended leaves out the jobs the student has applied to or withdrawn from; those
  // are under Applied jobs and Withdrawn jobs.
  const filterKeys = ["location", "salaryMin", "stipendMin", "mode", "type", "experience"];
  // The filters on this page always send the tab they were used on. A location or experience without
  // one comes from the header search, which lists every job like a keyword does.
  const headerSearch = !sp.view && filterKeys.some((k) => sp[k]);
  const searching = headerSearch || Object.entries(sp).some(([k, v]) => !["page", "sort", "view", ...filterKeys].includes(k) && v);
  const [res, saved] = await Promise.all([searchJobs(actor, { ...sp, view: sp.view ?? (searching ? "all" : "recommended") }), listSavedSearches(actor)]);
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => k !== "page" && typeof v === "string" && v)) as Record<string, string>;
  // Recommended without preferences falls back to all open jobs, but its tab stays picked.
  const tab = sp.view === "recommended" || (!sp.view && !searching) ? "recommended" : res.view;
  const recommended = res.view === "recommended";
  const mine = res.view === "applied" || res.view === "withdrawn";
  const filtered = filterKeys.some((k) => current[k]);
  const roles = mine ? `${res.total} ${res.view === "applied" ? "application" : "withdrawn application"}${res.total === 1 ? "" : "s"}` : `${res.total} open role${res.total === 1 ? "" : "s"}`;
  const logos = await Promise.all(res.items.map((j) => assetUrl(j.org.logoKey)));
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
        description={recommended ? `${roles} matching your job preferences${filtered ? " and filters" : ""}` : searching || filtered ? `${roles} matching your ${searching ? "search" : "filters"}` : roles}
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

      {/* The keyword comes from the header search; everything else is filtered here. */}
      <JobFilters current={current} view={tab} />
      <SavedSearches saved={saved.map((s) => ({ id: s.id, name: s.name, query: s.query as Record<string, string> }))} current={current} />

      {res.items.length === 0 ? (
        filtered ? (
          <EmptyState icon={MapPin} title="No jobs match these filters" description="Try another location, salary or job type."
            action={<Button asChild variant="outline"><Link href={href({ location: undefined, salaryMin: undefined, stipendMin: undefined, mode: undefined, type: undefined, experience: undefined, view: res.view, page: undefined })}>Clear filters</Link></Button>} />
        ) : res.view === "applied" ? (
          <EmptyState icon={CircleCheck} title="You haven't applied to any jobs yet" description="Jobs you apply to move here from Recommended for you, with where each application stands."
            action={<Button asChild><Link href="/student/jobs">Find jobs</Link></Button>} />
        ) : res.view === "withdrawn" ? (
          <EmptyState icon={Undo2} title="No withdrawn applications" description="Applications you withdraw are listed here." />
        ) : recommended ? (
          <EmptyState icon={Sparkles} title="No jobs you're eligible for match your preferences yet" description="Add more roles, locations or skills to your job preferences, or search from the top bar to see every job."
            action={<Button asChild><Link href="/student/preferences">Edit job preferences</Link></Button>} />
        ) : tab === "recommended" && !searching ? (
          <EmptyState icon={Sparkles} title="No open jobs you're eligible for right now" description="Search from the top bar to see every open job, including ones you aren't eligible for." />
        ) : (
          <EmptyState icon={Briefcase} title={searching ? "No jobs match your search" : "No open jobs right now"} description={searching ? "Try other keywords or a wider location." : "Check back soon."}
            action={searching ? <Button asChild variant="outline"><Link href="/student/jobs">Clear search</Link></Button> : undefined} />
        )
      ) : (
        <>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
            {res.items.map((j, i) => {
              const stage = j.application ? toStudentStage(j.application.stage, false) : null;
              // Applied and withdrawn jobs show where the application stands instead.
              const notEligible = !mine && !j.eligibility.eligible;
              return (
              <li key={j.id} className="panel group relative flex animate-rise flex-col p-5 transition-shadow hover:shadow-xl" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <div className="flex items-start gap-3">
                  {logos[i] ? <Avatar name={j.org.name} src={logos[i]} className="h-12 w-12 rounded-2xl" /> : <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold", companyTile(j.org.name))}>{j.org.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}
                  <div className="min-w-0 flex-1">
                    {/* The title link covers the whole card; the save button sits above it. */}
                    <Link href={mine && j.application ? `/student/applications/${j.application.id}` : `/student/jobs/${j.id}`} className="font-display text-lg font-semibold leading-snug after:absolute after:inset-0 after:rounded-3xl group-hover:text-primary">{j.title}</Link>
                    <div className="mt-0.5 text-sm text-muted-foreground">{j.org.name} · Posted {timeAgo(j.publishedAt ?? j.createdAt)}</div>
                  </div>
                  <SaveJobButton jobId={j.id} saved={j.saved} iconOnly className="relative z-10" />
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                  {!mine && <span className={cn("rounded-full px-2.5 py-1 font-medium", notEligible ? "bg-destructive/10 text-destructive" : "bg-success/[0.12] text-success")}>{notEligible ? "Not eligible" : "Eligible"}</span>}
                  <span className="rounded-full bg-brand-teal/10 px-2.5 py-1 font-medium text-brand-teal">{humanize(j.employmentType)}</span>
                  <span className="rounded-full bg-muted px-2.5 py-1">{humanize(j.workMode)}</span>
                  {!(j.workMode === "REMOTE" && /^remote$/i.test(j.location)) && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><MapPin className="h-3 w-3" />{j.location}</span>}
                  <span className="rounded-full bg-muted px-2.5 py-1">{j.experienceMin === 0 ? "Freshers welcome" : `${j.experienceMin}+ yrs`}</span>
                  {stage && <span className={cn("rounded-full px-2.5 py-1 font-medium", stage === "WITHDRAWN" || stage === "REJECTED" ? "bg-destructive/10 text-destructive" : "bg-success/[0.12] text-success")}>{STUDENT_STAGE_LABEL[stage]}</span>}
                </div>
                {/* A job the student can't apply to says why, in place of how well it matches. */}
                {notEligible && (
                  <div className="mt-4 flex items-start gap-1.5 text-xs text-destructive" title={j.eligibility.reasons.join("; ")}>
                    <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" /><span className="line-clamp-2">{j.eligibility.brief.join(" · ")}</span>
                  </div>
                )}
                {!notEligible && j.match && (
                  <div className="mt-4 flex items-center gap-3">
                    <HatchBar value={j.match.percent} tone={j.match.percent >= 70 ? "teal" : j.match.percent >= 40 ? "navy" : "rose"} className="flex-1" label={`${j.match.percent}% match`} />
                    <div className="w-20 text-right leading-tight"><div className="font-display text-xl font-semibold tabular-nums">{j.match.percent}%</div><div className="text-[11px] text-muted-foreground">Match rate</div></div>
                  </div>
                )}
                {!notEligible && !!j.match?.matched.length && <div className="mt-2 flex items-start gap-1.5 text-xs text-success"><Check className="mt-px h-3.5 w-3.5 shrink-0" /><span className="line-clamp-1">Matches {j.match.matched.join(", ")}</span></div>}
                <div className="mb-5 mt-3 flex flex-wrap gap-1">{j.skills.slice(0, 6).map((s) => <span key={s} className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">{s}</span>)}</div>
                <div className="mt-auto flex items-end justify-between gap-3 border-t pt-4">
                  <div>
                    <div className="font-display text-base font-semibold">{pay(j)}</div>
                    {j.deadline && <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />Apply by {formatDate(j.deadline)}</div>}
                  </div>
                  <span aria-hidden="true" className="icon-btn transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"><ArrowUpRight /></span>
                </div>
              </li>
              );
            })}
          </ul>
          {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/student/jobs" /></div>}
        </>
      )}
    </>
  );
}
