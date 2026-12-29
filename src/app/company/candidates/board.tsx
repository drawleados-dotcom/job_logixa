"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { DndContext, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, GripVertical } from "lucide-react";
import type { StageMessageKind } from "@prisma/client";
import { checkMove, positionOf, type StageColumn, type StageSettings } from "@/lib/pipeline";
import type { StageTemplate } from "@/lib/stage-messages";
import { cn, timeAgo } from "@/lib/utils";
import { StageControl } from "./[id]/controls";
import { MoveStageDialog } from "./move-dialog";
import { CandidateQuickView, type PipelineItem } from "./quick-view";

const SHOWN = 50;

/** One of the company's hiring stages, how many candidates it holds, and the list of them. */
export type BoardColumn = StageColumn & { count: number; href: string };

type Shared = { stages: StageSettings; templates: Record<StageMessageKind, StageTemplate>; companyName: string };

function CandidateCard({ item, canMove, onOpen, stages, templates, companyName }: Shared & { item: PipelineItem; canMove: boolean; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } = useDraggable({ id: item.id, disabled: !canMove });
  const name = item.student.user.name;
  return (
    <li ref={setNodeRef} style={transform ? { transform: `translate(${transform.x}px,${transform.y}px)`, zIndex: 50, position: "relative" } : undefined}
      className={cn("rounded-xl bg-white p-4 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-shadow hover:shadow-[0_6px_16px_-8px_rgba(15,23,42,0.25)]", isDragging && "shadow-lg")}>
      <div className="flex items-start gap-2">
        {/* The column already says the stage, so the card keeps to who it is and what for. */}
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left" aria-label={`${name}, ${item.job.title}: show details`}>
          <span className="block truncate font-semibold text-foreground">{name}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.job.title}</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground/80" suppressHydrationWarning>Moved here {timeAgo(item.stageChangedAt)}</span>
        </button>
        {canMove && <button type="button" ref={setActivatorNodeRef} {...listeners} {...attributes} aria-label={`Drag ${name} to another stage`} className="-mr-1 -mt-1 cursor-grab touch-none rounded-md p-1 text-muted-foreground/60 hover:bg-muted hover:text-muted-foreground"><GripVertical className="h-4 w-4" /></button>}
      </div>
      <Link href={`/company/candidates/${item.id}`} className="mt-3 inline-flex items-center rounded-full bg-[#dcf5ec] px-3.5 py-1.5 text-xs font-semibold text-[#0b7a57] transition-colors hover:bg-[#c8eedf]" aria-label={`View ${name}'s profile`}>View profile</Link>
      {canMove && <StageControl app={item} candidate={{ id: item.id, name, jobTitle: item.job.title }} stages={stages} templates={templates} companyName={companyName} className="mt-3 h-8 w-full min-w-0 rounded-lg border-slate-200 bg-slate-50 text-xs" />}
    </li>
  );
}

function Column({ id, label, count, href, hidden, children }: { id: string; label: string; count: number; href: string; hidden: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} aria-label={`${label}, ${count}`} className={cn("flex min-h-[26rem] w-64 shrink-0 flex-col rounded-2xl bg-[#e9eef4] p-3 transition-shadow", isOver && "ring-2 ring-[#0b7a57]/40")}>
      <div className="flex items-center justify-between gap-2 px-1 pb-3 pt-1"><h2 className="truncate text-[15px] font-bold text-foreground" title={label}>{label}</h2><span className="min-w-8 shrink-0 rounded-full bg-[#d3efe5] px-2 py-0.5 text-center text-xs font-semibold tabular-nums text-[#0b7a57]">{count}</span></div>
      {count === 0
        ? <p className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-slate-300/70 px-3 py-10 text-center text-xs text-muted-foreground">No candidates</p>
        : <ul className="flex flex-col gap-3">{children}</ul>}
      {hidden > 0 && <Link href={href} className="mt-3 px-1 text-xs font-semibold text-[#0b7a57] hover:underline">{hidden} more in the list</Link>}
    </section>
  );
}

/**
 * Scrolls the board sideways from a scroll bar with arrows above the columns, so it is in reach however tall
 * they are. The bar shows only when there are more columns than fit.
 */
