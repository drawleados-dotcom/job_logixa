import Link from "next/link";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { RECRUITER_ROLES } from "@/lib/permissions";
import { listPipeline, pipelineStageCounts, ATS_PAGE_SIZE } from "@/lib/services/applications";
import { PageHeader, FilterBar, FilterInput, FilterSelect, Pagination, pageParam, EmptyState, KpiCard } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { getStageSettings } from "@/lib/services/pipeline";
import { getStageTemplates } from "@/lib/services/stage-messages";
import { orderedStages, resolveTarget } from "@/lib/pipeline";
import { ACTIVE_STAGES } from "@/lib/constants";
import { TREND_RANGES } from "@/lib/periods";
import { CandidateTable } from "./table";
import { StageTabs } from "./stage-tabs";
import { PipelineBoard } from "./board";
import { cn } from "@/lib/utils";
import { Download, KanbanSquare, List, Users } from "lucide-react";
import { listParams } from "@/lib/list-params";
import { ApplicationSource, ApplicationStage } from "@prisma/client";

export const metadata = { title: "Candidates" };

/** The board's candidates. Hired, rejected and withdrawn ones load apart, so many of them can't crowd out the active ones. */
async function listBoard(...[actor, f]: Parameters<typeof listPipeline>) {
  if (f.stage) return listPipeline(actor, f, { all: true });
  const [active, closed] = await Promise.all([
    listPipeline(actor, f, { all: true, stages: ACTIVE_STAGES }),
    listPipeline(actor, f, { all: true, stages: ["HIRED", "REJECTED", "WITHDRAWN"] }),
  ]);
  return { ...active, items: [...active.items, ...closed.items], total: active.total + closed.total };
}

