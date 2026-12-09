"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import type { ApplicationStage, StageMessageKind } from "@prisma/client";
import { checkMove, orderedStages, positionOf, type StageColumn, type StageSettings } from "@/lib/pipeline";
import { messageConfigFor, type StageTemplate } from "@/lib/stage-messages";
import { MoveStageDialog } from "./move-dialog";
import { moveStageAction } from "@/server/actions/company";
import { Avatar } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";

type Item = { id: string; stage: ApplicationStage; customStage: string | null; rating: number | null; tags: string[]; job: { title: string }; student: { user: { name: string }; college: { name: string } | null; cgpa: string | null }; assignedTo: { name: string } | null; interviews: { scheduledAt: string }[] };

function CardView({ item, dragging }: { item: Item; dragging?: boolean }) {
  return (
    <div className={cn("rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-black/[0.05] transition-shadow hover:shadow-md", dragging && "rotate-2 shadow-xl ring-2 ring-brand-teal")}>
      <div className="flex items-center gap-2">
        <Avatar name={item.student.user.name} className="h-9 w-9 text-[11px]" />
        <div className="min-w-0"><Link href={`/company/candidates/${item.id}`} onPointerDown={(e) => e.stopPropagation()} className="block truncate text-sm font-medium hover:text-primary">{item.student.user.name}</Link><div className="truncate text-xs text-muted-foreground">{item.job.title}</div></div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
        {item.student.college && <span className="truncate">{item.student.college.name}</span>}
        {item.student.cgpa && <span>· {Number(item.student.cgpa).toFixed(1)} CGPA</span>}
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        {item.rating && <Badge variant="warning">{"★".repeat(item.rating)}</Badge>}
        {item.interviews[0] && <Badge variant="default">📅 {formatDate(item.interviews[0].scheduledAt, "dd MMM")}</Badge>}
        {item.tags.slice(0, 2).map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
        {item.assignedTo && <Badge variant="secondary">{item.assignedTo.name.split(" ")[0]}</Badge>}
      </div>
    </div>
  );
}

function Draggable({ item }: { item: Item }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id, data: { stage: item.stage } });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)`, zIndex: 50, position: "relative" } : undefined} className="cursor-grab touch-none active:cursor-grabbing">
      <CardView item={item} dragging={isDragging} />
    </div>
  );
}

function Column({ col, items }: { col: StageColumn; items: Item[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  const disabled = col.stage === "OFFER_RELEASED" || col.stage === "WITHDRAWN" || !col.enabled;
  return (
    <div ref={setNodeRef} className={cn("flex w-72 shrink-0 flex-col rounded-[1.6rem] bg-foreground/[0.04] p-2", isOver && !disabled && "bg-brand-teal/10 ring-2 ring-brand-teal/50", isOver && disabled && "ring-2 ring-destructive/40")}>
      <div className="mb-1 flex items-center justify-between rounded-full bg-card px-4 py-2.5 text-sm font-medium shadow-sm ring-1 ring-black/[0.04]"><span className="truncate" title={!col.enabled ? "Turned off in Templates → Hiring stages: candidates already here stay until moved" : undefined}>{col.label}{!col.enabled && <span className="font-normal text-muted-foreground"> (off)</span>}</span><span className="min-w-[1.5rem] rounded-full bg-primary px-2 py-0.5 text-center text-[11px] text-primary-foreground">{items.length}</span></div>
      <div className="flex min-h-[80px] flex-col gap-2">{items.map((i) => <Draggable key={i.id} item={i} />)}</div>
    </div>
  );
}

/**
 * The pipeline board. Dropping a card on a stage with a message (Shortlisted, Assessment, Interview,
 * HR Interview, Rejected) opens the move dialog so the message can be checked and sent.
 */
export function KanbanBoard({ items: initial, stages, templates, companyName }: { items: Item[]; stages: StageSettings; templates: Record<StageMessageKind, StageTemplate>; companyName: string }) {
  const [items, setItems] = React.useState(initial);
  const [dialog, setDialog] = React.useState<{ item: Item; to: StageColumn } | null>(null);
  React.useEffect(() => setItems(initial), [initial]);
  const router = useRouter();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const columns = orderedStages(stages);
  const onDragEnd = async (e: DragEndEvent) => {
    const to = columns.find((c) => c.id === e.over?.id);
    const item = items.find((i) => i.id === e.active.id);
    if (!to || !item || positionOf(item) === to.id) return;
    const check = checkMove(stages, item, to.id);
    if (!check.ok) { toast.error(check.reason); return; }
    if (!to.custom && messageConfigFor(to.stage)) { setDialog({ item, to }); return; }
    const from = { stage: item.stage, customStage: item.customStage };
    const moved = { stage: to.stage, customStage: to.custom?.key ?? null };
    setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, ...moved } : x))); // optimistic
    const r = await moveStageAction(item.id, to.id);
    if (r.ok) { toast.success(`${item.student.user.name} → ${to.label}`); router.refresh(); }
    else { setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, ...from } : x))); toast.error(r.error); }
  };
  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="-mx-4 overflow-x-auto px-4 pb-4">
        <div className="flex gap-3">
          {/* A stage that is turned off keeps its column only while candidates are still in it. */}
          {columns.filter((c) => c.enabled || items.some((i) => positionOf(i) === c.id)).map((c) => (
            <Column key={c.id} col={c} items={items.filter((i) => positionOf(i) === c.id)} />
          ))}
        </div>
      </div>
      {dialog && (
        <MoveStageDialog candidate={{ id: dialog.item.id, name: dialog.item.student.user.name, jobTitle: dialog.item.job.title }} target={dialog.to}
          templates={templates} companyName={companyName} onClose={() => setDialog(null)} />
      )}
    </DndContext>
  );
}
