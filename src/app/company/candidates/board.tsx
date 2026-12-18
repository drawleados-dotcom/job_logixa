"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { DndContext, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import type { StageMessageKind } from "@prisma/client";
import { checkMove, orderedStages, stageName, type StageColumn, type StageSettings } from "@/lib/pipeline";
import type { StageTemplate } from "@/lib/stage-messages";
import { Avatar } from "@/components/ui/misc";
import { StatusBadge } from "@/components/app/page";
import { cn, timeAgo } from "@/lib/utils";
import { StageControl } from "./[id]/controls";
import { BOARD_COLUMNS } from "./board-columns";
import { MoveStageDialog } from "./move-dialog";
import { CandidateQuickView, type PipelineItem } from "./quick-view";

const SHOWN = 50;

type Shared = { stages: StageSettings; templates: Record<StageMessageKind, StageTemplate>; companyName: string };

function CandidateCard({ item, canMove, onOpen, stages, templates, companyName }: Shared & { item: PipelineItem; canMove: boolean; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } = useDraggable({ id: item.id, disabled: !canMove });
  const name = item.student.user.name;
  return (
    <li ref={setNodeRef} style={transform ? { transform: `translate(${transform.x}px,${transform.y}px)`, zIndex: 50, position: "relative" } : undefined} className={cn("rounded-2xl border bg-card p-3 text-sm shadow-sm", isDragging && "shadow-lg")}>
      <div className="flex items-start gap-2">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-label={`${name}, ${item.job.title}: show details`}>
          <Avatar name={name} className="h-8 w-8 text-[10px]" />
          <span className="min-w-0"><span className="block truncate font-medium">{name}</span><span className="block truncate text-xs text-muted-foreground">{item.job.title}</span></span>
        </button>
        {canMove && <button type="button" ref={setActivatorNodeRef} {...listeners} {...attributes} aria-label={`Drag ${name} to another stage`} className="cursor-grab touch-none rounded-md p-1 text-muted-foreground hover:bg-muted"><GripVertical className="h-4 w-4" /></button>}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5"><StatusBadge status={item.stage} label={stageName(stages, item)} /><span className="text-[11px] text-muted-foreground">{timeAgo(item.stageChangedAt)}</span></div>
      <div className="mt-3 space-y-2">
        <Link href={`/company/candidates/${item.id}`} className="block text-xs font-semibold text-primary hover:underline" aria-label={`View ${name}'s profile`}>View profile</Link>
        {canMove && <StageControl app={item} candidate={{ id: item.id, name, jobTitle: item.job.title }} stages={stages} templates={templates} companyName={companyName} className="h-8 w-full min-w-0 text-xs" />}
      </div>
    </li>
  );
}

function Column({ id, label, count, href, hidden, children }: { id: string; label: string; count: number; href: string; hidden: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} aria-label={`${label}, ${count}`} className={cn("flex w-72 shrink-0 flex-col rounded-2xl bg-muted/60 p-2 xl:w-auto xl:min-w-0", isOver && "ring-2 ring-primary/40")}>
      <div className="flex items-center justify-between px-2 py-1.5 text-sm font-semibold"><h2>{label}</h2><span className="min-w-6 rounded-full bg-primary px-1.5 py-0.5 text-center text-[11px] text-primary-foreground tabular-nums">{count}</span></div>
      <ul className="mt-1 flex min-h-24 flex-col gap-2">{children}</ul>
      {count === 0 && <p className="-mt-16 pb-10 text-center text-xs text-muted-foreground">No candidates</p>}
      {hidden > 0 && <Link href={href} className="mt-2 px-2 py-1 text-xs font-medium text-primary hover:underline">{hidden} more in the list</Link>}
    </section>
  );
}

/**
 * The recruitment pipeline as a board. Dropping a card on a column opens the same move dialog as
 * everywhere else (it can send the stage's message), so nothing changes until it is confirmed.
 */
export function PipelineBoard({ items, counts, canMove, listHref, ...shared }: Shared & {
  items: PipelineItem[]; /** Candidates per column, including any past the number loaded. */ counts: Record<string, number>; canMove: boolean; listHref: string;
}) {
  const { stages } = shared;
  const [move, setMove] = React.useState<{ item: PipelineItem; target: StageColumn } | null>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const open = items.find((i) => i.id === openId) ?? null;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const onDragEnd = (e: DragEndEvent) => {
    const column = BOARD_COLUMNS.find((c) => c.key === e.over?.id);
    const item = items.find((i) => i.id === e.active.id);
    if (!column || !item || column.stages.includes(item.stage)) return;
    // The first of the column's stages the company uses and the candidate may move to.
    const choices = orderedStages(stages).filter((c) => !c.custom && c.enabled && column.stages.includes(c.stage));
    const target = choices.find((c) => checkMove(stages, item, c.id).ok);
    if (target) setMove({ item, target });
    else toast.error(choices[0] ? checkMove(stages, item, choices[0].id).reason! : `${column.label} is turned off in your company's hiring stages`);
  };
  return (
    <DndContext id="pipeline-board" sensors={sensors} collisionDetection={pointerWithin} onDragEnd={onDragEnd}>
      <div className="-mx-4 overflow-x-auto px-4 pb-4"><div className="flex gap-3 xl:grid xl:grid-cols-5">
        {BOARD_COLUMNS.map((c) => {
          const mine = items.filter((i) => c.stages.includes(i.stage));
          const count = counts[c.key] ?? mine.length;
          return (
            <Column key={c.key} id={c.key} label={c.label} count={count} href={listHref} hidden={count - Math.min(mine.length, SHOWN)}>
              {mine.slice(0, SHOWN).map((i) => <CandidateCard key={i.id} item={i} canMove={canMove} onOpen={() => setOpenId(i.id)} {...shared} />)}
            </Column>
          );
        })}
      </div></div>
      {move && <MoveStageDialog candidate={{ id: move.item.id, name: move.item.student.user.name, jobTitle: move.item.job.title }} target={move.target} templates={shared.templates} companyName={shared.companyName} onClose={() => setMove(null)} />}
      {open && <CandidateQuickView item={open} {...shared} onClose={() => setOpenId(null)} />}
    </DndContext>
  );
}
