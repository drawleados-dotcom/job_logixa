"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import type { ApplicationStage } from "@prisma/client";
import { PIPELINE, SIDE_STAGES, STAGE_LABEL, canRecruiterMove } from "@/lib/constants";
import { moveStageAction } from "@/server/actions/company";
import { Avatar } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";

type Item = { id: string; stage: ApplicationStage; rating: number | null; tags: string[]; job: { title: string }; student: { user: { name: string }; college: { name: string } | null; cgpa: string | null }; assignedTo: { name: string } | null; interviews: { scheduledAt: string }[] };

function CardView({ item, dragging }: { item: Item; dragging?: boolean }) {
  return (
    <div className={cn("rounded-lg border bg-card p-3 shadow-sm", dragging && "rotate-2 shadow-lg ring-2 ring-primary")}>
      <div className="flex items-center gap-2">
        <Avatar name={item.student.user.name} className="h-7 w-7 text-[10px]" />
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

function Column({ stage, items }: { stage: ApplicationStage; items: Item[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const disabled = stage === "OFFER_RELEASED" || stage === "WITHDRAWN";
  return (
    <div ref={setNodeRef} className={cn("flex w-64 shrink-0 flex-col rounded-xl bg-muted/50 p-2", isOver && !disabled && "bg-accent ring-2 ring-primary/40", isOver && disabled && "ring-2 ring-destructive/40")}>
      <div className="flex items-center justify-between px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><span>{STAGE_LABEL[stage]}</span><span className="rounded-full bg-background px-2">{items.length}</span></div>
      <div className="flex min-h-[80px] flex-col gap-2">{items.map((i) => <Draggable key={i.id} item={i} />)}</div>
    </div>
  );
}

export function KanbanBoard({ items: initial }: { items: Item[] }) {
  const [items, setItems] = React.useState(initial);
  React.useEffect(() => setItems(initial), [initial]);
  const router = useRouter();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const onDragEnd = async (e: DragEndEvent) => {
    const to = e.over?.id as ApplicationStage | undefined;
    const item = items.find((i) => i.id === e.active.id);
    if (!to || !item || item.stage === to) return;
    const check = canRecruiterMove(item.stage, to);
    if (!check.ok) { toast.error(check.reason); return; }
    const from = item.stage;
    setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, stage: to } : x))); // optimistic
    const r = await moveStageAction(item.id, to);
    if (r.ok) { toast.success(`${item.student.user.name} → ${STAGE_LABEL[to]}`); router.refresh(); }
    else { setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, stage: from } : x))); toast.error(r.error); }
  };
  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="-mx-4 overflow-x-auto px-4 pb-4">
        <div className="flex gap-3">
          {[...PIPELINE, ...SIDE_STAGES].map((s) => <Column key={s} stage={s} items={items.filter((i) => i.stage === s)} />)}
        </div>
      </div>
    </DndContext>
  );
}