function BoardScroller({ children }: { children: React.ReactNode }) {
  const board = React.useRef<HTMLDivElement>(null);
  const bar = React.useRef<HTMLDivElement>(null);
  // Where each one was last put to follow the other: its own scroll event must not echo back and stop a smooth scroll.
  const followed = React.useRef(new Map<HTMLElement, number>());
  const [overflow, setOverflow] = React.useState(0);
  const [left, setLeft] = React.useState(0);

  // After every render too, as the columns shown can change without the board's own size changing.
  const measure = React.useCallback(() => {
    const el = board.current;
    if (el) setOverflow(el.scrollWidth - el.clientWidth);
  }, []);
  React.useEffect(measure);
  React.useEffect(() => {
    const observer = new ResizeObserver(measure);
    if (board.current) observer.observe(board.current);
    return () => observer.disconnect();
  }, [measure]);

  const follow = (from: HTMLDivElement | null, to: HTMLDivElement | null) => {
    if (!from) return;
    setLeft(from.scrollLeft);
    const echo = followed.current.get(from);
    followed.current.delete(from);
    if (!to || (echo !== undefined && Math.abs(echo - from.scrollLeft) < 1)) return;
    if (Math.abs(to.scrollLeft - from.scrollLeft) < 1) return;
    to.scrollLeft = from.scrollLeft;
    followed.current.set(to, to.scrollLeft);
  };
  const page = (dir: 1 | -1) => board.current?.scrollBy({ left: dir * board.current.clientWidth * 0.7, behavior: "smooth" });
  const arrow = "icon-btn !h-8 !w-8 disabled:pointer-events-none disabled:opacity-40";
  return (
    <>
      {overflow > 1 && (
        <div className="mb-3 flex items-center gap-2">
          <button type="button" onClick={() => page(-1)} disabled={left <= 1} aria-label="Earlier stages" className={arrow}><ChevronLeft /></button>
          <div ref={bar} onScroll={() => follow(bar.current, board.current)} aria-hidden="true" tabIndex={-1}
            className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-primary/50 hover:[&::-webkit-scrollbar-thumb]:bg-primary/70 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-muted [&::-webkit-scrollbar]:h-3">
            <div className="h-px" style={{ width: `calc(100% + ${overflow}px)` }} />
          </div>
          <button type="button" onClick={() => page(1)} disabled={left >= overflow - 1} aria-label="More stages" className={arrow}><ChevronRight /></button>
        </div>
      )}
      <div ref={board} onScroll={() => follow(board.current, bar.current)} className="scrollbar-none -mx-4 overflow-x-auto px-4 pb-4"><div className="flex items-stretch gap-4 rounded-3xl bg-[#f3f6fa] p-4">{children}</div></div>
    </>
  );
}

/**
 * The recruitment pipeline as a board, with a column for each of the company's hiring stages; they scroll
 * sideways when there are more than fit. Dropping a card on a column opens the same move dialog as
 * everywhere else (it can send the stage's message), so nothing changes until it is confirmed.
 */
export function PipelineBoard({ items, columns, canMove, ...shared }: Shared & {
  items: PipelineItem[]; columns: BoardColumn[]; canMove: boolean;
}) {
  const { stages } = shared;
  const [move, setMove] = React.useState<{ item: PipelineItem; target: StageColumn } | null>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const open = items.find((i) => i.id === openId) ?? null;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const onDragEnd = (e: DragEndEvent) => {
    const target = columns.find((c) => c.id === e.over?.id);
    const item = items.find((i) => i.id === e.active.id);
    if (!target || !item || positionOf(item) === target.id) return;
    const check = checkMove(stages, item, target.id);
    if (check.ok) setMove({ item, target });
    else toast.error(check.reason);
  };
  return (
    <DndContext id="pipeline-board" sensors={sensors} collisionDetection={pointerWithin} onDragEnd={onDragEnd}>
      <BoardScroller>
        {columns.map((c) => {
          const mine = items.filter((i) => positionOf(i) === c.id);
          return (
            <Column key={c.id} id={c.id} label={c.label} count={c.count} href={c.href} hidden={c.count - Math.min(mine.length, SHOWN)}>
              {mine.slice(0, SHOWN).map((i) => <CandidateCard key={i.id} item={i} canMove={canMove} onOpen={() => setOpenId(i.id)} {...shared} />)}
            </Column>
          );
        })}
      </BoardScroller>
      {move && <MoveStageDialog candidate={{ id: move.item.id, name: move.item.student.user.name, jobTitle: move.item.job.title }} target={move.target} templates={shared.templates} companyName={shared.companyName} onClose={() => setMove(null)} />}
      {open && <CandidateQuickView item={open} {...shared} onClose={() => setOpenId(null)} />}
    </DndContext>
  );
}
