"use client";
import * as React from "react";
import Link from "next/link";
import { ClipboardList, MoreHorizontal, Star, User } from "lucide-react";
import type { StageMessageKind } from "@prisma/client";
import { checkMove, resolveTarget, type StageSettings } from "@/lib/pipeline";
import type { StageTemplate } from "@/lib/stage-messages";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoveStageDialog } from "./move-dialog";
import type { PipelineItem } from "./quick-view";

/** Review, Shortlist, View results and View profile, for one application in the list. */
export function RowActions({ item, stages, templates, companyName, canRecruit, onReview }: {
  item: PipelineItem; stages: StageSettings; templates: Record<StageMessageKind, StageTemplate>; companyName: string; canRecruit: boolean; onReview: () => void;
}) {
  const [shortlisting, setShortlisting] = React.useState(false);
  const name = item.student.user.name;
  const canShortlist = canRecruit && ["NEW", "SCREENING", "ON_HOLD"].includes(item.stage) && checkMove(stages, item, "SHORTLISTED").ok;
  return (
    // The row itself opens the summary; a click here, or in the dialog it opens, must not.
    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Button size="sm" variant="outline" onClick={onReview} aria-label={`Review ${name}`}>Review</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="sm" variant="ghost" className="px-2" aria-label={`More actions for ${name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canShortlist && <DropdownMenuItem onSelect={() => setShortlisting(true)}><Star className="h-4 w-4" /> Shortlist</DropdownMenuItem>}
          <DropdownMenuItem asChild><Link href={`/company/candidates/${item.id}?tab=history`}><ClipboardList className="h-4 w-4" /> View results</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link href={`/company/candidates/${item.id}`}><User className="h-4 w-4" /> View profile</Link></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {shortlisting && <MoveStageDialog candidate={{ id: item.id, name, jobTitle: item.job.title }} target={resolveTarget(stages, "SHORTLISTED")} templates={templates} companyName={companyName} onClose={() => setShortlisting(false)} />}
    </div>
  );
}
