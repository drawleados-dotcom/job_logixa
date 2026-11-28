import type { ApplicationStage, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { STAGE_LABEL, PIPELINE, SIDE_STAGES } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

const PAGE = 40;
export default async function AdminApplications({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const where: Prisma.ApplicationWhereInput = { ...(sp.stage ? { stage: sp.stage as ApplicationStage } : {}), ...(sp.q ? { OR: [{ job: { org: { name: { contains: sp.q, mode: "insensitive" } } } }, { student: { user: { name: { contains: sp.q, mode: "insensitive" } } } }] } : {}) };
  const [apps, total] = await Promise.all([db.application.findMany({ where, orderBy: { appliedAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { job: { select: { title: true, org: { select: { name: true } } } }, student: { select: { user: { select: { name: true } } } } } }), db.application.count({ where })]);
  return (
    <>
      <PageHeader title="Application monitoring" description={`${total} applications across the platform (read-only)`} />
      <FilterBar action="/admin/applications"><FilterInput label="Company or candidate" name="q" defaultValue={sp.q} /><FilterSelect label="Stage" name="stage" defaultValue={sp.stage} options={[...PIPELINE, ...SIDE_STAGES].map((s) => ({ value: s, label: STAGE_LABEL[s] }))} /></FilterBar>
      <Card><Table><THead><TR><TH>Candidate</TH><TH>Job</TH><TH>Company</TH><TH>Stage</TH><TH>Source</TH><TH>Applied</TH></TR></THead>
        <TBody>{apps.map((a) => <TR key={a.id}><TD>{a.student.user.name}</TD><TD>{a.job.title}</TD><TD>{a.job.org.name}</TD><TD><StatusBadge status={a.stage} /></TD><TD>{a.source.toLowerCase().replace("_", " ")}</TD><TD>{formatDate(a.appliedAt)}</TD></TR>)}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/applications" /></Card>
    </>
  );
}
