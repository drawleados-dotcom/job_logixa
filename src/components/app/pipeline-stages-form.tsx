"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ApplicationStage } from "@prisma/client";
import { Lock, Plus, RotateCcw, Trash2 } from "lucide-react";
import { STAGE_LABEL } from "@/lib/constants";
import { CUSTOM_AFTER, EDITABLE_STAGES, LOCKED_STAGES, MAX_CUSTOM_STAGES, STAGE_HINT, type StageSettings } from "@/lib/pipeline";
import { updatePipelineStagesAction } from "@/server/actions/company";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Row = { stage: ApplicationStage; label: string; enabled: boolean };
type Custom = { id: string; key?: string; label: string; after: ApplicationStage; enabled: boolean };

let tempId = 0;

/**
 * Company owner: turn hiring stages on or off, rename them, and add stages of their own after any
 * stage up to Selected. The built-in order is fixed.
 */
export function PipelineStagesForm({ settings, canEdit = true }: { settings: StageSettings; canEdit?: boolean }) {
  const initial = React.useMemo(() => ({
    rows: EDITABLE_STAGES.map<Row>((stage) => ({ stage, label: settings.labels[stage], enabled: settings.enabled.includes(stage) })),
    custom: settings.custom.map<Custom>((c) => ({ id: c.key, key: c.key, label: c.label, after: c.after, enabled: c.enabled })),
  }), [settings]);
  const [rows, setRows] = React.useState(initial.rows);
  const [custom, setCustom] = React.useState(initial.custom);
  const [newName, setNewName] = React.useState("");
  const [newAfter, setNewAfter] = React.useState<ApplicationStage>("SHORTLISTED");
  const [pending, start] = React.useTransition();
  const router = useRouter();
  React.useEffect(() => { setRows(initial.rows); setCustom(initial.custom); }, [initial]);
  const changed = JSON.stringify({ rows, custom }) !== JSON.stringify(initial);
  const name = (s: ApplicationStage) => rows.find((r) => r.stage === s)?.label || STAGE_LABEL[s];
  const setRow = (stage: ApplicationStage, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.stage === stage ? { ...r, ...patch } : r)));
  const setCus = (id: string, patch: Partial<Custom>) => setCustom((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  function add() {
    const label = newName.trim();
    if (!label) return toast.error("Name the new stage");
    if (custom.length >= MAX_CUSTOM_STAGES) return toast.error(`Add up to ${MAX_CUSTOM_STAGES} stages of your own`);
    setCustom((cs) => [...cs, { id: `new-${++tempId}`, label, after: newAfter, enabled: true }]);
    setNewName("");
  }

  function save() {
    start(async () => {
      const r = await updatePipelineStagesAction({
        stages: rows.map((x) => ({ ...x, label: x.label.trim() || STAGE_LABEL[x.stage] })),
        custom: custom.map(({ key, label, after, enabled }) => ({ key, label: label.trim(), after, enabled })),
      });
      if (r.ok) { toast.success("Hiring stages saved"); router.refresh(); } else toast.error(r.error);
    });
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-2xl border">
        {rows.map((r) => {
          const locked = LOCKED_STAGES.includes(r.stage);
          return (
            <React.Fragment key={r.stage}>
              <li className={cn("flex items-center gap-3 px-3 py-2.5", !r.enabled && "bg-muted/40")}>
                {locked || !canEdit
                  ? <span className="flex h-4 w-4 shrink-0 items-center justify-center text-muted-foreground" title={locked ? "Always on: the hiring flow needs this stage" : undefined}>{locked ? <Lock className="h-3.5 w-3.5" /> : null}</span>
                  : <Checkbox checked={r.enabled} onChange={(e) => setRow(r.stage, { enabled: e.target.checked })} aria-label={`Use ${r.label || STAGE_LABEL[r.stage]}`} />}
                <div className="min-w-0 flex-1">
                  <Input value={r.label} maxLength={40} disabled={!canEdit} onChange={(e) => setRow(r.stage, { label: e.target.value })}
                    onBlur={() => !r.label.trim() && setRow(r.stage, { label: STAGE_LABEL[r.stage] })} aria-label={`Name for ${STAGE_LABEL[r.stage]}`}
                    className={cn("h-9", !r.enabled && "text-muted-foreground line-through")} />
                  {(STAGE_HINT[r.stage] || r.label !== STAGE_LABEL[r.stage]) && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {r.label !== STAGE_LABEL[r.stage] && <>Default name: {STAGE_LABEL[r.stage]}{STAGE_HINT[r.stage] ? " · " : ""}</>}{STAGE_HINT[r.stage]}
                    </p>
                  )}
                </div>
                {canEdit && r.label !== STAGE_LABEL[r.stage] && (
                  <button type="button" onClick={() => setRow(r.stage, { label: STAGE_LABEL[r.stage] })} aria-label={`Reset the name of ${STAGE_LABEL[r.stage]}`} title="Use the default name" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><RotateCcw className="h-3.5 w-3.5" /></button>
                )}
              </li>
              {custom.filter((c) => c.after === r.stage).map((c) => (
                <li key={c.id} className={cn("flex items-center gap-3 bg-brand-teal/[0.04] py-2.5 pl-8 pr-3", !c.enabled && "bg-muted/40")}>
                  {canEdit ? <Checkbox checked={c.enabled} onChange={(e) => setCus(c.id, { enabled: e.target.checked })} aria-label={`Use ${c.label}`} /> : <span className="h-4 w-4 shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <Input value={c.label} maxLength={40} disabled={!canEdit} onChange={(e) => setCus(c.id, { label: e.target.value })} aria-label={`Name for your stage ${c.label}`}
                      className={cn("h-9", !c.enabled && "text-muted-foreground line-through")} />
                    <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                      Your stage · comes after
                      {canEdit ? (
                        <select value={c.after} onChange={(e) => setCus(c.id, { after: e.target.value as ApplicationStage })} aria-label={`Where ${c.label} comes`} className="rounded-md bg-transparent font-medium text-foreground underline decoration-dotted underline-offset-2">
                          {CUSTOM_AFTER.map((s) => <option key={s} value={s}>{name(s)}</option>)}
                        </select>
                      ) : <span className="font-medium text-foreground">{name(c.after)}</span>}
                      {!c.key && <span className="rounded-full bg-brand-teal/10 px-2 text-brand-teal">new</span>}
                    </p>
                  </div>
                  {canEdit && (
                    <button type="button" onClick={() => setCustom((cs) => cs.filter((x) => x.id !== c.id))} aria-label={`Remove ${c.label}`} title="Remove this stage" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                  )}
                </li>
              ))}
            </React.Fragment>
          );
        })}
      </ul>

      {canEdit && (
        <>
          <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex flex-wrap items-end gap-2 rounded-2xl border border-dashed p-3">
            <div className="min-w-[12rem] flex-1 space-y-1"><label htmlFor="new-stage" className="text-xs font-medium">Add a stage</label><Input id="new-stage" value={newName} maxLength={40} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Group discussion" className="h-10" /></div>
            <div className="space-y-1"><label htmlFor="new-stage-after" className="text-xs font-medium">Comes after</label>
              <NativeSelect id="new-stage-after" value={newAfter} onChange={(e) => setNewAfter(e.target.value as ApplicationStage)} className="h-10 w-48">
                {CUSTOM_AFTER.map((s) => <option key={s} value={s}>{name(s)}</option>)}
              </NativeSelect>
            </div>
            <Button type="submit" variant="outline"><Plus /> Add</Button>
          </form>
          <p className="text-xs text-muted-foreground">
            A stage you add counts as the stage before it for interviews, offers and analytics, and candidates keep seeing that stage&apos;s step.
            Turning a stage off removes it from &ldquo;Move to stage&rdquo; and the board; candidates already in it stay until you move them. A stage you added can be removed once nobody is in it.
          </p>
          <div className="flex gap-2">
            <Button type="button" onClick={save} loading={pending} disabled={!changed}>Save</Button>
            {changed && <Button type="button" variant="outline" onClick={() => { setRows(initial.rows); setCustom(initial.custom); }} disabled={pending}>Undo changes</Button>}
          </div>
        </>
      )}
    </div>
  );
}
