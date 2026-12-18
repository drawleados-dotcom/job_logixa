import Link from "next/link";
import { db } from "@/lib/db";
import { getActor } from "@/lib/auth/current";
import { listPipeline, pipelineStageCounts, ATS_PAGE_SIZE } from "@/lib/services/applications";
import { PageHeader, FilterBar, FilterInput, FilterSelect, Pagination, pageParam, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { getStageSettings } from "@/lib/services/pipeline";
import { getStageTemplates } from "@/lib/services/stage-messages";
import { orderedStages } from "@/lib/pipeline";
import { TREND_RANGES } from "@/lib/periods";
import { CandidateTable } from "./table";
import { StageTabs } from "./stage-tabs";
import { Download, Users } from "lucide-react";

export default async function CandidatesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const f = { jobId: sp.jobId, q: sp.q, stage: sp.stage, assigned: sp.assigned, driveId: sp.driveId, source: sp.source, minRating: sp.minRating, applied: sp.applied, delayed: sp.delayed, page: pageParam(sp.page) };
  const [res, counts, jobs, members, drives, stages, templates] = await Promise.all([
    listPipeline(actor, f),
    pipelineStageCounts(actor, f),
    db.job.findMany({ where: { orgId: actor!.org!.id }, select: { id: true, title: true, status: true }, orderBy: { createdAt: "desc" } }),
    db.orgMember.findMany({ where: { orgId: actor!.org!.id }, include: { user: { select: { id: true, name: true } } } }),
    db.driveCompany.findMany({ where: { companyId: actor!.org!.id, status: "ACCEPTED" }, include: { drive: { select: { id: true, title: true } } } }),
    getStageSettings(actor!.org!.id),
    getStageTemplates(actor!.org!.id),
  ]);
  const items = JSON.parse(JSON.stringify(res.items));
  // Stage tabs: the stages the company uses, plus any turned-off stage that still holds candidates.
  const tabs = [{ id: "", label: "All", count: counts.all }, ...orderedStages(stages)
    .filter((c) => c.enabled || counts[c.id] || c.id === sp.stage)
    .map((c) => ({ id: c.id, label: c.label, count: counts[c.id] ?? 0 }))];
  const tabHref = (stage: string) => {
    const params = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !["stage", "page", "view", "tag"].includes(k)) as [string, string][]);
    if (stage) params.set("stage", stage);
    const qs = params.toString();
    return `/company/candidates${qs ? `?${qs}` : ""}`;
  };
  const current = sp.stage ?? "";
  return (
    <>
      <PageHeader title="Candidates" description="Your recruitment pipeline across all jobs."
        actions={<Button asChild variant="outline"><a href={`/api/export/applications${sp.jobId ? `?jobId=${sp.jobId}` : ""}`}><Download /> CSV</a></Button>} />
      <FilterBar action="/company/candidates" className="mb-4">
        {sp.stage && <input type="hidden" name="stage" value={sp.stage} />}
        <FilterInput label="Search" name="q" defaultValue={sp.q} placeholder="Name, email, skill, job" className="sm:min-w-[200px]" />
        <FilterSelect label="Job" name="jobId" defaultValue={sp.jobId} options={jobs.map((j) => ({ value: j.id, label: `${j.title}${j.status !== "PUBLISHED" ? ` (${j.status.toLowerCase()})` : ""}` }))} />
        <FilterSelect label="Assigned to" name="assigned" defaultValue={sp.assigned} options={[{ value: "me", label: "Me" }, { value: "none", label: "Unassigned" }, ...members.map((m) => ({ value: m.userId, label: m.user.name }))]} />
        <FilterSelect label="Source" name="source" defaultValue={sp.source} options={[{ value: "DIRECT", label: "Direct" }, { value: "CAMPUS_DRIVE", label: "Campus drive" }, { value: "COLLEGE_SHARE", label: "College share" }]} />
        {drives.length > 0 && <FilterSelect label="Drive" name="driveId" defaultValue={sp.driveId} options={drives.map((d) => ({ value: d.drive.id, label: d.drive.title }))} />}
        <FilterSelect label="Min rating" name="minRating" defaultValue={sp.minRating} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n}★+` }))} />
        <FilterSelect label="Applied" name="applied" defaultValue={sp.applied} allLabel="Any time" options={TREND_RANGES.filter((r) => r.days).map((r) => ({ value: r.key, label: r.option }))} />
        <FilterSelect label="Waiting" name="delayed" defaultValue={sp.delayed} options={[{ value: "1", label: "Delayed in stage" }]} />
      </FilterBar>

      <StageTabs tabs={tabs.map((t) => ({ ...t, href: tabHref(t.id) }))} current={current} />

      {res.total === 0 ? <EmptyState icon={Users} title="No candidates found" description={sp.stage ? "No one is in this stage with these filters." : "Publish a job or relax your filters."} /> : (
        <CandidateTable items={items} stages={stages} templates={templates} companyName={actor!.org!.name} />
      )}
      {res.total > 0 && <Pagination page={res.page} pageSize={ATS_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/company/candidates" />}
    </>
  );
}
