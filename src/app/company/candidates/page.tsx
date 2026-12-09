import Link from "next/link";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { listPipeline, ATS_PAGE_SIZE } from "@/lib/services/applications";
import { PageHeader, FilterBar, FilterInput, FilterSelect, Pagination, pageParam, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { getStageSettings } from "@/lib/services/pipeline";
import { getStageTemplates } from "@/lib/services/stage-messages";
import { orderedStages } from "@/lib/pipeline";
import { cn } from "@/lib/utils";
import { KanbanBoard } from "./kanban";
import { CandidateTable } from "./table";
import { Download, Users } from "lucide-react";

export default async function CandidatesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const view = sp.view === "table" ? "table" : "board";
  const f = { jobId: sp.jobId, q: sp.q, stage: sp.stage, assigned: sp.assigned, tag: sp.tag, driveId: sp.driveId, source: sp.source, minRating: sp.minRating, page: pageParam(sp.page) };
  const [res, jobs, members, drives, stages, templates] = await Promise.all([
    listPipeline(actor, f, { all: view === "board" }),
    db.job.findMany({ where: { orgId: actor!.org!.id }, select: { id: true, title: true, status: true }, orderBy: { createdAt: "desc" } }),
    db.orgMember.findMany({ where: { orgId: actor!.org!.id }, include: { user: { select: { id: true, name: true } } } }),
    db.driveCompany.findMany({ where: { companyId: actor!.org!.id, status: "ACCEPTED" }, include: { drive: { select: { id: true, title: true } } } }),
    getStageSettings(actor!.org!.id),
    getStageTemplates(actor!.org!.id),
  ]);
  const items = JSON.parse(JSON.stringify(res.items));
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "view" && k !== "page") as [string, string][]).toString();
  return (
    <>
      <PageHeader title="Candidates" description="Your recruitment pipeline across all jobs."
        actions={<>
          <div className="inline-flex h-11 items-center gap-1 rounded-full bg-primary p-1 text-sm">{(["board", "table"] as const).map((v) => <Link key={v} href={`?${qs}&view=${v}`} className={cn("flex h-9 items-center gap-1.5 rounded-full px-4 font-medium capitalize text-primary-foreground/75 hover:text-primary-foreground", view === v && "bg-card text-foreground hover:text-foreground")}>{view === v && <span className="h-1.5 w-1.5 rounded-full bg-current" />}{v}</Link>)}</div>
          <Button asChild variant="outline"><a href={`/api/export/applications${sp.jobId ? `?jobId=${sp.jobId}` : ""}`}><Download /> CSV</a></Button>
        </>} />
      <FilterBar action="/company/candidates">
        <input type="hidden" name="view" value={view} />
        <FilterInput label="Search" name="q" defaultValue={sp.q} placeholder="Name, email, skill, job" className="min-w-[200px]" />
        <FilterSelect label="Job" name="jobId" defaultValue={sp.jobId} options={jobs.map((j) => ({ value: j.id, label: `${j.title}${j.status !== "PUBLISHED" ? ` (${j.status.toLowerCase()})` : ""}` }))} />
        <FilterSelect label="Stage" name="stage" defaultValue={sp.stage} options={orderedStages(stages).filter((c) => c.enabled || c.id === sp.stage).map((c) => ({ value: c.id, label: c.label }))} />
        <FilterSelect label="Assigned to" name="assigned" defaultValue={sp.assigned} options={[{ value: "me", label: "Me" }, { value: "none", label: "Unassigned" }, ...members.map((m) => ({ value: m.userId, label: m.user.name }))]} />
        <FilterInput label="Tag" name="tag" defaultValue={sp.tag} className="max-w-[140px]" />
        <FilterSelect label="Source" name="source" defaultValue={sp.source} options={[{ value: "DIRECT", label: "Direct" }, { value: "CAMPUS_DRIVE", label: "Campus drive" }, { value: "COLLEGE_SHARE", label: "College share" }]} />
        {drives.length > 0 && <FilterSelect label="Drive" name="driveId" defaultValue={sp.driveId} options={drives.map((d) => ({ value: d.drive.id, label: d.drive.title }))} />}
        <FilterSelect label="Min rating" name="minRating" defaultValue={sp.minRating} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n}★+` }))} />
      </FilterBar>
      {res.total === 0 ? <EmptyState icon={Users} title="No candidates found" description="Publish a job or relax your filters." /> : view === "board" ? (
        <>{res.total > 500 && <p className="mb-2 text-sm text-warning">Showing the 500 most recently updated of {res.total}. Filter by job to narrow down.</p>}<KanbanBoard items={items} stages={stages} templates={templates} companyName={actor!.org!.name} /></>
      ) : (
        <CandidateTable items={items} stages={stages} templates={templates} total={res.total} page={res.page} pageSize={ATS_PAGE_SIZE} searchParams={sp} />
      )}
      {view === "table" && res.total > 0 && <Pagination page={res.page} pageSize={ATS_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/company/candidates" />}
    </>
  );
}
