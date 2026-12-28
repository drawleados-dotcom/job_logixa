"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { Award, CalendarClock, ListChecks, MessageSquare, Send, XCircle } from "lucide-react";
import { toast } from "sonner";
import { STUDENT_STAGES, STUDENT_STAGE_LABEL, isActiveStudentStage, type StudentStage } from "@/lib/constants";
import { FilterInput, FilterSelect, StudentStageBadge } from "@/components/app/page";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, formatDate, humanize, timeAgo } from "@/lib/utils";

export type AppRow = {
  key: string; href: string; title: string; company: string; logo: string | null; location: string;
  /** The job's employment type, e.g. FULL_TIME or INTERNSHIP. */
  type: string;
  stage: StudentStage; appliedAt: string | null; updatedAt: string; note: string | null;
  /** Something new from the employer that the student has not opened. */
  unread: boolean;
};

const REFRESH_MS = 30_000;

/** The five cards above the table: each one shows its own applications in the table when clicked. */
type View = "SENT" | "INTERVIEWS" | "OFFERS";
type Tab = "ALL" | "ACTIVE" | View | StudentStage;
type Show = (r: AppRow) => boolean;
const VIEWS: { tab: Tab; label: string; icon: LucideIcon; tone: string; ring: string; show: Show }[] = [
  { tab: "SENT", label: "Applied", icon: Send, tone: "bg-primary/[0.07] text-primary", ring: "ring-primary", show: (r) => r.stage !== "SAVED" },
  { tab: "SHORTLISTED", label: "Shortlisted", icon: ListChecks, tone: "bg-brand-teal/[0.12] text-brand-teal", ring: "ring-brand-teal", show: (r) => r.stage === "SHORTLISTED" },
  { tab: "INTERVIEWS", label: "Interviews", icon: CalendarClock, tone: "bg-warning/[0.14] text-warning", ring: "ring-warning", show: (r) => r.stage === "INTERVIEW_SCHEDULED" || r.stage === "INTERVIEW_COMPLETED" },
  { tab: "OFFERS", label: "Offers", icon: Award, tone: "bg-success/[0.12] text-success", ring: "ring-success", show: (r) => r.stage === "OFFER_RECEIVED" || r.stage === "HIRED" },
  { tab: "REJECTED", label: "Rejected", icon: XCircle, tone: "bg-destructive/10 text-destructive", ring: "ring-destructive", show: (r) => r.stage === "REJECTED" },
];
/** The second tab of the Applied card. The dashboard's "Active applications" opens it with ?stage=ACTIVE. */
const ACTIVE: { tab: Tab; label: string; show: Show } = { tab: "ACTIVE", label: "Active applications", show: (r) => isActiveStudentStage(r.stage) };
const isTab = (v: string | undefined): v is Tab => !!v && (v === ACTIVE.tab || VIEWS.some((x) => x.tab === v) || STUDENT_STAGES.includes(v as StudentStage));
const tabLabel = (tab: Tab) => VIEWS.find((v) => v.tab === tab)?.label ?? (tab === "ALL" ? "your tracker" : STUDENT_STAGE_LABEL[tab as StudentStage]);

const typeLabel = (type: string) => humanize(type).replace(" Time", "-time");
/** "Drawlead · Internship · Chennai", under the role. */
const about = (r: AppRow) => [r.company, r.type === "INTERNSHIP" ? "Internship" : "Job", r.location].filter(Boolean).join(" · ");

const NewUpdate = () => <span className="inline-flex items-center gap-1 rounded-full bg-brand-teal px-2 py-0.5 text-[11px] font-semibold text-white"><MessageSquare aria-hidden="true" className="h-3 w-3" />New update</span>;

type Filters = { q: string; location: string; type: string };