export default async function CandidatesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requirePortal("COMPANY");
  const stages = await getStageSettings(actor!.org!.id);
  const sp = await listParams(searchParams, {
    stage: (v) => !!resolveTarget(stages, v) || Object.hasOwn(ApplicationStage, v), source: ApplicationSource, minRating: ["1", "2", "3", "4", "5"],
    applied: TREND_RANGES.map((r) => r.key), delayed: ["1"], view: ["list", "board"],
  });
  const f = { jobId: sp.jobId, q: sp.q, stage: sp.stage, assigned: sp.assigned, driveId: sp.driveId, source: sp.source, minRating: sp.minRating, applied: sp.applied, delayed: sp.delayed, skill: sp.skill, page: pageParam(sp.page) };
  // The board is the default; the list is ?view=list, which every link made from the list keeps.
  const board = sp.view !== "list";
  const [res, counts, totals, recent, jobs, members, drives, templates] = await Promise.all([
    board ? listBoard(actor, f) : listPipeline(actor, f),
    pipelineStageCounts(actor, f),
    pipelineStageCounts(actor, {}),
    pipelineStageCounts(actor, { applied: "7d" }),
    db.job.findMany({ where: { orgId: actor!.org!.id }, select: { id: true, title: true, status: true }, orderBy: { createdAt: "desc" } }),
    db.orgMember.findMany({ where: { orgId: actor!.org!.id }, include: { user: { select: { id: true, name: true } } } }),
    db.driveCompany.findMany({ where: { companyId: actor!.org!.id, status: "ACCEPTED" }, include: { drive: { select: { id: true, title: true } } } }),
    getStageTemplates(actor!.org!.id),
  ]);
  const items = JSON.parse(JSON.stringify(res.items));
  // Stage tabs and board columns: the stages the company uses, plus any turned-off stage that still holds candidates.
  const used = orderedStages(stages).filter((c) => c.enabled || counts[c.id] || c.id === sp.stage);
  const tabs = [{ id: "", label: "All", count: counts.all }, ...used.map((c) => ({ id: c.id, label: c.label, count: counts[c.id] ?? 0 }))];
  // The list at one stage: its tabs, and "more in the list" under a board column.
  const tabHref = (stage: string) => {
    const params = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !["stage", "page", "view", "tag"].includes(k)) as [string, string][]);
    if (stage) params.set("stage", stage);
    params.set("view", "list");
    return `/company/candidates?${params}`;
  };
  const current = sp.stage ?? "";
  const viewHref = (view: "list" | "board") => {
    const params = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !["page", "view", "tag"].includes(k)) as [string, string][]);
    if (view === "list") params.set("view", "list");
    const qs = params.toString();
    return `/company/candidates${qs ? `?${qs}` : ""}`;
  };
  const view = (id: "list" | "board", label: string, Icon: typeof List) => (
    <Link href={viewHref(id)} scroll={false} aria-current={board === (id === "board") ? "page" : undefined} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium", board === (id === "board") ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}><Icon aria-hidden="true" className="h-4 w-4" />{label}</Link>
  );
  // Picking a status leaves only its column on the board.
  const columns = used.filter((c) => !sp.stage || c.id === sp.stage).map((c) => ({ ...c, count: counts[c.id] ?? 0, href: tabHref(c.id) }));
  const plain = !Object.entries(sp).some(([k, v]) => v && !["view", "page"].includes(k));
  /** The page with only this filter, in the view that is open. */
  const only = (filter = "") => {
    const qs = [filter, !board && "view=list"].filter(Boolean).join("&");
    return `/company/candidates${qs ? `?${qs}` : ""}`;
  };
  return (
    <>
      <PageHeader title="Candidates" description="Your recruitment pipeline across all jobs."
        actions={<><nav aria-label="View" className="flex gap-1 rounded-full border bg-card p-1">{view("board", "Board", KanbanSquare)}{view("list", "List", List)}</nav><Button asChild variant="outline"><a href={`/api/export/applications${sp.jobId ? `?jobId=${sp.jobId}` : ""}`}><Download /> CSV</a></Button></>} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard label="All Applications" value={totals.all ?? 0} href={only()} active={plain} />
        <KpiCard label="New, last 7 days" value={recent.all ?? 0} href={only("applied=7d")} active={sp.applied === "7d" && !sp.stage} />
        <KpiCard label="Shortlisted" value={totals.SHORTLISTED ?? 0} href={only("stage=SHORTLISTED")} active={sp.stage === "SHORTLISTED"} />
        <KpiCard label="Awaiting Review" value={totals.NEW ?? 0} href={only("stage=NEW")} active={sp.stage === "NEW"} />
      </div>
      {/* On wide screens (1440px up) every filter shares one row: equal, shrinkable fields with tighter padding. */}
      <FilterBar action={only()} className="mb-4 min-[1440px]:flex-nowrap min-[1440px]:gap-2 min-[1440px]:[&>div]:shrink-0 min-[1440px]:[&>label]:min-w-0 min-[1440px]:[&>label]:flex-1 min-[1440px]:[&_label>button]:gap-1 min-[1440px]:[&_label>button]:px-2.5 min-[1440px]:[&_label>button]:text-[13px] min-[1440px]:[&_label>input]:text-ellipsis min-[1440px]:[&_label>input]:px-3 min-[1440px]:[&_label>input]:text-[13px]">
        {!board && <input type="hidden" name="view" value="list" />}
        <FilterInput label="Search" name="q" defaultValue={sp.q} placeholder="Name, email, skill, job" className="sm:min-w-[200px] min-[1440px]:!flex-[1.6]" />
        <FilterSelect label="Job" name="jobId" defaultValue={sp.jobId} options={jobs.map((j) => ({ value: j.id, label: `${j.title}${j.status !== "PUBLISHED" ? ` (${j.status.toLowerCase()})` : ""}` }))} />
        <FilterInput label="Skill" name="skill" defaultValue={sp.skill} placeholder="React" />
        <FilterSelect label="Status" name="stage" defaultValue={sp.stage} options={used.map((c) => ({ value: c.id, label: c.label }))} />
        <FilterSelect label="Assigned to" name="assigned" defaultValue={sp.assigned} options={[{ value: "me", label: "Me" }, { value: "none", label: "Unassigned" }, ...members.map((m) => ({ value: m.userId, label: m.user.name }))]} />
        <FilterSelect label="Source" name="source" defaultValue={sp.source} options={[{ value: "DIRECT", label: "Direct" }, { value: "CAMPUS_DRIVE", label: "Campus drive" }, { value: "COLLEGE_SHARE", label: "College share" }]} />
        {drives.length > 0 && <FilterSelect label="Drive" name="driveId" defaultValue={sp.driveId} options={drives.map((d) => ({ value: d.drive.id, label: d.drive.title }))} />}
        <FilterSelect label="Min rating" name="minRating" defaultValue={sp.minRating} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n}★+` }))} />
        <FilterSelect label="Applied" name="applied" defaultValue={sp.applied} allLabel="Any time" className="min-[1440px]:!min-w-[104px]" options={TREND_RANGES.filter((r) => r.days).map((r) => ({ value: r.key, label: r.option }))} />
        <FilterSelect label="Waiting" name="delayed" defaultValue={sp.delayed} options={[{ value: "1", label: "Delayed in stage" }]} />
      </FilterBar>

      {!board && <StageTabs tabs={tabs.map((t) => ({ ...t, href: tabHref(t.id) }))} current={current} />}

      {board ? (
        <PipelineBoard items={items} columns={columns} canMove={RECRUITER_ROLES.includes(actor!.memberRole!)} stages={stages} templates={templates} companyName={actor!.org!.name} />
      ) : res.total === 0 ? <EmptyState icon={Users} title="No candidates found" description={sp.stage ? "No one is in this stage with these filters." : "Publish a job or relax your filters."} /> : (
        <CandidateTable items={items} canRecruit={RECRUITER_ROLES.includes(actor!.memberRole!)} stages={stages} templates={templates} companyName={actor!.org!.name} />
      )}
      {!board && res.total > 0 && <Pagination page={res.page} pageSize={ATS_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/company/candidates" />}
    </>
  );
}
