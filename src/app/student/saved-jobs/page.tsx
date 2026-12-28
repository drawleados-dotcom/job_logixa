import Link from "next/link";
import { Bookmark, Briefcase, FolderKanban, GraduationCap, Layers, Search } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { JOB_PAGE_SIZE, listSavedJobTiles, SAVED_KINDS, type SavedKind } from "@/lib/services/jobs";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { JobTiles } from "../jobs/job-tiles";
import { SavedFilters } from "./filters";

const PATH = "/student/saved-jobs";
/** The cards above the list: each one shows its own kind when clicked, and everything when clicked again. */
const KINDS = {
  jobs: { label: "Jobs", icon: Briefcase, tone: "bg-primary/[0.07] text-primary", ring: "ring-primary", none: "No saved jobs", more: { href: "/student/jobs", label: "Explore jobs" } },
  internships: { label: "Internships", icon: Layers, tone: "bg-brand-teal/[0.12] text-brand-teal", ring: "ring-brand-teal", none: "No saved internships", more: { href: "/student/internships", label: "Explore internships" } },
  trainings: { label: "Trainings", icon: GraduationCap, tone: "bg-warning/[0.14] text-warning", ring: "ring-warning", none: "Trainings are coming soon", more: null },
  projects: { label: "Live Projects", icon: FolderKanban, tone: "bg-success/[0.12] text-success", ring: "ring-success", none: "Live projects are coming soon", more: null },
};

export default async function SavedJobsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const current = Object.fromEntries(["kind", "q", "location", "type"].flatMap((k) => (typeof sp[k] === "string" && sp[k] ? [[k, sp[k]]] : []))) as Record<string, string>;
  if (!SAVED_KINDS.includes(current.kind as SavedKind)) delete current.kind;
  const kind = current.kind as SavedKind | undefined;
  const actor = await requirePortal("STUDENT");
  const { saved, total, page, counts, items, locations, types } = await listSavedJobTiles(actor, { ...current, kind, page: Number(sp.page) || 1 });
  const { kind: _kind, ...filters } = current;
  const filtered = Object.keys(filters).length > 0;
  const href = (params: Record<string, string>) => { const q = new URLSearchParams(params); return q.size ? `${PATH}?${q}` : PATH; };
  // Nothing of this kind is saved at all, rather than nothing matching the search.
  const soon = kind && !KINDS[kind].more;
  const more = kind ? KINDS[kind].more : KINDS.jobs.more;

  return (
    <>
      <PageHeader title="Saved jobs" compact description={saved ? `${saved} saved, most recent first` : "Jobs you bookmark show up here."} />
      <nav aria-label="Saved by kind" className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {SAVED_KINDS.map((k) => {
          const { label, icon: Icon, tone, ring } = KINDS[k], on = kind === k;
          return (
            <Link key={k} href={href(on ? filters : { ...filters, kind: k })} scroll={false} aria-current={on ? "true" : undefined}
              className={cn("panel flex flex-col p-5 transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", on && `ring-2 ${ring}`)}>
              <span className="flex items-center gap-2.5">
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", tone)}><Icon aria-hidden="true" className="h-4 w-4" /></span>
                <span className="truncate text-sm font-medium text-muted-foreground">{label}</span>
              </span>
              <span className="mt-4 font-display text-[2rem] font-medium leading-none tracking-tight tabular-nums">{counts[k]}</span>
              <span className={cn("mt-2 text-xs", on ? "font-medium text-foreground" : "text-muted-foreground")}>{on ? "Showing below · click to show all" : KINDS[k].more ? "Click to see them" : "Coming soon"}</span>
            </Link>
          );
        })}
      </nav>
      {saved > 0 && <SavedFilters current={current} locations={locations} types={types} total={total} />}

      {items.length > 0 ? (
        <>
          <JobTiles jobs={items} studentId={actor.studentId!} />
          {total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={page} pageSize={JOB_PAGE_SIZE} total={total} searchParams={current} basePath={PATH} /></div>}
        </>
      ) : filtered && !soon ? (
        <EmptyState icon={Search} title="No saved jobs match your search" description="Try another role, company, location or job type." action={<Button asChild variant="outline"><Link href={PATH}>Show all</Link></Button>} />
      ) : (
        <EmptyState icon={kind ? KINDS[kind].icon : Bookmark} title={kind ? KINDS[kind].none : "No saved jobs yet"}
          description={soon ? "You'll be able to save them here once they open." : "Save the ones that interest you and revisit them whenever you're ready to apply."}
          action={more ? <Button asChild><Link href={more.href}>{more.label}</Link></Button> : undefined} />
      )}
    </>
  );
}
