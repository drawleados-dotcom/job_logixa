"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { StageMessageKind } from "@prisma/client";
import { RECRUITER_MOVABLE } from "@/lib/constants";
import { orderedStages, resolveTarget, stageName, type StageSettings } from "@/lib/pipeline";
import { messageConfigFor, type StageTemplate } from "@/lib/stage-messages";
import { Checkbox } from "@/components/ui/input";
import { bulkMoveAction } from "@/server/actions/company";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD, Avatar } from "@/components/ui/misc";
import { StatusBadge } from "@/components/app/page";
import { formatDate } from "@/lib/utils";
import { CandidateQuickView, type PipelineItem } from "./quick-view";
import { RowActions } from "./row-actions";

/** The candidates list. A click on a row opens a summary of the candidate with Move to stage; the full profile opens from there. */
export function CandidateTable({ items, canRecruit, stages, templates, companyName }: { items: PipelineItem[]; canRecruit: boolean; stages: StageSettings; templates: Record<StageMessageKind, StageTemplate>; companyName: string }) {
  const [sel, setSel] = React.useState<string[]>([]);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const open = items.find((i) => i.id === openId) ?? null;
  const [stage, setStage] = React.useState("");
  const [sendTemplate, setSendTemplate] = React.useState(true);
  // Stages a group can be moved to (an offer, hiring and withdrawing happen one candidate at a time).
  const targets = orderedStages(stages).filter((c) => c.enabled && RECRUITER_MOVABLE.includes(c.stage) && c.stage !== "HIRED");
  const target = stage ? resolveTarget(stages, stage) : null;
  const cfg = target && !target.custom ? messageConfigFor(target.stage) : null;
  const tpl = cfg ? templates[cfg.kind] : null;
  const tplReady = !!cfg && (!cfg.attach || !!tpl?.linkUrl || !!tpl?.document);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  const all = sel.length === items.length && items.length > 0;
  return (
    <Card>
      {sel.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b bg-accent/40 p-3 text-sm">
          <span>{sel.length} selected</span>
          <NativeSelect value={stage} onChange={(e) => setStage(e.target.value)} className="w-full sm:w-48"><option value="">Move to stage…</option>{targets.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</NativeSelect>
          {cfg && (
            <label className="flex items-center gap-2" title={tplReady ? undefined : `Add a link or a document to the ${cfg.title} message in Templates to send it to a group`}>
              <Checkbox checked={sendTemplate && tplReady} disabled={!tplReady} onChange={(e) => setSendTemplate(e.target.checked)} />
              <span className={tplReady ? undefined : "text-muted-foreground"}>Send the {cfg.title.toLowerCase()} message{tplReady ? "" : " (needs a link or document in Templates)"}</span>
            </label>
          )}
          <Button size="sm" disabled={!stage} loading={pending} onClick={() => start(async () => {
            const r = await bulkMoveAction(sel, stage, !!cfg && tplReady && sendTemplate);
            if (r.ok) { toast.success(`Moved ${r.data.moved} candidate(s)`); if (r.data.failed.length) toast.error(`${r.data.failed.length} could not be moved: ${r.data.failed[0]}`); setSel([]); router.refresh(); } else toast.error(r.error);
          })}>Apply</Button>
        </div>
      )}
      {/* Phones and tablets: one row per candidate instead of a nine-column table. */}
      <div className="flex items-center gap-3 border-b px-4 py-3 text-xs text-muted-foreground lg:hidden">
        <input type="checkbox" checked={all} onChange={() => setSel(all ? [] : items.map((i) => i.id))} aria-label="Select all" />Select all
      </div>
      <ul className="divide-y divide-border/70 lg:hidden">
        {items.map((a) => (
          <li key={a.id} className="flex flex-wrap gap-3 p-4 sm:flex-nowrap">
            <input type="checkbox" className="mt-2 shrink-0" checked={sel.includes(a.id)} onChange={() => setSel((s) => (s.includes(a.id) ? s.filter((x) => x !== a.id) : [...s, a.id]))} aria-label={`Select ${a.student.user.name}`} />
            <button type="button" onClick={() => setOpenId(a.id)} aria-label={`${a.student.user.name}, ${a.job.title}: show details`} className="min-w-0 flex-1 text-left">
              <div className="flex items-start justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 font-medium"><Avatar name={a.student.user.name} className="h-7 w-7 shrink-0 text-[10px]" /><span className="truncate">{a.student.user.name}</span></span>
                <StatusBadge status={a.stage} label={stageName(stages, a)} className="shrink-0" />
              </div>
              <p className="mt-1 truncate text-sm">{a.job.title}</p>
              <p className="truncate text-xs text-muted-foreground">{[a.student.college?.name, a.student.cgpa ? `CGPA ${Number(a.student.cgpa).toFixed(2)}` : null, a.rating ? "★".repeat(a.rating) : null].filter(Boolean).join(" · ") || "—"}</p>
              <p className="mt-1 text-xs text-muted-foreground">{a.assignedTo?.name ? `${a.assignedTo.name} · ` : ""}Applied {formatDate(a.appliedAt)}</p>
            </button>
            <RowActions item={a} stages={stages} templates={templates} companyName={companyName} canRecruit={canRecruit} onReview={() => setOpenId(a.id)} />
          </li>
        ))}
      </ul>
      <Table className="max-lg:hidden">
        <THead><TR>
          <TH className="w-8"><input type="checkbox" checked={all} onChange={() => setSel(all ? [] : items.map((i) => i.id))} aria-label="Select all" /></TH>
          <TH>Candidate</TH><TH>Job</TH><TH>Stage</TH><TH>College</TH><TH>CGPA</TH><TH>Rating</TH><TH>Assigned</TH><TH>Applied</TH><TH><span className="sr-only">Actions</span></TH>
        </TR></THead>
        <TBody>
          {items.map((a) => (
            <TR key={a.id} tabIndex={0} aria-label={`${a.student.user.name}, ${a.job.title}: show details`} className="cursor-pointer outline-none hover:bg-muted/50 focus-visible:bg-muted/60"
              onClick={() => setOpenId(a.id)} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setOpenId(a.id); } }}>
              <TD onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.includes(a.id)} onChange={() => setSel((s) => (s.includes(a.id) ? s.filter((x) => x !== a.id) : [...s, a.id]))} aria-label={`Select ${a.student.user.name}`} /></TD>
              <TD><span className="flex items-center gap-2 font-medium"><Avatar name={a.student.user.name} className="h-7 w-7 text-[10px]" />{a.student.user.name}</span></TD>
              <TD>{a.job.title}</TD>
              <TD><StatusBadge status={a.stage} label={stageName(stages, a)} /></TD>
              <TD className="max-w-[130px] truncate" title={a.student.college?.name}>{a.student.college?.name ?? "—"}</TD>
              <TD>{a.student.cgpa ? Number(a.student.cgpa).toFixed(2) : "—"}</TD>
              <TD className="whitespace-nowrap">{a.rating ? `★ ${a.rating}` : "—"}</TD>
              <TD>{a.assignedTo?.name ?? "—"}</TD>
              <TD className="whitespace-nowrap">{formatDate(a.appliedAt)}<div className="text-xs text-muted-foreground">Moved {formatDate(a.stageChangedAt, "dd MMM")}</div></TD>
              <TD><RowActions item={a} stages={stages} templates={templates} companyName={companyName} canRecruit={canRecruit} onReview={() => setOpenId(a.id)} /></TD>
            </TR>
          ))}
        </TBody>
      </Table>
      {open && <CandidateQuickView item={open} stages={stages} templates={templates} companyName={companyName} onClose={() => setOpenId(null)} />}
    </Card>
  );
}
