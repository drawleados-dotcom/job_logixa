import Link from "next/link";
import { ArrowUpRight, Briefcase, Check, Clock, MapPin, SlidersHorizontal, Smartphone, Sparkles } from "lucide-react";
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

const TYPES = [["", "All types"], ["FULL_TIME", "Full-time"], ["INTERNSHIP", "Internship"], ["PART_TIME", "Part-time"], ["CONTRACT", "Contract"]] as const;

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  // Find Jobs opens on the jobs recommended from the student's Job Preferences; a search (e.g. from
  // the header) shows all jobs unless it asks for the recommended ones.
  const searching = Object.entries(sp).some(([k, v]) => !["page", "sort", "view", "type"].includes(k) && v);
  const [res, saved] = await Promise.all([searchJobs(actor, { ...sp, view: sp.view ?? (searching ? "all" : "recommended") }), listSavedSearches(actor)]);
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => k !== "page" && typeof v === "string" && v)) as Record<string, string>;
  const recommended = res.view === "recommended";
  const filtered = !!(current.location || current.salaryMin || current.stipendMin);
  const roles = `${res.total} open role${res.total === 1 ? "" : "s"}`;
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
        crumb={recommended ? "For you" : "All"}
        description={recommended ? `${roles} matching your job preferences${filtered ? " and filters" : ""}` : searching ? `${roles} matching your search` : roles}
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

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        {res.hasPreferences ? (
          <nav aria-label="Job lists" className="inline-flex h-12 items-center gap-1 rounded-full bg-primary p-1">
            {([["recommended", "Recommended for you", Sparkles], ["all", "All jobs", Briefcase]] as const).map(([view, label, Icon]) => (
              <Link
                key={view}
                href={`/student/jobs?view=${view}`}
                aria-current={res.view === view ? "page" : undefined}
                className={cn("flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors", res.view === view ? "bg-card text-foreground shadow-sm" : "text-primary-foreground/75 hover:text-primary-foreground")}
              >
                <Icon className="h-4 w-4" />{label}
              </Link>
            ))}
          </nav>
        ) : <span />}
        <nav aria-label="Job type" className="flex flex-wrap gap-2">
          {TYPES.map(([type, label]) => {
            const on = (sp.type ?? "") === type;
            return (
              // Internships are filtered on a monthly stipend, other jobs on a yearly salary.
              <Link key={label} href={href({ type: type || undefined, view: res.view, page: undefined, [type === "INTERNSHIP" ? "salaryMin" : "stipendMin"]: undefined })} aria-current={on ? "true" : undefined}
                className={cn("flex h-10 items-center gap-1.5 rounded-full px-4 text-sm transition-colors", on ? "bg-brand-teal font-medium text-white" : "bg-card text-foreground/75 shadow-sm ring-1 ring-black/[0.04] hover:text-foreground")}>
                {on && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}{label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Keyword and experience come from the header search; location and salary are filtered here. */}
      <JobFilters current={current} view={res.view} />
      <SavedSearches saved={saved.map((s) => ({ id: s.id, name: s.name, query: s.query as Record<string, string> }))} current={current} />

      {res.items.length === 0 ? (
        filtered ? (
          <EmptyState icon={MapPin} title="No jobs match these filters" description="Try another location or a lower salary."
            action={<Button asChild variant="outline"><Link href={href({ location: undefined, salaryMin: undefined, stipendMin: undefined, view: res.view, page: undefined })}>Clear filters</Link></Button>} />
        ) : recommended ? (
          <EmptyState icon={Sparkles} title="No open jobs match your preferences yet" description="Add more roles, locations or skills, or look through all jobs."
            action={<div className="flex gap-2"><Button asChild variant="outline"><Link href="/student/preferences">Edit job preferences</Link></Button><Button asChild><Link href="/student/jobs?view=all">See all jobs</Link></Button></div>} />
        ) : (
          <EmptyState icon={Briefcase} title={searching ? "No jobs match your search" : "No open jobs right now"} description={searching ? "Try other keywords or a wider location." : "Check back soon."}
            action={searching ? <Button asChild variant="outline"><Link href="/student/jobs?view=all">Clear search</Link></Button> : undefined} />
        )
      ) : (
        <>
          <ul className="grid gap-4 xl:grid-cols-2">
            {res.items.map((j, i) => (
              <li key={j.id} className="panel group relative flex animate-rise flex-col p-5 transition-shadow hover:shadow-xl sm:p-6" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                <div className="flex items-start gap-4">
                  {logos[i] ? <Avatar name={j.org.name} src={logos[i]} className="h-14 w-14 rounded-2xl" /> : <span className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-base font-bold", companyTile(j.org.name))}>{j.org.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}
                  <div className="min-w-0 flex-1">
                    {/* The title link covers the whole card; the save button sits above it. */}
                    <Link href={`/student/jobs/${j.id}`} className="font-display text-lg font-semibold leading-snug after:absolute after:inset-0 after:rounded-3xl group-hover:text-primary">{j.title}</Link>
                    <div className="mt-0.5 text-sm text-muted-foreground">{j.org.name} · Posted {timeAgo(j.publishedAt ?? j.createdAt)}</div>
                  </div>
                  <SaveJobButton jobId={j.id} saved={j.saved} iconOnly className="relative z-10" />
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-brand-teal/10 px-2.5 py-1 font-medium text-brand-teal">{humanize(j.employmentType)}</span>
                  <span className="rounded-full bg-muted px-2.5 py-1">{humanize(j.workMode)}</span>
                  {!(j.workMode === "REMOTE" && /^remote$/i.test(j.location)) && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><MapPin className="h-3 w-3" />{j.location}</span>}
                  <span className="rounded-full bg-muted px-2.5 py-1">{j.experienceMin === 0 ? "Freshers welcome" : `${j.experienceMin}+ yrs`}</span>
                  {j.applied && <span className="rounded-full bg-success/[0.12] px-2.5 py-1 font-medium text-success">Applied</span>}
                  {!j.eligibility.eligible && <span className="rounded-full bg-destructive/10 px-2.5 py-1 font-medium text-destructive" title={j.eligibility.reasons.join("; ")}>Not eligible</span>}
                </div>
                {j.match && (
                  <div className="mt-4 flex items-center gap-3">
                    <HatchBar value={j.match.percent} tone={j.match.percent >= 70 ? "teal" : j.match.percent >= 40 ? "navy" : "rose"} className="flex-1" label={`${j.match.percent}% match`} />
                    <div className="w-20 text-right leading-tight"><div className="font-display text-xl font-semibold tabular-nums">{j.match.percent}%</div><div className="text-[11px] text-muted-foreground">Match rate</div></div>
                  </div>
                )}
                {!!j.match?.matched.length && <div className="mt-2 flex items-start gap-1.5 text-xs text-success"><Check className="mt-px h-3.5 w-3.5 shrink-0" /><span className="line-clamp-1">Matches {j.match.matched.join(", ")}</span></div>}
                <div className="mb-5 mt-3 flex flex-wrap gap-1">{j.skills.slice(0, 6).map((s) => <span key={s} className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">{s}</span>)}</div>
                <div className="mt-auto flex items-end justify-between gap-3 border-t pt-4">
                  <div>
                    <div className="font-display text-base font-semibold">{pay(j)}</div>
                    {j.deadline && <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />Apply by {formatDate(j.deadline)}</div>}
                  </div>
                  <span aria-hidden="true" className="icon-btn transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"><ArrowUpRight /></span>
                </div>
              </li>
            ))}
          </ul>
          {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/student/jobs" /></div>}
        </>
      )}
    </>
  );
}
