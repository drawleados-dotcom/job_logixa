import { ApplicationStage, type Prisma } from "@prisma/client";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { STAGE_LABEL, PIPELINE, SIDE_STAGES } from "@/lib/constants";
import { delayedApplicationIds, mismatchReason, mismatchWhere } from "@/lib/services/admin-overview";
import { formatDate, plural } from "@/lib/utils";
import { listParams } from "@/lib/list-params";

const PAGE = 40;
const VIEWS = {
  delayed: { title: "Delayed applications", hint: "These candidates have waited longer in their stage than the employer's own time limit allows. The employer sees them under Bottlenecks in its portal.", where: async () => ({ id: { in: await delayedApplicationIds() } }) },
  mismatch: { title: "Status mismatches", hint: "The stage and the offer say different things. The employer corrects it by moving the candidate or updating the offer.", where: async () => mismatchWhere },
};
export default async function AdminApplications({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  const sp = await listParams(searchParams, { stage: ApplicationStage, view: VIEWS });
  const page = pageParam(sp.page);
  const view = VIEWS[sp.view as keyof typeof VIEWS];
  const rule: Prisma.ApplicationWhereInput = view ? await view.where() : {};
  const where: Prisma.ApplicationWhereInput = { AND: [rule], ...(sp.stage ? { stage: sp.stage as ApplicationStage } : {}), ...(sp.q ? { OR: [{ job: { org: { name: { contains: sp.q, mode: "insensitive" } } } }, { student: { user: { name: { contains: sp.q, mode: "insensitive" } } } }] } : {}) };
  const [apps, total] = await Promise.all([db.application.findMany({ where, orderBy: sp.view === "delayed" ? { stageChangedAt: "asc" } : { appliedAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { job: { select: { title: true, org: { select: { name: true } } } }, student: { select: { user: { select: { name: true } } } }, offer: { select: { status: true } } } }), db.application.count({ where })]);
  return (
    <>
      <PageHeader title={view?.title ?? "All applications"} back={{ href: "/admin/applications", label: "Applications & Offers" }} description={`${plural(total, "application")}${view ? `. ${view.hint}` : " across the platform (read-only)"}`} />
      <FilterBar action="/admin/applications/all">{view && <input type="hidden" name="view" value={sp.view} />}<FilterInput label="Company or candidate" name="q" defaultValue={sp.q} /><FilterSelect label="Stage" name="stage" defaultValue={sp.stage} options={[...PIPELINE, ...SIDE_STAGES].map((s) => ({ value: s, label: STAGE_LABEL[s] }))} /></FilterBar>
      <Card><Table><THead><TR><TH>Candidate</TH><TH>Job</TH><TH>Company</TH><TH>Stage</TH><TH>Source</TH><TH>Applied</TH>{view && <TH>{sp.view === "delayed" ? "In this stage since" : "What doesn't match"}</TH>}</TR></THead>
        <TBody>{apps.map((a) => <TR key={a.id}><TD>{a.student.user.name}</TD><TD>{a.job.title}</TD><TD>{a.job.org.name}</TD><TD><StatusBadge status={a.stage} /></TD><TD>{a.source.toLowerCase().replace("_", " ")}</TD><TD>{formatDate(a.appliedAt)}</TD>{view && <TD className="text-warning">{sp.view === "delayed" ? formatDate(a.stageChangedAt) : mismatchReason(a.stage, a.offer?.status)}</TD>}</TR>)}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/applications/all" /></Card>
    </>
  );
}
