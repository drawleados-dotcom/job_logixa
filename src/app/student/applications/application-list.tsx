"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Download, Search } from "lucide-react";
import { toast } from "sonner";
import { STUDENT_STAGES, STUDENT_STAGE_LABEL, type StudentStage } from "@/lib/constants";
import { StudentStageBadge } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type AppRow = {
  id: string; title: string; company: string; internship: boolean; stage: StudentStage; appliedAt: string; updatedAt: string;
  /** The date that matters now: the coming interview, or the last update. */
  date: { label: string; text: string };
};

const REFRESH_MS = 30_000;
const STAGES = STUDENT_STAGES.filter((s) => s !== "SAVED");
const AFTER_INTERVIEW: StudentStage[] = ["INTERVIEW_COMPLETED", "SELECTED", "OFFER_RECEIVED", "HIRED"];

/** The overview: how many applications got this far, counted as on the dashboard. Clicking one lists them. */
const OVERVIEW: { key: string; label: string; status: string; stages: readonly StudentStage[] }[] = [
  { key: "", label: "Applied", status: "All", stages: STAGES },
  { key: "REACHED_SHORTLIST", label: "Shortlisted", status: "Shortlisted or further", stages: ["SHORTLISTED", "ASSESSMENT", "INTERVIEW_SCHEDULED", ...AFTER_INTERVIEW] },
  { key: "INTERVIEWS", label: "Interviews", status: "Interview or further", stages: ["INTERVIEW_SCHEDULED", ...AFTER_INTERVIEW] },
  { key: "OFFERS", label: "Offers", status: "Offers", stages: ["OFFER_RECEIVED", "HIRED"] },
];
const SORTS = { recent: "Recent", applied: "Date applied", company: "Employer" } as const;
type Filters = { stage: string; type: string; q: string; sort: string };

const TITLE = "text-xl font-semibold text-primary";
const SELECT = "h-11 w-full rounded-xl border-0 bg-muted pl-4 text-sm";

