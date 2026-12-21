import Link from "next/link";
import type { JobStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader, StatusBadge, EmptyState, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDate, humanize } from "@/lib/utils";
import { closingSoonWhere, jobBadge } from "@/lib/job-status";
import { RECRUITER_ROLES } from "@/lib/permissions";
import { StatTile } from "@/components/app/employer-dashboard";
import { Briefcase, CalendarClock, FilePen, Pencil, Plus, Users } from "lucide-react";

const PAGE = 20;
export default async function CompanyJobs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await requirePortal("COMPANY");
  const page = pageParam(sp.page);
  const orgId = actor!.org!.id;
  const now = new Date();
  const canManage = RECRUITER_ROLES.includes(actor!.memberRole!);
  const where: Prisma.JobWhereInput = {
    orgId,
    ...(sp.status === "CLOSING_SOON" ? closingSoonWhere(now) : sp.status ? { status: sp.status as JobStatus } : { status: { not: "ARCHIVED" } }),
    ...(sp.q ? { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { department: { contains: sp.q, mode: "insensitive" } }] } : {}),
    ...(sp.type ? { employmentType: sp.type as never } : {}),
  };
  const [active, drafts, applications, closingSoon, jobs, total] = await Promise.all([
    db.job.count({ where: { orgId, status: "PUBLISHED" } }),
    db.job.count({ where: { orgId, status: "DRAFT" } }),
    db.application.count({ where: { job: { orgId } } }),
    db.job.count({ where: { orgId, ...closingSoonWhere(now) } }),
    db.job.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { _count: { select: { applications: true } }, drive: { select: { title: true } } } }),
    db.job.count({ where }),
  ]);
  return (
    <>
      <PageHeader title="Jobs & internships" description="Create, publish and manage your openings." actions={canManage ? <Button asChild><Link href="/company/jobs/new"><Plus /> Post new job</Link></Button> : undefined} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Active Jobs" value={active} icon={Briefcase} href="/company/jobs?status=PUBLISHED" active={sp.status === "PUBLISHED"} />
        <StatTile label="Draft Jobs" value={drafts} icon={FilePen} href="/company/jobs?status=DRAFT" active={sp.status === "DRAFT"} />
        <StatTile label="Total Applications" value={applications} icon={Users} href="/company/candidates" />
        <StatTile label="Closing Soon" value={closingSoon} icon={CalendarClock} href="/company/jobs?status=CLOSING_SOON" active={sp.status === "CLOSING_SOON"} />
      </div>
      <FilterBar action="/company/jobs">
        <FilterInput label="Search" name="q" defaultValue={sp.q} placeholder="Job title or department" />
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={["PUBLISHED", "CLOSING_SOON", "DRAFT", "PENDING_APPROVAL", "PAUSED", "CLOSED", "ARCHIVED"].map((v) => ({ value: v, label: v === "PUBLISHED" ? "Active" : humanize(v) }))} allLabel="All (except archived)" />
        <FilterSelect label="Type" name="type" defaultValue={sp.type} options={["FULL_TIME", "INTERNSHIP", "PART_TIME", "CONTRACT"].map((v) => ({ value: v, label: humanize(v) }))} />
      </FilterBar>
      {total === 0 ? (sp.q || sp.status || sp.type
        ? <EmptyState icon={Briefcase} title="No jobs match" description="Change or reset the filters to see other jobs." />
        : <EmptyState icon={Briefcase} title="No jobs yet" description="Create your first job posting to start receiving applications." action={canManage ? <Button asChild><Link href="/company/jobs/new">Post new job</Link></Button> : undefined} />) : (
        <Card>
          {/* Phones: one row per job instead of a six-column table. */}
          <ul className="divide-y divide-border/70 md:hidden">
            {jobs.map((j) => (
              <li key={j.id} className="relative p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/company/jobs/${j.id}`} className="block font-semibold after:absolute after:inset-0 hover:text-primary">{j.title}</Link>
                    <p className="truncate text-xs text-muted-foreground">{[j.department, j.location, humanize(j.employmentType), j.drive?.title].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1"><StatusBadge {...jobBadge(j, now)} />{j.moderationStatus !== "APPROVED" && <StatusBadge status={j.moderationStatus} />}</div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <Link className="relative z-10 font-medium text-primary hover:underline" href={`/company/candidates?jobId=${j.id}`}>{j._count.applications} application{j._count.applications === 1 ? "" : "s"}</Link>
                  <span>Deadline {formatDate(j.deadline)}</span>
                  <span>Updated {formatDate(j.updatedAt)}</span>
                  {canManage && !["CLOSED", "ARCHIVED"].includes(j.status) && <Link className="relative z-10 font-medium text-primary hover:underline" href={`/company/jobs/${j.id}/edit`} aria-label={`Edit ${j.title}`}>Edit</Link>}
                </div>
              </li>
            ))}
          </ul>
          {/* The title link is stretched over its row, so a click anywhere opens the job; the applications count stays its own link. */}
          <Table className="max-md:hidden">
            <THead><TR><TH>Title</TH><TH>Department</TH><TH>Status</TH><TH>Type</TH><TH>Applications</TH><TH>Deadline</TH><TH>Updated</TH><TH><span className="sr-only">Edit</span></TH></TR></THead>
            <TBody>
              {jobs.map((j) => (
                <TR key={j.id} className="relative">
                  <TD><Link href={`/company/jobs/${j.id}`} className="font-medium after:absolute after:inset-0 hover:text-primary">{j.title}</Link><div className="text-xs text-muted-foreground">{j.location}{j.drive && ` · ${j.drive.title}`}</div></TD>
                  <TD>{j.department || "—"}</TD>
                  <TD><div className="flex gap-1"><StatusBadge {...jobBadge(j, now)} />{j.moderationStatus !== "APPROVED" && <StatusBadge status={j.moderationStatus} />}</div></TD>
                  <TD>{humanize(j.employmentType)}</TD>
                  <TD><Link className="relative z-10 text-primary hover:underline" href={`/company/candidates?jobId=${j.id}`}>{j._count.applications}</Link></TD>
                  <TD>{formatDate(j.deadline)}</TD>
                  <TD className="text-muted-foreground">{formatDate(j.updatedAt)}</TD>
                  <TD>{canManage && !["CLOSED", "ARCHIVED"].includes(j.status) && <Button asChild size="sm" variant="outline" className="relative z-10"><Link href={`/company/jobs/${j.id}/edit`} aria-label={`Edit ${j.title}`}><Pencil /> Edit</Link></Button>}</TD>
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
