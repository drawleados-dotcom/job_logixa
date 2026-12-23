import Link from "next/link";
import { Briefcase, CalendarDays, CircleCheck, CircleX, Download, Layers, Search, Undo2 } from "lucide-react";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { JOB_PAGE_SIZE, searchJobs } from "@/lib/services/jobs";
import type { Actor } from "@/lib/auth/actor";
import { PageHeader, Pagination, StatusBadge, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { cn, formatDate, initials } from "@/lib/utils";
import { JobFilters } from "../jobs/job-filters";
import { ListTabs } from "../jobs/list-tabs";
import { JobTiles, SLEEVE } from "../jobs/job-tiles";

const FILTERS = ["stipendMin", "mode", "experience"];

/**
 * Finding internships, with the Explore jobs tabs for internships only: Recommended for you (the eligible ones
 * that match the student's skills), Open internships (every one, marked when they aren't eligible; a keyword or city
 * search lists here), and their internship applications under Applied, Withdrawn and Not selected.
 */
async function findInternships(sp: Record<string, string | undefined>, actor: Actor | null) {
  const searching = !!(sp.q || sp.location);
  const res = await searchJobs(actor, { ...sp, type: "INTERNSHIP", view: sp.view ?? (searching ? "all" : "recommended") });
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
      {res.items.length === 0 ? empty : <JobTiles jobs={res.items} mine={mine} bySkills={res.view === "recommended" && !!res.basis.from} studentId={actor!.studentId!} />}
      {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={current} basePath="/student/internships" /></div>}
    </section>
  );
  return { tabs, description, body };
}

export default async function StudentInternships({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requirePortal("STUDENT");
  const sp = await searchParams;
  const [items, find] = await Promise.all([
    db.internshipPlacement.findMany({
      where: { studentId: actor!.studentId! },
      include: { college: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
    findInternships(sp, actor),
  ]);
  const certs = await Promise.all(items.map((i) => (i.certificateKey ? privateUrl(i.certificateKey, `internship-certificate-${i.id}.pdf`) : null)));

  return (
    <>
      <PageHeader title="Internships" bold compact tabs={find.tabs} description={find.description} />
      {/* The internships the student was hired for are further down. */}
      {items.length > 0 && <Button asChild variant="outline" size="sm" className="mb-4"><Link href="#yours"><Layers /> Your internships ({items.length})</Link></Button>}
      {find.body}
      {items.length > 0 && (
        <section id="yours" aria-labelledby="yours-title" className="scroll-mt-24 border-t pt-8">
          <h2 id="yours-title" className="font-display text-2xl font-medium tracking-tight">Your internships</h2>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">Internships you&apos;ve been hired for or that your college recorded.</p>
          <div className="space-y-5">
            {items.map((i, idx) => (
              <article key={i.id} className="panel overflow-hidden">
                {/* A header band in the job tiles' light brand gradient, pale navy to pale teal. */}
                <div className={cn("flex items-start gap-4 px-4 py-4 text-primary sm:px-6", SLEEVE)}>
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-base font-bold text-primary">{initials(i.companyName)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-semibold tracking-tight">{i.companyName}</h3>
                      <StatusBadge status={i.status} className="bg-white" />
                    </div>
                    {i.college && <p className="text-sm text-primary/70">Tracked by {i.college.name}</p>}
                  </div>
                </div>
                <div className="p-4 sm:p-6">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {([
                      ["Job title", i.title, Briefcase],
                      ["Start date", formatDate(i.startDate), CalendarDays],
                      ["End date", formatDate(i.endDate), CalendarDays],
                    ] as const).map(([label, value, Icon]) => (
                      <div key={label} className="rounded-2xl bg-muted px-4 py-3">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-3.5 w-3.5" />{label}</div>
                        <div className="mt-1 truncate text-sm font-medium">{value}</div>
                      </div>
                    ))}
                  </div>
                  {certs[idx] && <div className="mt-5"><Button asChild variant="accent"><a href={certs[idx]!}><Download /> Completion certificate</a></Button></div>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
