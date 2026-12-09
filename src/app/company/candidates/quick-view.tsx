"use client";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, Mail, Phone, Star } from "lucide-react";
import type { ApplicationStage, InterviewRound, StageMessageKind } from "@prisma/client";
import { ROUND_LABEL } from "@/lib/constants";
import { stageName, type StageSettings } from "@/lib/pipeline";
import type { StageTemplate } from "@/lib/stage-messages";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/app/page";
import { formatDate, formatDateTime } from "@/lib/utils";
import { StageControl } from "./[id]/controls";

/** A row of the candidates list, as the page passes it to the browser (dates as strings). */
export type PipelineItem = {
  id: string;
  stage: ApplicationStage;
  customStage: string | null;
  source: string;
  appliedAt: string;
  stageChangedAt: string;
  rating: number | null;
  job: { id: string; title: string };
  assignedTo: { id: string; name: string } | null;
  interviews: { scheduledAt: string; round: InterviewRound }[];
  student: {
    skills: string[]; cgpa: number | null; graduationYear: number | null; degree: string | null; branch: string | null;
    phone: string | null; city: string | null; state: string | null; collegeName: string | null;
    user: { name: string; email: string }; college: { name: string } | null;
  };
};

const SOURCE_LABEL: Record<string, string> = { DIRECT: "Direct", CAMPUS_DRIVE: "Campus drive", COLLEGE_SHARE: "College share" };
const MAX_SKILLS = 10;

/** A short summary of a candidate, opened from the candidates list, with Move to stage. The full profile opens from "View details". */
export function CandidateQuickView({ item, stages, templates, companyName, onClose }: {
  item: PipelineItem;
  stages: StageSettings;
  templates: Record<StageMessageKind, StageTemplate>;
  companyName: string;
  onClose: () => void;
}) {
  const s = item.student;
  const college = s.college?.name ?? s.collegeName;
  const degree = [s.degree, s.branch].filter(Boolean).join(" · ");
  const place = [s.city, s.state].filter(Boolean).join(", ");
  const next = item.interviews[0];
  const facts: [string, React.ReactNode][] = [
    ["College", college ?? "—"],
    ["Degree", degree || "—"],
    ["Graduation", s.graduationYear ?? "—"],
    ["CGPA", s.cgpa ? Number(s.cgpa).toFixed(2) : "—"],
    ["Location", place || "—"],
    ["Source", SOURCE_LABEL[item.source] ?? item.source],
    ["Assigned to", item.assignedTo?.name ?? "Unassigned"],
    ["Rating", item.rating ? <span className="inline-flex gap-0.5" aria-label={`${item.rating} of 5`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} aria-hidden="true" className={n <= item.rating! ? "h-3.5 w-3.5 fill-warning text-warning" : "h-3.5 w-3.5 text-muted-foreground/40"} />)}</span> : "Not rated"],
  ];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] grid-cols-1 gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <DialogHeader className="flex-row items-start gap-3 space-y-0 border-b p-5 pr-12 text-left">
          <Avatar name={s.user.name} className="h-12 w-12 shrink-0 rounded-2xl text-sm" />
          <div className="min-w-0 flex-1 space-y-1">
            <DialogTitle className="truncate text-lg">{s.user.name}</DialogTitle>
            <DialogDescription className="truncate">{item.job.title} · Applied {formatDate(item.appliedAt)}</DialogDescription>
            <StatusBadge status={item.stage} label={stageName(stages, item)} />
          </div>
        </DialogHeader>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            <a href={`mailto:${s.user.email}`} className="inline-flex min-w-0 items-center gap-1.5 text-primary hover:underline"><Mail aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="truncate">{s.user.email}</span></a>
            {s.phone && <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1.5 text-primary hover:underline"><Phone aria-hidden="true" className="h-4 w-4" />{s.phone}</a>}
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl bg-muted/50 p-4 text-sm">
            {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[11px] text-muted-foreground">{k}</dt><dd className="truncate font-medium">{v}</dd></div>)}
          </dl>

          {next && (
            <p className="flex items-center gap-2 rounded-2xl bg-primary/[0.06] px-3 py-2 text-sm">
              <CalendarClock aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
              <span><b>{ROUND_LABEL[next.round]}</b> · {formatDateTime(next.scheduledAt)}</span>
            </p>
          )}

          {s.skills.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] text-muted-foreground">Skills</p>
              <ul className="flex flex-wrap gap-1.5">
                {s.skills.slice(0, MAX_SKILLS).map((k) => <li key={k} className="rounded-full bg-muted px-2.5 py-1 text-xs">{k}</li>)}
                {s.skills.length > MAX_SKILLS && <li className="rounded-full px-2 py-1 text-xs text-muted-foreground">+{s.skills.length - MAX_SKILLS} more</li>}
              </ul>
            </div>
          )}
        </div>

        <footer className="flex flex-col gap-2 border-t bg-muted/30 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <StageControl app={item} candidate={{ id: item.id, name: s.user.name, jobTitle: item.job.title }} stages={stages} templates={templates} companyName={companyName} onMoved={onClose} className="w-full" />
          </div>
          <Button asChild className="shrink-0"><Link href={`/company/candidates/${item.id}`}>View details <ArrowUpRight /></Link></Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