export function ApplicationsTable({ rows, initialStage, initialFilters }: { rows: AppRow[]; initialStage?: string; initialFilters?: Partial<Filters> }) {
  const router = useRouter();
  const [tab, setTab] = React.useState<Tab>(isTab(initialStage) ? initialStage : "ALL");
  const [filters, setFilters] = React.useState<Filters>({ q: "", location: "", type: "", ...initialFilters });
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

  // Keep the selected tab and the filters in the address bar (shareable, survives a reload).
  function remember(values: Record<string, string>) {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(values)) if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    window.history.replaceState(null, "", url);
  }
  function select(next: Tab) {
    setTab(next);
    remember({ stage: next === "ALL" ? "" : next });
  }
  function filter(change: Partial<Filters>) {
    setFilters({ ...filters, ...change });
    remember(change);
  }
  const locations = [...new Set(rows.map((r) => r.location).filter(Boolean))].sort();
  const types = [...new Set(rows.map((r) => r.type))].sort();
  const filtered = !!(filters.q.trim() || filters.location || filters.type);
  const words = filters.q.toLowerCase().split(/\s+/).filter(Boolean);
  // The cards count what the search and filters leave, so a count is always what clicking the card shows.
  const matching = rows.filter((r) => (!filters.location || r.location === filters.location) && (!filters.type || r.type === filters.type)
    && words.every((w) => `${r.title} ${r.company}`.toLowerCase().includes(w)));
  const view = tab === ACTIVE.tab ? ACTIVE : VIEWS.find((v) => v.tab === tab);
  const applied = tab === "SENT" || tab === ACTIVE.tab;
  const visible = tab === "ALL" ? matching : matching.filter(view ? view.show : (r) => r.stage === tab);

  return (
    <>
    {/* Click a card to see its applications in the table; click it again to see everything. */}
    <div role="group" aria-label="Show applications" className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {VIEWS.map((v) => {
        const on = v.tab === "SENT" ? applied : tab === v.tab;
        return (
          <button key={v.tab} type="button" aria-pressed={on} aria-controls="applications-panel" onClick={() => select(on ? "ALL" : v.tab)}
            className={cn("panel flex flex-col p-5 text-left transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", on && `ring-2 ${v.ring}`)}>
            <span className="flex items-center gap-2.5">
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", v.tone)}><v.icon aria-hidden="true" className="h-4 w-4" /></span>
              <span className="truncate text-sm font-medium text-muted-foreground">{v.label}</span>
            </span>
            <span className="mt-4 font-display text-[2rem] font-medium leading-none tracking-tight tabular-nums">{matching.filter(v.show).length}</span>
          </button>
        );
      })}
    </div>

    <div className="panel overflow-hidden">
      <div className="border-b p-4">
        {applied && (
          <Tabs value={tab} onValueChange={(next) => select(next as Tab)} className="mb-4">
            <TabsList variant="soft" aria-label="Applied" className="max-sm:grid max-sm:grid-cols-1">
              <TabsTrigger value="SENT" aria-controls="applications-panel">All applications ({matching.filter((r) => r.stage !== "SAVED").length})</TabsTrigger>
              <TabsTrigger value="ACTIVE" aria-controls="applications-panel">{ACTIVE.label} ({matching.filter(ACTIVE.show).length})</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
        <div role="search" aria-label="Search and filter applications" className="grid grid-cols-2 items-end gap-3 lg:flex">
          <FilterInput label="Search" type="search" placeholder="Search role or company" value={filters.q} onChange={(e) => filter({ q: e.target.value })} className="lg:flex-[2]" />
          <FilterSelect label="Location" allLabel="All locations" options={locations.map((l) => ({ value: l, label: l }))} value={filters.location} onChange={(e) => filter({ location: e.target.value })} className="lg:flex-1" />
          <FilterSelect label="Job type" allLabel="All job types" options={types.map((t) => ({ value: t, label: typeLabel(t) }))} value={filters.type} onChange={(e) => filter({ type: e.target.value })} className="lg:flex-1" />
          <FilterSelect
            label="Status"
            allLabel="All statuses"
            options={STUDENT_STAGES.map((s) => ({ value: s, label: STUDENT_STAGE_LABEL[s] }))}
            value={STUDENT_STAGES.includes(tab as StudentStage) ? tab : ""}
            onChange={(event) => select((event.target.value || "ALL") as Tab)}
            className="max-lg:col-span-2 lg:flex-1"
          />
        </div>
        {(view || filtered) && (
          <p className="mt-3 pl-1 text-sm text-muted-foreground" aria-live="polite">
            Showing {visible.length}{view && <> in <span className="font-medium text-foreground">{view.label}</span></>} · <button type="button" onClick={() => { select("ALL"); filter({ q: "", location: "", type: "" }); }} className="font-medium text-primary hover:underline">Show all</button>
          </p>
        )}
      </div>

      <div id="applications-panel" className="relative overflow-x-auto scrollbar-thin">
        {visible.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-medium">{filtered ? "No applications match your search" : tab === ACTIVE.tab ? "No active applications" : `Nothing in ${tabLabel(tab)} yet`}</p>
            <p className="mt-1 text-sm text-muted-foreground">{filtered ? "Try another role, company, location or job type." : tab === ACTIVE.tab ? "Applications stay here until you are hired, not selected or withdraw." : "Applications appear here as soon as they reach this stage."}</p>
          </div>
        ) : (
          <>
          {/* Phones and tablets: one card per application (two per row on tablets) instead of a wide table. */}
          <ul className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:hidden">
            {visible.map((r) => (
              <li key={r.key} className={cn("relative rounded-2xl border border-border/70 p-4 transition-colors hover:bg-muted/60", moved.has(r.key) && "bg-brand-teal/[0.07]")}>
                <Link href={r.href} className="flex items-start gap-3 after:absolute after:inset-0 after:content-['']">
                  <Avatar name={r.company} src={r.logo} className="h-10 w-10 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.title}</span>
                    <span className="block text-sm text-muted-foreground">{about(r)}</span>
                  </span>
                </Link>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StudentStageBadge stage={r.stage} />
                  {r.unread && <NewUpdate />}
                  {r.note && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarClock className="h-3 w-3" />{r.note}</span>}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">{r.appliedAt ? `Applied ${formatDate(r.appliedAt)}` : "Not applied yet"} · updated {timeAgo(r.updatedAt)}</p>
                {/* The title link covers the card, so this is only its visible cue. */}
                <Button asChild size="sm" variant="outline" className="mt-3 w-full"><span aria-hidden="true">View job</span></Button>
              </li>
            ))}
          </ul>
          <table className="w-full min-w-[720px] text-sm max-lg:hidden">
            <thead>
              <tr className="border-b text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="h-12 pl-6 pr-4">Role</th>
                <th className="px-4">Stage</th>
                <th className="px-4">Applied date</th>
                <th className="px-4">Last update</th>
                <th className="pr-6"><span className="sr-only">Open</span></th>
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
                        <span className="block text-sm text-muted-foreground">{about(r)}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4">
                    <StudentStageBadge stage={r.stage} />
                    {r.unread && <div className="mt-1"><NewUpdate /></div>}
                    {r.note && <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarClock className="h-3 w-3" />{r.note}</div>}
                  </td>
                  <td className="whitespace-nowrap px-4 text-foreground/80">{r.appliedAt ? formatDate(r.appliedAt) : <span className="text-muted-foreground">Not yet</span>}</td>
                  <td className="whitespace-nowrap px-4 text-muted-foreground">{timeAgo(r.updatedAt)}</td>
                  <td className="pr-6 text-right">
                    <Button asChild size="sm" variant="outline" className="group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"><Link href={r.href} aria-label={`View job: ${r.title}`}>View job</Link></Button>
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
