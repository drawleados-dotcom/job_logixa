import Link from "next/link";
import { cn } from "@/lib/utils";

/** Each part keeps its colour whatever the numbers are; the same hues as the other charts. */
const PARTS = [
  { key: "review", label: "Under review", color: "#4c7ce0" },
  { key: "shortlisted", label: "Shortlisted", color: "#e0a10b" },
  { key: "assessment", label: "Pending assessment", color: "#e8590c" },
  { key: "interview", label: "Interview scheduled", color: "#7c5cdb" },
  { key: "interviewed", label: "Interview completed", color: "#b197fc" },
  { key: "selected", label: "Selected", color: "#029583" },
  { key: "rejected", label: "Not selected", color: "#9f1239" },
  { key: "withdrawn", label: "Withdrawn", color: "#94a3b8" },
] as const;
/** Parts that are one stage on My Applications open it filtered to that stage. */
const STAGE: Partial<Record<(typeof PARTS)[number]["key"], string>> = { assessment: "ASSESSMENT", rejected: "REJECTED", withdrawn: "WITHDRAWN" };
export type ApplicationSplit = Record<(typeof PARTS)[number]["key"], number>;

/** Where the student's applications are now, as a pie with the total in the middle and every part listed beside it. */
export function ApplicationsPie({ split }: { split: ApplicationSplit }) {
  const total = PARTS.reduce((n, p) => n + split[p.key], 0);
  const parts = PARTS.filter((p) => split[p.key] > 0);
  const gap = parts.length > 1 ? 1 : 0; // a sliver of background between two parts
  let start = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-4 xl:gap-x-10 sm:flex-nowrap sm:justify-start">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={total ? `${total} ${total === 1 ? "application" : "applications"}: ${parts.map((p) => `${p.label} ${split[p.key]}`).join(", ")}` : "No applications yet"}>
          {total === 0 && <circle cx="50" cy="50" r="40" fill="none" strokeWidth="18" className="stroke-muted" />}
          {parts.map((p) => {
            const share = (split[p.key] / total) * 100, from = start;
            start += share;
            return (
              <circle key={p.key} cx="50" cy="50" r="40" fill="none" stroke={p.color} strokeWidth="18" pathLength={100} strokeDasharray={`${share - gap} ${100 - share + gap}`} strokeDashoffset={-from} className="transition-opacity hover:opacity-80">
                <title>{`${p.label}: ${split[p.key]} of ${total} (${Math.round(share)}%)`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-3xl font-semibold leading-none tabular-nums">{total}</span>
          <span className="mt-1 text-[11px] text-muted-foreground">{total === 1 ? "application" : "applications"}</span>
        </div>
      </div>
      <ul className="grid w-full min-w-0 max-w-xs gap-x-10 gap-y-0.5 xl:max-w-none xl:grid-cols-2">
        {/* Interview completed is listed only when there is one. A test waiting for the student stands out. */}
        {PARTS.filter((p) => p.key !== "interviewed" || split[p.key] > 0).map((p) => (
          <li key={p.key}>
            <Link href={STAGE[p.key] ? `/student/applications?stage=${STAGE[p.key]}` : "/student/applications"} className={cn("flex items-center gap-2.5 rounded-full px-2 py-1.5 text-sm transition-colors", p.key === "assessment" && split[p.key] > 0 ? "bg-warning/[0.14] font-medium text-warning hover:bg-warning/20" : "hover:bg-muted", !split[p.key] && "text-muted-foreground")}>
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
              <span className="min-w-0 flex-1 leading-tight">{p.label}</span>
              <span className={cn("font-display tabular-nums", split[p.key] > 0 && "font-semibold")}>{split[p.key]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
