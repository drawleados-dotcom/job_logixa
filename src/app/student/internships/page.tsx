import Link from "next/link";
import { CircleCheck, CircleX, Search, Undo2 } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { JOB_PAGE_SIZE, searchJobs } from "@/lib/services/jobs";
import type { Actor } from "@/lib/auth/actor";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { JobFilters } from "../jobs/job-filters";
import { ListTabs } from "../jobs/list-tabs";
import { JobTiles } from "../jobs/job-tiles";
import { listParams } from "@/lib/list-params";

const FILTERS = ["stipendMin", "mode", "experience"];

/**
 * Finding internships, with the Explore jobs tabs for internships only: Recommended for you (the eligible ones
 * that match the student's skills), Open internships (every one, marked when they aren't eligible; a keyword or city
 * search lists here), and their internship applications under Applied, Withdrawn and Not selected.
 */
async function findInternships(sp: Record<string, string | undefined>, actor: Actor | null) {
  const searching = !!(sp.q || sp.location);
  const res = await searchJobs(actor, { ...sp, type: undefined, kind: "internships", view: sp.view ?? (searching ? "all" : "recommended") });
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => !["page", "find"].includes(k) && typeof v === "string" && v)) as Record<string, string>;
  // Recommended without skills or preferences falls back to all open internships, but its tab stays picked.
  // With Student–Job Matching switched off there is no Recommended tab.
  const tab = res.matching && (sp.view === "recommended" || (!sp.view && !searching)) ? "recommended" : res.view;
  const mine = res.view === "applied" || res.view === "rejected" || res.view === "withdrawn";
  const filtered = FILTERS.some((k) => sp[k]);
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  const description = mine
    ? `${n(res.total, res.view === "withdrawn" ? "withdrawn application" : "application")}${res.view === "rejected" ? " not selected" : ""}${filtered ? ", matching your filters" : ""}`
    : [n(res.total, "open internship"), searching ? "matching your search" : tab === "recommended" ? "picked for you" : res.view === "eligible" ? "you're eligible for" : ""].filter(Boolean).join(" ") + (filtered && !searching ? ", matching your filters" : "");
  const empty = searching ? <EmptyState icon={Search} title="No internships match your search" description="Try another keyword or city." />
    : filtered ? <EmptyState icon={Search} title="No internships match these filters" description="Try another stipend, work mode or experience." />
    : res.view === "applied" ? <EmptyState icon={CircleCheck} title="You haven't applied to any internships yet" description="Internships you apply to move here, with where each application stands." />
    : res.view === "rejected" ? <EmptyState icon={CircleX} title="No applications here" description="Internship applications that employers did not select are listed here." />
    : res.view === "withdrawn" ? <EmptyState icon={Undo2} title="No withdrawn applications" description="Internship applications you withdraw are listed here." />
    : tab === "recommended" ? <EmptyState icon={Search} title="No matching internships are available right now" description="Every open internship, including ones you aren't eligible for, is under Open internships."
        action={<Button asChild><Link href="/student/internships?view=all">View open internships</Link></Button>} />
    : <EmptyState icon={Search} title="No open internships right now" description="Check back for new opportunities." />;
  const tabs = <ListTabs internships basePath="/student/internships" current={current} picked={tab} counts={res.counts} matching={res.matching} />;
  const body = (
    <section aria-label="Find internships" className="mb-8">
      <JobFilters internships current={current} view={tab} />
      {res.items.length === 0 ? empty : <JobTiles jobs={res.items} mine={mine} studentId={actor!.studentId!} />}
      {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={current} basePath="/student/internships" /></div>}
    </section>
  );
  return { tabs, description, body };
}

export default async function StudentInternships({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requirePortal("STUDENT");
  const sp = await listParams(searchParams);
  const find = await findInternships(sp, actor);

  return (
    <>
      <PageHeader title="Internships" compact tabs={find.tabs} description={find.description} />
      {find.body}
    </>
  );
}
