"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarClock, MapPin } from "lucide-react";
import { toast } from "sonner";
import { STUDENT_STAGES, STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import { StatusBadge } from "@/components/app/page";
import { Avatar } from "@/components/ui/misc";
import { cn, formatDate, timeAgo } from "@/lib/utils";

export type AppRow = {
  key: string; href: string; title: string; company: string; logo: string | null; location: string;
  stage: StudentStage; appliedAt: string | null; updatedAt: string; note: string | null;
};

/** The road from saved to hired; the progress bar shows how far along it an application is. */
const PATH: StudentStage[] = ["SAVED", "APPLIED", "UNDER_REVIEW", "SHORTLISTED", "ASSESSMENT", "INTERVIEW_SCHEDULED", "INTERVIEW_COMPLETED", "SELECTED", "OFFER_RECEIVED", "HIRED"];
const CLOSED: StudentStage[] = ["REJECTED", "WITHDRAWN"];
const REFRESH_MS = 30_000;

type Tab = "ALL" | StudentStage;

function StageTrack({ stage }: { stage: StudentStage }) {
  const closed = CLOSED.includes(stage);
  const i = PATH.indexOf(stage);
  const pct = closed ? 100 : Math.round(((i + 1) / PATH.length) * 100);
  return (
    <div className="w-44">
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
  const tabsRef = React.useRef<HTMLDivElement>(null);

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
  React.useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [tab]);

  const count = (s: Tab) => (s === "ALL" ? rows.length : rows.filter((r) => r.stage === s).length);
  const visible = tab === "ALL" ? rows : rows.filter((r) => r.stage === tab);
  const tabs: Tab[] = ["ALL", ...STUDENT_STAGES];

  return (
    <div className="panel overflow-hidden">
      {/* Stage tabs: the table's header. */}
      <div className="border-b p-3">
        <div ref={tabsRef} role="tablist" aria-label="Application stage" className="flex w-full items-center justify-between gap-0.5 overflow-hidden rounded-full bg-primary p-1">
          {tabs.map((s) => {
            const n = count(s);
            const on = tab === s;
            const gained = s !== "ALL" && rows.some((r) => moved.has(r.key) && r.stage === s);
            return (
              <button
                key={s}
                role="tab"
                aria-selected={on}
                aria-controls="applications-panel"
                onClick={() => select(s)}
                className={cn(
                  "flex h-10 min-w-0 shrink items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "bg-card text-foreground shadow-sm" : "text-primary-foreground/75 hover:text-primary-foreground",
                  !on && n === 0 && "text-primary-foreground/40",
                )}
              >
                {on && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
                {s === "ALL" ? "All" : STUDENT_STAGE_LABEL[s]}
                <span className={cn("min-w-[1.25rem] rounded-full px-1 py-0.5 text-center text-[10px] tabular-nums transition-colors", on ? "bg-primary/[0.08] text-primary" : "bg-white/10", gained && "animate-pulse bg-brand-teal text-white")}>{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div id="applications-panel" role="tabpanel" className="relative overflow-x-auto scrollbar-thin">
        {visible.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-medium">Nothing in {tab === "ALL" ? "your tracker" : STUDENT_STAGE_LABEL[tab]} yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Applications appear here as soon as they reach this stage.</p>
          </div>
        ) : (
          <table className="w-full min-w-[960px] text-sm">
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
                    <StatusBadge status={r.stage} />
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
        )}
      </div>
    </div>
  );
}
