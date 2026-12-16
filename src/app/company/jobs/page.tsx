import Link from "next/link";
import type { JobStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDate, humanize } from "@/lib/utils";
import { Briefcase, Plus } from "lucide-react";

const PAGE = 20;
export default async function CompanyJobs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const page = pageParam(sp.page);
  const where: Prisma.JobWhereInput = { orgId: actor!.org!.id, ...(sp.status ? { status: sp.status as JobStatus } : { status: { not: "ARCHIVED" } }), ...(sp.q ? { title: { contains: sp.q, mode: "insensitive" } } : {}), ...(sp.type ? { employmentType: sp.type as never } : {}) };
  const [jobs, total] = await Promise.all([
    db.job.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { _count: { select: { applications: true } }, drive: { select: { title: true } } } }),
    db.job.count({ where }),
  ]);
  return (
    <>
      <PageHeader title="Jobs" description="Create, publish and manage your openings." actions={<Button asChild><Link href="/company/jobs/new"><Plus /> New job</Link></Button>} />
      <FilterBar action="/company/jobs">
        <FilterInput label="Search" name="q" defaultValue={sp.q} />
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={["DRAFT", "PENDING_APPROVAL", "PUBLISHED", "PAUSED", "CLOSED", "ARCHIVED"].map((v) => ({ value: v, label: humanize(v) }))} allLabel="All (except archived)" />
        <FilterSelect label="Type" name="type" defaultValue={sp.type} options={["FULL_TIME", "INTERNSHIP", "PART_TIME", "CONTRACT"].map((v) => ({ value: v, label: humanize(v) }))} />
      </FilterBar>
      {total === 0 ? <EmptyState icon={Briefcase} title="No jobs yet" description="Create your first job posting to start receiving applications." action={<Button asChild><Link href="/company/jobs/new">Create job</Link></Button>} /> : (
        <Card>
          {/* Phones: one row per job instead of a six-column table. */}
          <ul className="divide-y divide-border/70 md:hidden">
            {jobs.map((j) => (
              <li key={j.id} className="relative p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/company/jobs/${j.id}`} className="block font-semibold after:absolute after:inset-0 hover:text-primary">{j.title}</Link>
                    <p className="truncate text-xs text-muted-foreground">{[j.location, humanize(j.employmentType), j.drive?.title].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1"><StatusBadge status={j.status} />{j.moderationStatus !== "APPROVED" && <StatusBadge status={j.moderationStatus} />}</div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <Link className="relative z-10 font-medium text-primary hover:underline" href={`/company/candidates?jobId=${j.id}`}>{j._count.applications} application{j._count.applications === 1 ? "" : "s"}</Link>
                  <span>Deadline {formatDate(j.deadline)}</span>
                  <span>Updated {formatDate(j.updatedAt)}</span>
                </div>
              </li>
            ))}
          </ul>
          {/* The title link is stretched over its row, so a click anywhere opens the job; the applications count stays its own link. */}
          <Table className="max-md:hidden">
            <THead><TR><TH>Title</TH><TH>Status</TH><TH>Type</TH><TH>Applications</TH><TH>Deadline</TH><TH>Updated</TH></TR></THead>
            <TBody>
              {jobs.map((j) => (
                <TR key={j.id} className="relative">
                  <TD><Link href={`/company/jobs/${j.id}`} className="font-medium after:absolute after:inset-0 hover:text-primary">{j.title}</Link><div className="text-xs text-muted-foreground">{j.location}{j.drive && ` · ${j.drive.title}`}</div></TD>
                  <TD><div className="flex gap-1"><StatusBadge status={j.status} />{j.moderationStatus !== "APPROVED" && <StatusBadge status={j.moderationStatus} />}</div></TD>
                  <TD>{humanize(j.employmentType)}</TD>
                  <TD><Link className="relative z-10 text-primary hover:underline" href={`/company/candidates?jobId=${j.id}`}>{j._count.applications}</Link></TD>
                  <TD>{formatDate(j.deadline)}</TD>
                  <TD className="text-muted-foreground">{formatDate(j.updatedAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/company/jobs" />
        </Card>
      )}
    </>
  );
}
