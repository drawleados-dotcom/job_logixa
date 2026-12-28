import Link from "next/link";
import { Bookmark, Search } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { listSavedJobs, SAVED_JOBS_PAGE_SIZE, SAVED_KINDS, type SavedKind } from "@/lib/services/saved-jobs";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { QueryForm } from "@/components/app/in-page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { closesIn } from "../jobs/job-text";
import { RemoveSavedJob } from "./remove-button";
import { SortSaved } from "./sort";

const KIND: Record<SavedKind, { label: string; tag: string; empty: string; browse?: { href: string; label: string } }> = {
  job: { label: "Jobs", tag: "JOB", empty: "Save jobs that interest you and revisit them whenever you're ready to apply.", browse: { href: "/student/jobs", label: "Explore jobs" } },
  internship: { label: "Internships", tag: "INTERNSHIP", empty: "Save internships that interest you and revisit them whenever you're ready to apply.", browse: { href: "/student/internships", label: "Explore internships" } },
  training: { label: "Trainings", tag: "TRAINING", empty: "Trainings are coming soon. The ones you save will show up here." },
  "live-project": { label: "Live Projects", tag: "LIVE PROJECT", empty: "Live projects are coming soon. The ones you save will show up here." },
};

type Item = Awaited<ReturnType<typeof listSavedJobs>>["items"][number];

function SavedRow({ item: j }: { item: Item }) {
  const page = `/student/${j.kind === "internship" ? "internships" : "jobs"}/${j.jobId}`;
  const action = j.applicationId ? { href: `/student/applications/${j.applicationId}`, label: "View Application" }
    : !j.open ? null // its page is no longer there
    : j.kind === "job" && j.eligible ? { href: `${page}?apply=1`, label: "Apply Now" }
    : { href: page, label: "View Role" };
  return (
    <li className="panel grid gap-x-6 gap-y-4 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <h2 className="break-words text-xl font-semibold leading-snug text-primary">{j.open ? <Link href={page} className="hover:underline">{j.title}</Link> : j.title}</h2>
        <p className="mt-1 break-words text-sm text-muted-foreground">{j.company} | {KIND[j.kind].tag}</p>
        {j.open && (!j.eligible && !j.applicationId
          ? <span className="mt-3 inline-block rounded-full bg-destructive/10 px-3.5 py-1.5 text-sm font-semibold text-destructive">Not eligible</span>
          : j.fit != null && <span className="mt-3 inline-block rounded-full bg-brand-teal/[0.12] px-3.5 py-1.5 text-sm font-semibold text-brand-teal">{j.fit}% fit</span>)}
      </div>
      <div className="flex min-w-0 flex-col justify-between gap-4">
        <p className={cn("font-semibold", j.open ? "text-warning" : "text-destructive")}>{j.open ? closesIn(j.deadline) ?? "Open now" : "No longer accepting applications"}</p>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
          <RemoveSavedJob jobId={j.jobId} title={j.title} />
          {action && <Button asChild className="rounded-xl sm:w-44"><Link href={action.href} aria-label={`${action.label}: ${j.title}`}>{action.label}</Link></Button>}
        </div>
      </div>
    </li>
  );
}

/** Everything the student saved: how many of each kind, then the list by kind, search and order. */
export default async function SavedOpportunitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requirePortal("STUDENT");
  const raw = await searchParams;
  const param = (k: string) => { const v = raw[k]; return typeof v === "string" ? v.trim() : ""; };
  const kind = SAVED_KINDS.find((k) => k === param("type"));
  const q = param("q"), sort = param("sort") === "recent" ? "recent" : "deadline";
  const { total, page, items, collection, found } = await listSavedJobs(actor, { page: Number(param("page")) || 1, kind, q, sort });
  const current: Record<string, string> = { ...(kind && { type: kind }), ...(q && { q }), ...(sort === "recent" && { sort }) };
  const link = (changes: Record<string, string>) => {
    const query = new URLSearchParams(Object.entries({ ...current, ...changes }).filter(([, v]) => v)).toString();
    return `/student/saved-jobs${query ? `?${query}` : ""}`;
  };
  const tabs = [{ type: "", label: "All", count: found.all }, ...SAVED_KINDS.map((k) => ({ type: k as string, label: KIND[k].label, count: found[k] }))];
  const browse = kind ? KIND[kind].browse : KIND.job.browse;
  return (
    <>
      <PageHeader title="Saved Opportunities" bold compact description="Keep track of roles, courses and projects you want to revisit." />
      <section aria-labelledby="collection-title" className="panel mb-5 p-5 sm:p-6">
        <h2 id="collection-title" className="text-xl font-semibold text-primary">Your saved collection</h2>
        <dl className="mt-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {SAVED_KINDS.map((k) => (
            <div key={k} className="flex items-center justify-between gap-3 rounded-xl bg-muted px-4 py-2.5">
              <dt className="text-sm text-muted-foreground">{KIND[k].label}</dt>
              <dd className="text-xl font-semibold tabular-nums text-primary">{collection[k]}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-label="Filter saved opportunities" className="panel mb-5 p-5 sm:px-6">
        <nav aria-label="Kind of opportunity" className="flex flex-wrap gap-x-8 gap-y-2 lg:gap-x-14">
          {tabs.map((t) => {
            const on = t.type === (kind ?? "");
            return <Link key={t.label} href={link({ type: t.type })} scroll={false} aria-current={on ? "page" : undefined} className={cn("rounded py-1 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", on && "font-semibold text-primary")}>{t.label} ({t.count})</Link>;
          })}
        </nav>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <QueryForm action="/student/saved-jobs" role="search" className="relative w-full min-w-0 sm:max-w-2xl">
            {kind && <input type="hidden" name="type" value={kind} />}
            {sort === "recent" && <input type="hidden" name="sort" value={sort} />}
            <input type="search" name="q" defaultValue={q} aria-label="Search saved opportunities" placeholder="Search saved opportunities..." className="h-10 w-full rounded-xl bg-muted pl-4 pr-11 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/40" />
            <button type="submit" aria-label="Search" className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg"><Search aria-hidden="true" className="h-4 w-4" /></button>
          </QueryForm>
          <SortSaved current={current} sort={sort} />
        </div>
      </section>
      {items.length > 0 ? <ul className="space-y-4">{items.map((j) => <SavedRow key={j.jobId} item={j} />)}</ul>
        : q ? <EmptyState icon={Search} title="Nothing saved matches your search" description="Try another title, company, city or skill." action={<Button asChild variant="outline"><Link href={link({ q: "" })}>Clear search</Link></Button>} />
        : <EmptyState icon={Bookmark} title={kind ? `No saved ${KIND[kind].label.toLowerCase()} yet` : "Nothing saved yet"} description={kind ? KIND[kind].empty : "Save jobs and internships that interest you and revisit them whenever you're ready to apply."}
            action={browse && <Button asChild><Link href={browse.href}>{browse.label}</Link></Button>} />}
      {total > SAVED_JOBS_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={page} pageSize={SAVED_JOBS_PAGE_SIZE} total={total} searchParams={current} basePath="/student/saved-jobs" /></div>}
    </>
  );
}
