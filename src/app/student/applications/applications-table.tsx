"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarClock, MapPin } from "lucide-react";
import { toast } from "sonner";
import { STUDENT_STAGES, STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import { FilterSelect, StudentStageBadge } from "@/components/app/page";
import { Avatar } from "@/components/ui/misc";
import { cn, formatDate, timeAgo } from "@/lib/utils";

export type AppRow = {
  key: string; href: string; title: string; company: string; logo: string | null; location: string;
  stage: StudentStage; appliedAt: string | null; updatedAt: string; note: string | null;
};

/** The road from applying to being hired; the progress bar shows how far along it an application is. A saved job isn't on it yet. */
const PATH: StudentStage[] = ["APPLIED", "UNDER_REVIEW", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_SCHEDULED", "INTERVIEW_COMPLETED", "SELECTED", "OFFER_RECEIVED", "HIRED"];
const CLOSED: StudentStage[] = ["REJECTED", "WITHDRAWN"];
const REFRESH_MS = 30_000;

type Tab = "ALL" | StudentStage;

function StageTrack({ stage, className = "w-44" }: { stage: StudentStage; className?: string }) {
  if (stage === "SAVED") return (
    <div className={className}>
      <div aria-hidden="true" className="h-6 rounded-full bg-foreground/[0.04]" />
      <div className="mt-1 text-[11px] text-muted-foreground">Starts when you apply</div>
    </div>
  );
  const closed = CLOSED.includes(stage);
  const i = PATH.indexOf(stage);
  const pct = closed ? 100 : Math.round(((i + 1) / PATH.length) * 100);
  return (
    <div className={className}>
      <div className="h-6 rounded-full bg-foreground/[0.04] p-0.5" role="progressbar" aria-valuenow={closed ? undefined : i + 1} aria-valuemin={1} aria-valuemax={PATH.length} aria-label={closed ? STUDENT_STAGE_LABEL[stage] : `Step ${i + 1} of ${PATH.length}`}>
        <div
          className={cn("hatch h-full rounded-full border transition-[width] duration-1000 ease-out", closed ? "border-destructive/30 bg-destructive/[0.05] text-destructive/30" : stage === "HIRED" || stage === "OFFER_RECEIVED" ? "border-brand-teal/60 bg-brand-teal/15 text-brand-teal/50" : "border-primary/30 bg-primary/[0.05] text-primary/30")}
          style={{ width: `${Math.max(pct, 10)}%` }}
        />
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">{closed ? "Closed" : `Step ${i + 1} of ${PATH.length}`}</div>
    </div>
  );
}

export function ApplicationsTable({ rows, initialStage }: { rows: AppRow[]; initialStage?: string }) {
  const router = useRouter();
  const [tab, setTab] = React.useState<Tab>(STUDENT_STAGES.includes(initialStage as StudentStage) ? (initialStage as StudentStage) : "ALL");
  const [moved, setMoved] = React.useState<Set<string>>(new Set());

  // Stages change on the employer's side: refresh while the page is open and visible.
  React.useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, REFRESH_MS);
    return () => clearInterval(t);
  }, [router]);

  // An application that moved since the last refresh: say so, and highlight it in its new tab.
  const previous = React.useRef(new Map(rows.map((r) => [r.key, r.stage])));
  React.useEffect(() => {
    const changed = rows.filter((r) => previous.current.has(r.key) && previous.current.get(r.key) !== r.stage);
    previous.current = new Map(rows.map((r) => [r.key, r.stage]));
    if (!changed.length) return;
    for (const r of changed) toast.info(`${r.title} at ${r.company} moved to ${STUDENT_STAGE_LABEL[r.stage]}`);
    setMoved(new Set(changed.map((r) => r.key)));
    const t = setTimeout(() => setMoved(new Set()), 6000);
    return () => clearTimeout(t);
  }, [rows]);

  // Keep the selected tab in the address bar (shareable, survives a reload).
  function select(next: Tab) {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "ALL") url.searchParams.delete("stage"); else url.searchParams.set("stage", next);
    window.history.replaceState(null, "", url);
  }
  const visible = tab === "ALL" ? rows : rows.filter((r) => r.stage === tab);

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b p-4">
        <p className="text-sm text-muted-foreground">Filter applications by status</p>
        <FilterSelect
          label="Status"
          allLabel="All statuses"
          options={STUDENT_STAGES.map((s) => ({ value: s, label: STUDENT_STAGE_LABEL[s] }))}
          value={tab === "ALL" ? "" : tab}
          onChange={(event) => select((event.target.value || "ALL") as Tab)}
          className="w-full sm:w-56"
        />
      </div>

      <div id="applications-panel" className="relative overflow-x-auto scrollbar-thin">
        {visible.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-medium">Nothing in {tab === "ALL" ? "your tracker" : STUDENT_STAGE_LABEL[tab]} yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Applications appear here as soon as they reach this stage.</p>
          </div>
        ) : (
          <>
          {/* Phones and tablets: one card per application (two per row on tablets) instead of a 960px table. */}
          <ul className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:hidden">
            {visible.map((r) => (
              <li key={r.key} className={cn("relative rounded-2xl border border-border/70 p-4 transition-colors hover:bg-muted/60", moved.has(r.key) && "bg-brand-teal/[0.07]")}>
                <Link href={r.href} className="flex items-start gap-3 after:absolute after:inset-0 after:content-['']">
                  <Avatar name={r.company} src={r.logo} className="h-10 w-10 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.title}</span>
                    <span className="block truncate text-sm text-foreground/80">{r.company}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{r.location}</span></span>
                  </span>
                </Link>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StudentStageBadge stage={r.stage} />
                  {r.note && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarClock className="h-3 w-3" />{r.note}</span>}
                </div>
                <StageTrack stage={r.stage} className="mt-3 w-full" />
                <p className="mt-2 text-xs text-muted-foreground">{r.appliedAt ? `Applied ${formatDate(r.appliedAt)}` : "Not applied yet"} · updated {timeAgo(r.updatedAt)}</p>
              </li>
            ))}
          </ul>
          <table className="w-full min-w-[960px] text-sm max-lg:hidden">
            <thead>
              <tr className="border-b text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="h-12 pl-6 pr-4">Job</th>
                <th className="px-4">Company</th>
                <th className="px-4">Stage</th>
                <th className="px-4">Progress</th>
                <th className="px-4">Applied</th>
                <th className="px-4">Last update</th>
                <th className="w-14 pr-6"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r, i) => (
                <tr
                  key={r.key}
                  style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }}
                  className={cn("group animate-rise border-b border-border/70 transition-colors last:border-0 hover:bg-muted/60", moved.has(r.key) && "bg-brand-teal/[0.07]")}
                >
                  <td className="py-4 pl-6 pr-4">
                    <Link href={r.href} className="flex items-center gap-3">
                      <Avatar name={r.company} src={r.logo} className="h-10 w-10 rounded-xl" />
                      <span className="min-w-0">
                        <span className="block font-semibold group-hover:text-primary">{r.title}</span>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{r.location}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 text-foreground/80">{r.company}</td>
                  <td className="px-4">
                    <StudentStageBadge stage={r.stage} />
                    {r.note && <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarClock className="h-3 w-3" />{r.note}</div>}
                  </td>
                  <td className="px-4"><StageTrack stage={r.stage} /></td>
                  <td className="whitespace-nowrap px-4 text-foreground/80">{r.appliedAt ? formatDate(r.appliedAt) : <span className="text-muted-foreground">Not yet</span>}</td>
                  <td className="whitespace-nowrap px-4 text-muted-foreground">{timeAgo(r.updatedAt)}</td>
                  <td className="pr-6">
                    <Link href={r.href} aria-label={`Open ${r.title}`} className="icon-btn h-9 w-9 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"><ArrowUpRight /></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </>
        )}
      </div>
    </div>
  );
}
