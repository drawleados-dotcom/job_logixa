import type { ModerationStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ModerationButtons, ReviewButtons } from "./moderate";
import Link from "next/link";
import { getSetting } from "@/lib/services/settings";
import { formatDate } from "@/lib/utils";

const PAGE = 30;
export default async function JobModeration({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const where: Prisma.JobWhereInput = { ...(sp.moderation ? { moderationStatus: sp.moderation as ModerationStatus } : {}), ...(sp.status ? { status: sp.status as never } : {}), ...(sp.q ? { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { org: { name: { contains: sp.q, mode: "insensitive" } } }] } : {}) };
  const [jobs, total, pending, approvalOn] = await Promise.all([
    db.job.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { org: { select: { name: true } }, _count: { select: { applications: true } } } }),
    db.job.count({ where }),
    db.job.findMany({ where: { status: "PENDING_APPROVAL" }, orderBy: { submittedAt: "asc" }, include: { org: { select: { name: true, status: true } } }, take: 50 }),
    getSetting("requireJobApproval"),
  ]);
  return (
    <>
      <PageHeader title="Jobs: approval & moderation" description="Approve submitted postings, and flag or remove postings that violate policy. Removed jobs are paused and cannot be republished." />
      <Card className="mb-6 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-semibold">Awaiting approval ({pending.length})</h2><p className="text-xs text-muted-foreground">Job approval is <b>{approvalOn ? "required" : "off"}</b> for new postings · change it in System settings.</p></div>
        </div>
        {pending.length === 0 ? <p className="text-sm text-muted-foreground">No jobs are waiting for review.</p> : (
          <Table><THead><TR><TH>Job</TH><TH>Company</TH><TH>Submitted</TH><TH></TH></TR></THead>
            <TBody>{pending.map((j) => <TR key={j.id}><TD className="font-medium"><Link href={`/admin/jobs/${j.id}`} className="hover:text-primary">{j.title}</Link><div className="max-w-md truncate text-xs text-muted-foreground">{j.location} · {j.description}</div></TD><TD>{j.org.name}{j.org.status !== "VERIFIED" && <div className="text-xs text-warning">Employer not verified</div>}</TD><TD>{formatDate(j.submittedAt)}</TD><TD><div className="flex items-center gap-2"><Link className="text-sm text-primary hover:underline" href={`/admin/jobs/${j.id}`}>Review</Link><ReviewButtons id={j.id} /></div></TD></TR>)}</TBody>
          </Table>
        )}
      </Card>
      <FilterBar action="/admin/jobs"><FilterInput label="Search" name="q" defaultValue={sp.q} /><FilterSelect label="Moderation" name="moderation" defaultValue={sp.moderation} options={["APPROVED", "FLAGGED", "REMOVED"].map((v) => ({ value: v, label: v.toLowerCase() }))} /><FilterSelect label="Status" name="status" defaultValue={sp.status} options={["DRAFT", "PENDING_APPROVAL", "PUBLISHED", "PAUSED", "CLOSED", "ARCHIVED"].map((v) => ({ value: v, label: v.toLowerCase().replace("_", " ") }))} /></FilterBar>
      <Card><Table><THead><TR><TH>Job</TH><TH>Company</TH><TH>Status</TH><TH>Moderation</TH><TH>Applications</TH><TH>Created</TH><TH></TH></TR></THead>
        <TBody>{jobs.map((j) => <TR key={j.id}><TD className="font-medium">{j.title}<div className="max-w-xs truncate text-xs text-muted-foreground">{j.description}</div></TD><TD>{j.org.name}</TD><TD><StatusBadge status={j.status} /></TD><TD><StatusBadge status={j.moderationStatus} />{j.moderationNote && <div className="text-xs text-muted-foreground">{j.moderationNote}</div>}</TD><TD>{j._count.applications}</TD><TD>{formatDate(j.createdAt)}</TD><TD><ModerationButtons id={j.id} status={j.moderationStatus} /></TD></TR>)}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/jobs" /></Card>
    </>
  );
}
