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
import { SLEEVE } from "../jobs/job-tiles";
import { InternshipRows } from "./internship-rows";
import { InternshipSearch, SortInternships } from "./search";

/** The heading over each list. */
const HEADING: Record<string, string> = { recommended: "Recommended for you", eligible: "Internships you're eligible for", all: "Open internships", applied: "Applied internships", withdrawn: "Withdrawn applications", rejected: "Not selected" };

/**
 * Finding internships: the search, then one internship per row. The page opens on Recommended for you (the eligible
 * ones that match the student's skills) with the other open ones below, marked when they aren't eligible. A keyword
 * or city searches all open internships. The student's own applications are on My applications; links with
 * ?view=applied, withdrawn or rejected list them here too.
 */
async function findInternships(sp: Record<string, string | undefined>, actor: Actor | null) {
  const searching = !!(sp.q || sp.location);
  const query = { ...sp, type: "INTERNSHIP" };
  const res = await searchJobs(actor, { ...query, view: sp.view ?? (searching ? "all" : "recommended") });
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => !["page", "find"].includes(k) && typeof v === "string" && v)) as Record<string, string>;
  // Recommended without skills or preferences falls back to all open internships, under the same heading.
  // With Student–Job Matching switched off there are no recommended ones.
  const tab = res.matching && (sp.view === "recommended" || (!sp.view && !searching)) ? "recommended" : res.view;
  const mine = res.view === "applied" || res.view === "rejected" || res.view === "withdrawn";
  // The open ones that aren't recommended follow on the first page.
  const others = res.view === "recommended" && res.page === 1 && res.counts.all > res.total ? await searchJobs(actor, { ...query, view: "all", sort: undefined, page: undefined }) : null;
  const rest = others?.items.filter((j) => !res.items.some((r) => r.id === j.id)) ?? [];
  const filtered = searching || ["stipendMin", "mode", "experience"].some((k) => sp[k]);
  const empty = others ? <p className="panel px-5 py-4 text-sm text-muted-foreground sm:px-6">Nothing matches your skills closely {filtered ? "with this search" : "right now"}. Adding skills to your resume can bring up more. <Link href="/student/resumes" className="font-semibold text-brand-teal hover:underline">Update my resume</Link></p>
    : filtered ? <EmptyState icon={Search} title="No internships match your search" description="Try another keyword, city or work mode." />
    : res.view === "applied" ? <EmptyState icon={CircleCheck} title="You haven't applied to any internships yet" description="Internships you apply to move here, with where each application stands." />
    : res.view === "rejected" ? <EmptyState icon={CircleX} title="No applications here" description="Internship applications that employers did not select are listed here." />
    : res.view === "withdrawn" ? <EmptyState icon={Undo2} title="No withdrawn applications" description="Internship applications you withdraw are listed here." />
    : <EmptyState icon={Search} title="No open internships right now" description="Check back for new opportunities." />;
  // Only Recommended for you can be put in order of match: it is ranked by the rate its rows show.
  const best = res.view === "recommended";
  return (
    <section aria-label="Find internships" className="mb-10">
      <InternshipSearch current={current} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{HEADING[tab]}</h2>
        {!mine && res.total > 1 && <SortInternships current={current} view={tab} best={best} />}
      </div>
      {res.items.length === 0 ? empty : <InternshipRows jobs={res.items} mine={mine} />}
      {others && (
        <>
          <div className="mb-4 mt-8 flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{res.total ? "More open internships" : HEADING.all}</h2>
            {others.total > others.items.length && <Link href={`/student/internships?${new URLSearchParams({ ...current, view: "all" })}`} className="text-sm font-semibold text-primary hover:underline">See all {others.total}</Link>}
          </div>
          <InternshipRows jobs={rest} />
        </>
      )}
      {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={current} basePath="/student/internships" /></div>}
    </section>
  );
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
      <PageHeader title="Explore internships" bold compact description="Find internships that fit your skills, goals and availability." />
      {/* The internships the student was hired for are further down. */}
      {items.length > 0 && <Button asChild variant="outline" size="sm" className="mb-4"><Link href="#yours"><Layers /> Your internships ({items.length})</Link></Button>}
      {find}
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
