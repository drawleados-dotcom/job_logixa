"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { ApplicationStage } from "@prisma/client";
import { Star } from "lucide-react";
import type { StageMessageKind } from "@prisma/client";
import { checkMove, orderedStages, type StageColumn, type StageSettings } from "@/lib/pipeline";
import type { StageTemplate } from "@/lib/stage-messages";
import { MoveStageDialog, type MoveCandidate } from "../move-dialog";
import { assignAction, rateAction, tagsAction } from "@/server/actions/company";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function useRun() {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const exec = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => { const r = await fn(); if (r.ok) { toast.success(r.message ?? "Saved"); after?.(); router.refresh(); } else toast.error((r as { error: string }).error); });
  return { pending, exec };
}

/** "Move to stage": the stages the company uses (Templates → Hiring stages), by its names, with the stage's message. */
export function StageControl({ app, candidate, stages, templates, companyName, onMoved, className }: {
  app: { stage: ApplicationStage; customStage: string | null };
  candidate: MoveCandidate;
  stages: StageSettings;
  templates: Record<StageMessageKind, StageTemplate>;
  companyName: string;
  /** Called after the candidate is moved. */
  onMoved?: () => void;
  className?: string;
}) {
  const [to, setTo] = React.useState<StageColumn | null>(null);
  const options = orderedStages(stages).filter((c) => checkMove(stages, app, c.id).ok);
  if (!options.length) return null;
  return (
    <>
      <NativeSelect value="" onChange={(e) => setTo(options.find((o) => o.id === e.target.value) ?? null)} className={className ?? "min-w-0 flex-1 sm:w-52 sm:flex-none"} aria-label="Move to stage">
        <option value="">Move to stage…</option>
        {options.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </NativeSelect>
      {to && <MoveStageDialog candidate={candidate} target={to} templates={templates} companyName={companyName} onClose={(moved) => { setTo(null); if (moved) onMoved?.(); }} />}
    </>
  );
}

export function AssignControl({ id, value, team, disabled }: { id: string; value: string | null; team: { id: string; name: string }[]; disabled?: boolean }) {
  const { pending, exec } = useRun();
  return (
    <div className="space-y-1.5"><Label>Assigned recruiter</Label>
      <NativeSelect disabled={disabled || pending} defaultValue={value ?? ""} onChange={(e) => exec(() => assignAction(id, e.target.value || null))}>
        <option value="">Unassigned</option>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </NativeSelect>
    </div>
  );
}

export function RatingControl({ id, value }: { id: string; value: number | null }) {
  const { pending, exec } = useRun();
  return (
    <div className="space-y-1.5"><Label>Rating</Label>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} disabled={pending} aria-label={`${n} stars`} onClick={() => exec(() => rateAction(id, value === n ? null : n))}>
            <Star className={`h-5 w-5 ${value && n <= value ? "fill-warning text-warning" : "text-muted-foreground"}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function TagsControl({ id, value, disabled }: { id: string; value: string[]; disabled?: boolean }) {
  const [text, setText] = React.useState(value.join(", "));
  const { pending, exec } = useRun();
  return (
    <div className="space-y-1.5"><Label>Tags</Label>
      <div className="flex gap-2"><Input disabled={disabled} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. referral, strong-dsa" /><Button size="sm" variant="outline" disabled={disabled} loading={pending} onClick={() => exec(() => tagsAction(id, text.split(",")))}>Save</Button></div>
    </div>
  );
}
