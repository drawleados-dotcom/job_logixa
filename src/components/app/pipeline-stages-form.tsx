"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ApplicationStage } from "@prisma/client";
import { Lock, RotateCcw } from "lucide-react";
import { STAGE_LABEL } from "@/lib/constants";
import { EDITABLE_STAGES, LOCKED_STAGES, STAGE_HINT, type StageSettings } from "@/lib/pipeline";
import { updatePipelineStagesAction } from "@/server/actions/company";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Row = { stage: ApplicationStage; label: string; enabled: boolean };

/** Company owner: turn hiring stages on or off and rename them. The order is fixed. */
export function PipelineStagesForm({ settings }: { settings: StageSettings }) {
  const initial = React.useMemo<Row[]>(() => EDITABLE_STAGES.map((stage) => ({ stage, label: settings.labels[stage], enabled: settings.enabled.includes(stage) })), [settings]);
  const [rows, setRows] = React.useState(initial);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  const changed = JSON.stringify(rows) !== JSON.stringify(initial);
  const set = (stage: ApplicationStage, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.stage === stage ? { ...r, ...patch } : r)));

  function save() {
    start(async () => {
      const r = await updatePipelineStagesAction({ stages: rows.map((x) => ({ ...x, label: x.label.trim() || STAGE_LABEL[x.stage] })) });
      if (r.ok) { toast.success("Hiring stages saved"); router.refresh(); } else toast.error(r.error);
    });
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-2xl border">
        {rows.map((r) => {
          const locked = LOCKED_STAGES.includes(r.stage);
          const id = `stage-${r.stage}`;
          return (
            <li key={r.stage} className={cn("flex items-center gap-3 px-3 py-2.5", !r.enabled && "bg-muted/40")}>
              {locked
                ? <span className="flex h-4 w-4 shrink-0 items-center justify-center text-muted-foreground" title="Always on: the hiring flow needs this stage"><Lock className="h-3.5 w-3.5" /></span>
                : <Checkbox id={id} checked={r.enabled} onChange={(e) => set(r.stage, { enabled: e.target.checked })} aria-label={`Use ${r.label || STAGE_LABEL[r.stage]}`} />}
              <div className="min-w-0 flex-1">
                <Input
                  value={r.label}
                  maxLength={40}
                  onChange={(e) => set(r.stage, { label: e.target.value })}
                  onBlur={() => !r.label.trim() && set(r.stage, { label: STAGE_LABEL[r.stage] })}
                  aria-label={`Name for ${STAGE_LABEL[r.stage]}`}
                  className={cn("h-9", !r.enabled && "text-muted-foreground line-through")}
                />
                {(STAGE_HINT[r.stage] || r.label !== STAGE_LABEL[r.stage]) && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {r.label !== STAGE_LABEL[r.stage] && <>Default name: {STAGE_LABEL[r.stage]}{STAGE_HINT[r.stage] ? " · " : ""}</>}
                    {STAGE_HINT[r.stage]}
                  </p>
                )}
              </div>
              {r.label !== STAGE_LABEL[r.stage] && (
                <button type="button" onClick={() => set(r.stage, { label: STAGE_LABEL[r.stage] })} aria-label={`Reset the name of ${STAGE_LABEL[r.stage]}`} title="Use the default name" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Turning a stage off removes it from &ldquo;Move to stage&rdquo; and the board. Candidates already in it stay there until you move them.
        Candidates see their own progress steps, so renaming here doesn&apos;t change what they see.
      </p>
      <div className="flex gap-2">
        <Button type="button" onClick={save} loading={pending} disabled={!changed}>Save</Button>
        {changed && <Button type="button" variant="outline" onClick={() => setRows(initial)} disabled={pending}>Undo changes</Button>}
      </div>
    </div>
  );
}
