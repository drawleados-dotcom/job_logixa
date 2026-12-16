import Link from "next/link";
import { Award, CalendarDays, Download, Layers, MessageSquare, Search, Star, UserRound } from "lucide-react";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { privateUrl } from "@/lib/storage";
import { JOB_PAGE_SIZE, searchJobs } from "@/lib/services/jobs";
import type { Actor } from "@/lib/auth/actor";
import { PageHeader, Pagination, StatusBadge, EmptyState, KpiCard } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { HatchBar } from "@/components/ui/misc";
import { cn, formatDate, humanize, initials, timeAgo } from "@/lib/utils";
import { companyTile } from "@/components/site/job-card";
import { ProgressUpdate } from "@/components/forms/internship-update";
import { JobFilters } from "../jobs/job-filters";
import { JobTiles } from "../jobs/job-tiles";

const FILTERS = ["stipendMin", "mode", "experience"];

/** Like Find Jobs: opens on the internships the student is eligible for; a search lists them all. */
async function FindInternships({ sp, actor }: { sp: Record<string, string | undefined>; actor: Actor | null }) {
  const searching = !!(sp.q || sp.location);
  const filtered = FILTERS.some((k) => sp[k]);
  const res = await searchJobs(actor, { ...sp, type: "INTERNSHIP", view: searching ? "all" : "recommended" });
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => !["page", "find"].includes(k) && typeof v === "string" && v)) as Record<string, string>;
  return (
    <section aria-label="Find internships" className="mb-8">
      <JobFilters internships current={current} view={res.view} />
      <p className="mb-4 text-sm text-muted-foreground">{res.total} open internship{res.total === 1 ? "" : "s"} {searching ? "matching your search" : `you're eligible for${filtered ? ", matching your filters" : ""}`}</p>
      {res.items.length === 0
        ? searching ? <EmptyState icon={Search} title="No internships match your search" description="Try another keyword or city." />
          : filtered ? <EmptyState icon={Search} title="No internships match these filters" description="Try another stipend, work mode or experience." />
          : <EmptyState icon={Search} title="No open internships you're eligible for right now" description="Search by keyword or city to see every open internship." />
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
    include: { updates: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 10 }, college: { select: { name: true } } },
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
          <p className="mb-5 mt-1 text-sm text-muted-foreground">Internships you&apos;ve been hired for or that your college recorded: progress, mentor feedback and your certificate.</p>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <KpiCard label="Internships" value={items.length} icon={Layers} />
            <KpiCard label="In progress" value={ongoing} icon={CalendarDays} tone="warning" />
            <KpiCard label="Completed" value={completed} icon={Award} tone="success" />
          </div>
          <div className="space-y-5">
            {items.map((i, idx) => (
              <article key={i.id} className="panel overflow-hidden">
                <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                  <div className="min-w-0">
                    <div className="flex items-start gap-4">
                      <span className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-base font-bold", companyTile(i.companyName))}>{initials(i.companyName)}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-xl font-semibold tracking-tight">{i.title}</h3>
                          <StatusBadge status={i.status} />
                        </div>
                        <p className="text-sm text-muted-foreground">{i.companyName}{i.college && ` · tracked by ${i.college.name}`}</p>
                      </div>
                    </div>
                    <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                      {([["Start", formatDate(i.startDate), CalendarDays], ["End", formatDate(i.endDate), CalendarDays], ["Mentor", i.mentorName ?? "—", UserRound], ["Completed", formatDate(i.completedAt), Award]] as const).map(([k, v, Icon]) => (
                        <div key={k} className="rounded-2xl bg-muted px-4 py-3">
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-3.5 w-3.5" />{k}</div>
                          <div className="mt-1 truncate text-sm font-medium">{v}</div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-5 flex items-center gap-4">
                      <HatchBar value={i.progress} tone={i.progress >= 100 ? "teal" : "navy"} className="flex-1" label={`${i.progress}% complete`} />
                      <div className="w-24 text-right leading-tight"><div className="font-display text-2xl font-semibold tabular-nums">{i.progress}%</div><div className="text-[11px] text-muted-foreground">Complete</div></div>
                    </div>
                    {(certs[idx] || ["APPROVED", "ONGOING"].includes(i.status)) && (
                      <div className="mt-5 space-y-4">
                        {certs[idx] && <Button asChild variant="accent"><a href={certs[idx]!}><Download /> Completion certificate</a></Button>}
                        {["APPROVED", "ONGOING"].includes(i.status) && <ProgressUpdate id={i.id} kinds={["PROGRESS", "NOTE"]} />}
                      </div>
                    )}
                  </div>
                  <aside className="rounded-3xl bg-muted/70 p-5">
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold"><MessageSquare className="h-4 w-4 text-brand-teal" /> Updates</h4>
                    {i.updates.length === 0 ? <p className="text-sm text-muted-foreground">No updates yet. Progress notes and mentor feedback appear here.</p> : (
                      <ol className="relative space-y-4 border-l border-border pl-5">
                        {i.updates.map((u) => (
                          <li key={u.id} className="relative">
                            <span aria-hidden="true" className="absolute -left-[1.6rem] top-1 h-3 w-3 rounded-full border-2 border-card bg-brand-teal" />
                            <div className="text-xs text-muted-foreground"><span className="font-medium text-foreground">{u.author?.name ?? "System"}</span> · {humanize(u.kind).toLowerCase()} · {timeAgo(u.createdAt)}</div>
                            <p className="mt-0.5 text-sm">{u.body}{u.progress != null && <span className="text-muted-foreground"> ({u.progress}%)</span>}</p>
                            {u.rating && <div className="mt-0.5 flex gap-0.5 text-warning">{Array.from({ length: u.rating }, (_, k) => <Star key={k} className="h-3.5 w-3.5 fill-current" />)}</div>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </aside>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