export function ApplicationList({ rows, initial }: { rows: AppRow[]; initial: Partial<Filters> }) {
  const router = useRouter();
  const [f, setF] = React.useState<Filters>({
    stage: initial.stage && (STAGES.includes(initial.stage as never) || OVERVIEW.some((o) => o.key === initial.stage)) ? initial.stage : "",
    type: initial.type === "job" || initial.type === "internship" ? initial.type : "", q: initial.q ?? "", sort: initial.sort && initial.sort in SORTS ? initial.sort : "recent",
  });
  const [moved, setMoved] = React.useState<Set<string>>(new Set());

  // Stages change on the employer's side: refresh while the page is open and visible.
  React.useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, REFRESH_MS);
    return () => clearInterval(t);
  }, [router]);

  // An application that moved since the last refresh: say so, and highlight it.
  const previous = React.useRef(new Map(rows.map((r) => [r.id, r.stage])));
  React.useEffect(() => {
    const changed = rows.filter((r) => previous.current.has(r.id) && previous.current.get(r.id) !== r.stage);
    previous.current = new Map(rows.map((r) => [r.id, r.stage]));
    if (!changed.length) return;
    for (const r of changed) toast.info(`${r.title} at ${r.company} moved to ${STUDENT_STAGE_LABEL[r.stage]}`);
    setMoved(new Set(changed.map((r) => r.id)));
    const t = setTimeout(() => setMoved(new Set()), 6000);
    return () => clearTimeout(t);
  }, [rows]);

  // The filters are kept in the address bar (shareable, survive a reload).
  function set(change: Partial<Filters>) {
    const next = { ...f, ...change };
    setF(next);
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(next)) if (v && !(k === "sort" && v === "recent")) url.searchParams.set(k, v); else url.searchParams.delete(k);
    window.history.replaceState(null, "", url);
  }

  const group = OVERVIEW.find((o) => o.key === f.stage);
  const q = f.q.trim().toLowerCase();
  const visible = rows
    .filter((r) => (group ? group.stages.includes(r.stage) : r.stage === f.stage) && (!f.type || r.internship === (f.type === "internship")) && (!q || `${r.title} ${r.company}`.toLowerCase().includes(q)))
    .sort((a, b) => (f.sort === "company" ? a.company.localeCompare(b.company) : f.sort === "applied" ? b.appliedAt.localeCompare(a.appliedAt) : 0) || b.updatedAt.localeCompare(a.updatedAt));
  const filtered = !!(f.stage || f.type || q);

  return (
    <>
      <section className="panel mb-5 p-5 sm:p-6">
        <h2 className={TITLE}>Application overview</h2>
        <div role="group" aria-label="Show applications" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {OVERVIEW.map((o) => (
            <button key={o.label} type="button" aria-pressed={f.stage === o.key} onClick={() => set({ stage: o.key })}
              className={cn("flex items-center justify-between gap-2 rounded-xl bg-muted px-4 py-3 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", o.key && f.stage === o.key && "ring-2 ring-primary")}>
              <span className="min-w-0 text-sm text-muted-foreground">{o.label}</span>
              <span className="text-2xl font-semibold tabular-nums text-primary">{rows.filter((r) => o.stages.includes(r.stage)).length}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel mb-7 p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-primary">Search &amp; filter applications</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_16rem_10rem_12rem]">
          <div className="relative sm:col-span-3 xl:col-span-1">
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} aria-label="Search role or employer" placeholder="Search role or employer..."
              className="h-11 w-full rounded-xl bg-muted pl-11 pr-4 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/40" />
          </div>
          <NativeSelect value={f.stage} onChange={(e) => set({ stage: e.target.value })} aria-label="Status" className={SELECT}>
            <option value="">Status: All</option>
            {group?.key && <option value={group.key}>Status: {group.status}</option>}
            {STAGES.map((s) => <option key={s} value={s}>Status: {STUDENT_STAGE_LABEL[s]}</option>)}
          </NativeSelect>
          <NativeSelect value={f.type} onChange={(e) => set({ type: e.target.value })} aria-label="Type" className={SELECT}>
            <option value="">Type: All</option>
            <option value="job">Type: Jobs</option>
            <option value="internship">Type: Internships</option>
          </NativeSelect>
          <NativeSelect value={f.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort" className={SELECT}>
            {Object.entries(SORTS).map(([v, label]) => <option key={v} value={v}>Sort: {label}</option>)}
          </NativeSelect>
        </div>
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-primary sm:text-2xl">{filtered ? `${visible.length} of ${rows.length} applications` : "Recent applications"}</h2>
        <a href="/api/export/my-applications" download className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal hover:underline"><Download aria-hidden="true" className="h-4 w-4" />Export history</a>
      </div>
      {visible.length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-medium">No applications match</p>
          <Button variant="outline" className="mt-4 rounded-xl" onClick={() => set({ stage: "", type: "", q: "" })}>Show all applications</Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((r) => (
            <li key={r.id} className={cn("panel grid items-center gap-x-6 gap-y-3 p-5 transition-[box-shadow,background-color] hover:shadow-lg sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6 lg:grid-cols-[minmax(0,1fr)_12rem_9rem_auto]", moved.has(r.id) && "bg-brand-teal/[0.07]")}>
              <div className="min-w-0">
                <h3 className="break-words text-lg font-semibold leading-snug text-primary"><Link href={`/student/applications/${r.id}`} className="hover:underline">{r.title}</Link></h3>
                <p className="mt-1 text-sm text-muted-foreground">{r.company} | {r.internship ? "Internship" : "Job"}</p>
              </div>
              <div className="sm:justify-self-end lg:justify-self-start"><StudentStageBadge stage={r.stage} className="px-3 py-1.5 text-sm" /></div>
              <p className="text-sm"><span className="text-muted-foreground">{r.date.label}</span> <span className="whitespace-nowrap lg:block">{r.date.text}</span></p>
              <Button asChild className="rounded-xl sm:justify-self-end"><Link href={`/student/applications/${r.id}`} aria-label={`View details of ${r.title} at ${r.company}`}>View Details <ChevronRight /></Link></Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
