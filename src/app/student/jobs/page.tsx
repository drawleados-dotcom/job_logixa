import Link from "next/link";
import { redirect } from "next/navigation";
import { Briefcase, CircleCheck, CircleX, MapPin, Sparkles, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requirePortal } from "@/lib/auth/current";
import { searchJobs, JOB_PAGE_SIZE } from "@/lib/services/jobs";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { JobTiles } from "./job-tiles";
import { VerifyMobile } from "../verify-mobile";
import { SavedSearches } from "./saved-searches";
import { JobFilters } from "./job-filters";
import { ListTabs } from "./list-tabs";
import { listSavedSearches } from "@/lib/services/saved-searches";
import { listParams } from "@/lib/list-params";

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams);
  const actor = await requirePortal("STUDENT");
  // Internships have their own page; a saved search or an older link may still ask for them here.
  if (sp.type === "INTERNSHIP") {
    const { type: _type, salaryMin: _salary, page: _page, ...rest } = sp;
    redirect(`/student/internships?${new URLSearchParams(Object.entries(rest).filter((e): e is [string, string] => typeof e[1] === "string" && !!e[1]))}`);
  }
  // Find Jobs opens on Recommended for you: the open jobs the student is eligible for that match the skills in
  // their resume. Open jobs has every open job, and marks the ones the student is not eligible for; a search (the
  // keyword and city bars here, a saved search or a link) and saved jobs are listed there too. Eligible jobs (no tab;
  // linked from the dashboard) has every one they can apply to. Jobs the student has applied to are under Applied,
  // Rejected and Withdrawn jobs instead.
  const filterKeys = ["location", "salaryMin", "stipendMin", "mode", "type", "experience"];
  // The dropdowns on this page send the tab they were used on. A location or experience without one
  // comes from a search, which lists every job like a keyword does.
  const barSearch = !sp.view && filterKeys.some((k) => sp[k]);
  const searching = barSearch || Object.entries(sp).some(([k, v]) => !["page", "sort", "view", ...filterKeys].includes(k) && v);
  const [res, saved] = await Promise.all([searchJobs(actor, { ...sp, kind: "jobs", view: sp.view ?? (searching ? "all" : "recommended") }), listSavedSearches(actor)]);
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => k !== "page" && typeof v === "string" && v)) as Record<string, string>;
  // Recommended without skills or preferences falls back to all open jobs, but its tab stays picked. With
  // Student–Job Matching switched off there is no Recommended tab, so the page opens on Open jobs.
  const tab = res.matching && (sp.view === "recommended" || (!sp.view && !searching)) ? "recommended" : res.view;
  const recommended = res.view === "recommended";
  const eligible = res.view === "eligible";
  const mine = res.view === "applied" || res.view === "rejected" || res.view === "withdrawn";
  const filtered = filterKeys.some((k) => current[k]);
  const roles = mine ? `${res.total} ${res.view === "withdrawn" ? "withdrawn " : ""}application${res.total === 1 ? "" : "s"}${res.view === "rejected" ? " not selected" : ""}` : `${res.total} open role${res.total === 1 ? "" : "s"}`;
  const href = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...current, ...params })) if (v) q.set(k, v);
    return `/student/jobs?${q.toString()}`;
  };

  const tabs = <ListTabs basePath="/student/jobs" current={current} picked={tab} counts={res.counts} matching={res.matching} />;

  return (
    <>
      <PageHeader
        title="Explore jobs"
        compact
        tabs={tabs}
        description={recommended || eligible ? `${roles} ${recommended ? "picked for you" : "you're eligible for"}${filtered ? ", matching your filters" : ""}` : searching || filtered ? `${roles} matching your ${searching ? "search" : "filters"}` : roles}
      />
      {!actor!.phoneVerified && <VerifyMobile />}
      {res.matching && !res.hasPreferences && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-primary px-6 py-5 text-sm text-primary-foreground">
          <span className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-teal"><Sparkles className="h-5 w-5" /></span> Tell us the role, location, skills and salary you want, and we&apos;ll show the jobs that fit you first.</span>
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
          <JobTiles jobs={res.items} mine={mine} studentId={actor!.studentId!} />
          {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/student/jobs" /></div>}
        </>
      )}
    </>
  );
}
