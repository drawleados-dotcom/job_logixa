import Link from "next/link";
import { Award, Briefcase, CalendarDays, Download, Layers, Search } from "lucide-react";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { JOB_PAGE_SIZE, searchJobs } from "@/lib/services/jobs";
import type { Actor } from "@/lib/auth/actor";
import { PageHeader, Pagination, StatusBadge, EmptyState, KpiCard } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { formatDate, initials } from "@/lib/utils";
import { JobFilters } from "../jobs/job-filters";
import { JobTiles } from "../jobs/job-tiles";

const FILTERS = ["stipendMin", "mode", "experience"];

/** Like Find Jobs: opens on the internships the student is eligible for; a search lists them all. */
async function FindInternships({ sp, actor }: { sp: Record<string, string | undefined>; actor: Actor | null }) {
  const searching = !!(sp.q || sp.location);
  const filtered = FILTERS.some((k) => sp[k]);
  const res = await searchJobs(actor, { ...sp, type: "INTERNSHIP", view: searching ? "all" : "eligible" });
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => !["page", "find"].includes(k) && typeof v === "string" && v)) as Record<string, string>;
  return (
    <section aria-label="Find internships" className="mb-8">
      <JobFilters internships current={current} view={res.view} />
      <p className="mb-4 text-sm text-muted-foreground">{res.total} open internship{res.total === 1 ? "" : "s"} {searching ? "matching your search" : `you're eligible for${filtered ? ", matching your filters" : ""}`}</p>
      {res.items.length === 0
        ? searching ? <EmptyState icon={Search} title="No internships match your search" description="Try another keyword or city." />
          : filtered ? <EmptyState icon={Search} title="No internships match these filters" description="Try another stipend, work mode or experience." />
          : <EmptyState icon={Search} title="No matching internships are available right now" description="Check back for new opportunities, or search by keyword or city to see every open internship." />
        : <JobTiles jobs={res.items} studentId={actor!.studentId!} />}
      {res.total > JOB_PAGE_SIZE && <div className="panel mt-5 overflow-hidden"><Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={current} basePath="/student/internships" /></div>}
    </section>
  );
}

export default async function StudentInternships({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await getActor();
  const sp = await searchParams;
  const items = await db.internshipPlacement.findMany({
    where: { studentId: actor!.studentId! },
    include: { college: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  const certs = await Promise.all(items.map((i) => (i.certificateKey ? privateUrl(i.certificateKey, `internship-certificate-${i.id}.pdf`) : null)));
  const ongoing = items.filter((i) => ["APPROVED", "ONGOING"].includes(i.status)).length;
  const completed = items.filter((i) => i.status === "COMPLETED").length;

  return (
    <>
      <PageHeader title="Internships" crumb={sp.q || sp.location ? "Search" : "For you"} description="Find and apply to internships, and follow the ones you've been hired for."
        actions={items.length > 0 && <Button asChild variant="outline"><Link href="#yours"><Layers /> Your internships ({items.length})</Link></Button>} />
      <FindInternships sp={sp} actor={actor} />
      {items.length > 0 && (
        <section id="yours" aria-labelledby="yours-title" className="scroll-mt-24 border-t pt-8">
          <h2 id="yours-title" className="font-display text-2xl font-medium tracking-tight">Your internships</h2>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">Internships you&apos;ve been hired for or that your college recorded.</p>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <KpiCard label="Internships" value={items.length} icon={Layers} />
            <KpiCard label="In progress" value={ongoing} icon={CalendarDays} tone="warning" />
            <KpiCard label="Completed" value={completed} icon={Award} tone="success" />
          </div>
          <div className="space-y-5">
            {items.map((i, idx) => (
              <article key={i.id} className="panel overflow-hidden">
                {/* A navy header band with a light brand gradient, like the job tiles. */}
                <div className="flex items-start gap-4 bg-gradient-to-r from-primary from-45% via-brand-blue via-80% to-brand-teal px-4 py-4 text-primary-foreground sm:px-6">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-base font-bold text-primary">{initials(i.companyName)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-semibold tracking-tight">{i.companyName}</h3>
                      <StatusBadge status={i.status} className="bg-white" />
                    </div>
                    {i.college && <p className="text-sm text-primary-foreground/70">Tracked by {i.college.name}</p>}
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
