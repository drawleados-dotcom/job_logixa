import type { ModerationStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ModerationButtons } from "./moderate";
import { formatDate } from "@/lib/utils";

const PAGE = 30;
export default async function JobModeration({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const where: Prisma.JobWhereInput = { ...(sp.moderation ? { moderationStatus: sp.moderation as ModerationStatus } : {}), ...(sp.status ? { status: sp.status as never } : {}), ...(sp.q ? { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { org: { name: { contains: sp.q, mode: "insensitive" } } }] } : {}) };
  const [jobs, total] = await Promise.all([db.job.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { org: { select: { name: true } }, _count: { select: { applications: true } } } }), db.job.count({ where })]);
  return (
    <>
      <PageHeader title="Job moderation" description="Flag or remove postings that violate policy. Removed jobs are paused and cannot be republished." />
      <FilterBar action="/admin/jobs"><FilterInput label="Search" name="q" defaultValue={sp.q} /><FilterSelect label="Moderation" name="moderation" defaultValue={sp.moderation} options={["APPROVED", "FLAGGED", "REMOVED"].map((v) => ({ value: v, label: v.toLowerCase() }))} /><FilterSelect label="Status" name="status" defaultValue={sp.status} options={["DRAFT", "PUBLISHED", "PAUSED", "CLOSED"].map((v) => ({ value: v, label: v.toLowerCase() }))} /></FilterBar>
      <Card><Table><THead><TR><TH>Job</TH><TH>Company</TH><TH>Status</TH><TH>Moderation</TH><TH>Applications</TH><TH>Created</TH><TH></TH></TR></THead>
        <TBody>{jobs.map((j) => <TR key={j.id}><TD className="font-medium">{j.title}<div className="max-w-xs truncate text-xs text-muted-foreground">{j.description}</div></TD><TD>{j.org.name}</TD><TD><StatusBadge status={j.status} /></TD><TD><StatusBadge status={j.moderationStatus} />{j.moderationNote && <div className="text-xs text-muted-foreground">{j.moderationNote}</div>}</TD><TD>{j._count.applications}</TD><TD>{formatDate(j.createdAt)}</TD><TD><ModerationButtons id={j.id} status={j.moderationStatus} /></TD></TR>)}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/jobs" /></Card>
    </>
  );
}
