import { EmploymentType, JobStatus, ModerationStatus, type Prisma } from "@prisma/client";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ModerationButtons, ReviewButtons } from "../moderate";
import Link from "next/link";
import { getSetting } from "@/lib/services/settings";
import { expiredJobsWhere, jobQualityWhere } from "@/lib/services/admin-overview";
import { ActionButton } from "@/components/app/action-button";
import { archiveExpiredJobsAction } from "@/server/actions/admin";
import { formatDate, plural } from "@/lib/utils";
import { listParams } from "@/lib/list-params";

const PAGE = 30;
const VIEWS = {
  expired: { title: "Expired listings", hint: "Closed, or past their last date, with no candidate in progress. Archiving hides them from the employer's job list; applications are kept.", where: async () => expiredJobsWhere() },
  quality: { title: "Job quality", hint: "Flagged postings, and live jobs a company has posted more than once with the same title and place.", where: jobQualityWhere },
};
export default async function JobModeration({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  const sp = await listParams(searchParams, { type: EmploymentType, moderation: ModerationStatus, status: JobStatus, view: VIEWS });
  const page = pageParam(sp.page);
  const view = VIEWS[sp.view as keyof typeof VIEWS];
  const rule: Prisma.JobWhereInput = view ? await view.where() : {};
  const where: Prisma.JobWhereInput = { AND: [rule], ...(sp.type ? { employmentType: sp.type as EmploymentType } : {}), ...(sp.moderation ? { moderationStatus: sp.moderation as ModerationStatus } : {}), ...(sp.status ? { status: sp.status as never } : {}), ...(sp.q ? { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { org: { name: { contains: sp.q, mode: "insensitive" } } }] } : {}) };
  const [jobs, total, pending, approvalOn] = await Promise.all([
    db.job.findMany({ where, orderBy: sp.view === "quality" ? [{ orgId: "asc" }, { title: "asc" }] : { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { org: { select: { name: true } }, _count: { select: { applications: true } } } }),
    db.job.count({ where }),
    db.job.findMany({ where: { status: "PENDING_APPROVAL" }, orderBy: { submittedAt: "asc" }, include: { org: { select: { name: true, status: true } } }, take: 50 }),
    getSetting("requireJobApproval"),
  ]);
  return (
    <>
      <PageHeader title={view?.title ?? "All jobs"} back={{ href: "/admin/jobs", label: "Jobs & Campus Drives" }} description={view?.hint ?? "Approve submitted postings, and flag or remove postings that violate policy. Removed jobs are paused and cannot be republished."}
        actions={sp.view === "expired" && total > 0 && <ActionButton variant="accent" confirm={{ title: `Archive ${plural(total, "expired listing")}?`, description: "They can't be reopened. Employers keep the applications and can duplicate a job to post it again.", confirmLabel: "Archive all" }} action={archiveExpiredJobsAction}>Archive all</ActionButton>} />
      {!view && <Card className="mb-6 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-semibold">Awaiting approval ({pending.length})</h2><p className="text-xs text-muted-foreground">Job approval is <b>{approvalOn ? "required" : "off"}</b> for new postings, unless an employer has its own setting in <Link href="/admin/companies/all" className="text-primary hover:underline">All employers</Link>.</p></div>
        </div>
        {pending.length === 0 ? <p className="text-sm text-muted-foreground">No jobs are waiting for review.</p> : (
          <Table><THead><TR><TH>Job</TH><TH>Company</TH><TH>Submitted</TH><TH></TH></TR></THead>
            <TBody>{pending.map((j) => <TR key={j.id}><TD className="font-medium"><Link href={`/admin/jobs/${j.id}`} className="hover:text-primary">{j.title}</Link><div className="max-w-md truncate text-xs text-muted-foreground">{j.location} · {j.description}</div></TD><TD>{j.org.name}{j.org.status !== "VERIFIED" && <div className="text-xs text-warning">Employer not verified</div>}</TD><TD>{formatDate(j.submittedAt)}</TD><TD><div className="flex items-center gap-2"><Link className="text-sm text-primary hover:underline" href={`/admin/jobs/${j.id}`}>Review</Link><ReviewButtons id={j.id} /></div></TD></TR>)}</TBody>
          </Table>
        )}
      </Card>}
      <FilterBar action="/admin/jobs/all">{view && <input type="hidden" name="view" value={sp.view} />}<FilterInput label="Search" name="q" defaultValue={sp.q} /><FilterSelect label="Moderation" name="moderation" defaultValue={sp.moderation} options={["APPROVED", "FLAGGED", "REMOVED"].map((v) => ({ value: v, label: v.toLowerCase() }))} /><FilterSelect label="Type" name="type" defaultValue={sp.type} options={["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"].map((v) => ({ value: v, label: v.toLowerCase().replace("_", " ") }))} /><FilterSelect label="Status" name="status" defaultValue={sp.status} options={["DRAFT", "PENDING_APPROVAL", "PUBLISHED", "PAUSED", "CLOSED", "ARCHIVED"].map((v) => ({ value: v, label: v.toLowerCase().replace("_", " ") }))} /></FilterBar>
      <Card><Table><THead><TR><TH>Job</TH><TH>Company</TH><TH>Status</TH><TH>Moderation</TH><TH>Applications</TH><TH>Created</TH><TH></TH></TR></THead>
        <TBody>{jobs.map((j) => <TR key={j.id}><TD className="font-medium"><Link href={`/admin/jobs/${j.id}`} className="hover:text-primary">{j.title}</Link><div className="max-w-xs truncate text-xs text-muted-foreground">{j.description}</div></TD><TD>{j.org.name}</TD><TD><StatusBadge status={j.status} /></TD><TD><StatusBadge status={j.moderationStatus} />{j.moderationNote && <div className="text-xs text-muted-foreground">{j.moderationNote}</div>}</TD><TD>{j._count.applications}</TD><TD>{formatDate(j.createdAt)}</TD><TD><ModerationButtons id={j.id} status={j.moderationStatus} /></TD></TR>)}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/jobs/all" /></Card>
    </>
  );
}
