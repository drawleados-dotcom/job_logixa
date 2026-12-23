"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight, CalendarClock, ListChecks, MapPin, Send, XCircle } from "lucide-react";
import { toast } from "sonner";
import { STUDENT_STAGES, STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import { FilterSelect, StudentStageBadge } from "@/components/app/page";
import { Avatar } from "@/components/ui/misc";
import { cn, formatDate, timeAgo } from "@/lib/utils";

export type AppRow = {
  key: string; href: string; title: string; company: string; logo: string | null; location: string;
  stage: StudentStage; appliedAt: string | null; updatedAt: string; note: string | null;
  /** Has an interview still to come. */
  interview: boolean;
};

/** The road from applying to being hired; the progress bar shows how far along it an application is. A saved job isn't on it yet. */
const PATH: StudentStage[] = ["APPLIED", "UNDER_REVIEW", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_SCHEDULED", "INTERVIEW_COMPLETED", "SELECTED", "OFFER_RECEIVED", "HIRED"];
const CLOSED: StudentStage[] = ["REJECTED", "WITHDRAWN"];
const REFRESH_MS = 30_000;

/** The four cards above the table: each one shows its own applications in the table when clicked. */
type View = "SENT" | "INTERVIEWS";
type Tab = "ALL" | View | StudentStage;
const VIEWS: { tab: Tab; label: string; icon: LucideIcon; tone: string; ring: string; show: (r: AppRow) => boolean }[] = [
  { tab: "SENT", label: "Applied jobs", icon: Send, tone: "bg-primary/[0.07] text-primary", ring: "ring-primary", show: (r) => r.stage !== "SAVED" },
  { tab: "INTERVIEWS", label: "Upcoming interviews", icon: CalendarClock, tone: "bg-warning/[0.14] text-warning", ring: "ring-warning", show: (r) => r.interview },
  { tab: "SHORTLISTED", label: "Shortlisted", icon: ListChecks, tone: "bg-brand-teal/[0.12] text-brand-teal", ring: "ring-brand-teal", show: (r) => r.stage === "SHORTLISTED" },
  { tab: "REJECTED", label: "Rejected", icon: XCircle, tone: "bg-destructive/10 text-destructive", ring: "ring-destructive", show: (r) => r.stage === "REJECTED" },
];
const isTab = (v: string | undefined): v is Tab => !!v && (v === "SENT" || v === "INTERVIEWS" || STUDENT_STAGES.includes(v as StudentStage));
const tabLabel = (tab: Tab, views = VIEWS) => views.find((v) => v.tab === tab)?.label ?? (tab === "ALL" ? "your tracker" : STUDENT_STAGE_LABEL[tab as StudentStage]);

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

/** `noun`: what the page lists when it is filtered by type ("internships"), for the first card: "Applied internships". */
export function ApplicationsTable({ rows, initialStage, noun }: { rows: AppRow[]; initialStage?: string; noun?: string }) {
  const views = noun ? VIEWS.map((v) => (v.tab === "SENT" ? { ...v, label: `Applied ${noun}` } : v)) : VIEWS;
  const router = useRouter();
  const [tab, setTab] = React.useState<Tab>(isTab(initialStage) ? initialStage : "ALL");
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
  const view = views.find((v) => v.tab === tab);
  const visible = tab === "ALL" ? rows : rows.filter(view ? view.show : (r) => r.stage === tab);

  return (
    <>
    {/* Click a card to see its applications in the table; click it again to see everything. */}
    <div role="group" aria-label="Show applications" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {views.map((v) => {
        const on = tab === v.tab;
        return (
          <button key={v.tab} type="button" aria-pressed={on} aria-controls="applications-panel" onClick={() => select(on ? "ALL" : v.tab)}
            className={cn("panel flex flex-col p-5 text-left transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", on && `ring-2 ${v.ring}`)}>
            <span className="flex items-center gap-2.5">
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", v.tone)}><v.icon aria-hidden="true" className="h-4 w-4" /></span>
              <span className="truncate text-sm font-medium text-muted-foreground">{v.label}</span>
            </span>
            <span className="mt-4 font-display text-[2rem] font-medium leading-none tracking-tight tabular-nums">{rows.filter(v.show).length}</span>
            <span className={cn("mt-2 text-xs", on ? "font-medium text-foreground" : "text-muted-foreground")}>{on ? "Showing below · click to show all" : "Click to see them"}</span>
          </button>
        );
      })}
    </div>

    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b p-4">
        <p className="text-sm text-muted-foreground">
          {view ? <>Showing <span className="font-medium text-foreground">{view.label}</span> · <button type="button" onClick={() => select("ALL")} className="font-medium text-primary hover:underline">Show all</button></> : "Filter applications by status"}
        </p>
        <FilterSelect
          label="Status"
          allLabel="All statuses"
          options={STUDENT_STAGES.map((s) => ({ value: s, label: STUDENT_STAGE_LABEL[s] }))}
          value={tab === "ALL" || view && !STUDENT_STAGES.includes(tab as StudentStage) ? "" : tab}
          onChange={(event) => select((event.target.value || "ALL") as Tab)}
          className="w-full sm:w-56"
        />
      </div>

      <div id="applications-panel" className="relative overflow-x-auto scrollbar-thin">
        {visible.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-medium">Nothing in {tabLabel(tab, views)} yet</p>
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
    </>
  );
}
