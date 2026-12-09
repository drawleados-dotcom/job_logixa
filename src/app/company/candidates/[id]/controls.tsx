"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { ApplicationStage } from "@prisma/client";
import { Star } from "lucide-react";
import { RECRUITER_MOVABLE, canRecruiterMove } from "@/lib/constants";
import type { StageSettings } from "@/lib/pipeline";
import { assignAction, moveStageAction, rateAction, tagsAction } from "@/server/actions/company";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";

function useRun() {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const exec = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => { const r = await fn(); if (r.ok) { toast.success(r.message ?? "Saved"); after?.(); router.refresh(); } else toast.error((r as { error: string }).error); });
  return { pending, exec };
}

/** "Move to stage": only the stages the company uses (Settings → Hiring stages), by the names it gave them. */
export function StageControl({ id, stage, stages }: { id: string; stage: ApplicationStage; stages: StageSettings }) {
  const [to, setTo] = React.useState<ApplicationStage | "">("");
  const [note, setNote] = React.useState("");
  const { pending, exec } = useRun();
  const options = RECRUITER_MOVABLE.filter((s) => canRecruiterMove(stage, s).ok && stages.enabled.includes(s));
  if (!options.length) return null;
  return (
    <>
      <NativeSelect value="" onChange={(e) => setTo(e.target.value as ApplicationStage)} className="w-52" aria-label="Move to stage">
        <option value="">Move to stage…</option>
        {options.map((s) => <option key={s} value={s}>{stages.labels[s]}</option>)}
      </NativeSelect>
      <Dialog open={!!to} onOpenChange={(o) => !o && setTo("")}>
        <DialogContent>
          <DialogHeader><DialogTitle>Move to {to && stages.labels[to]}?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">The candidate will be notified and the change is recorded in the timeline.</p>
          <Textarea placeholder="Internal note (optional, not shown to the candidate)" value={note} onChange={(e) => setNote(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setTo("")}>Cancel</Button>
            <Button variant={to === "REJECTED" ? "destructive" : "default"} loading={pending} onClick={() => exec(() => moveStageAction(id, to as ApplicationStage, note || undefined), () => { setTo(""); setNote(""); })}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
