import Link from "next/link";
import { Check } from "lucide-react";
import type { StrengthSection } from "@/lib/profile-strength";
import { cn } from "@/lib/utils";

/**
 * Profile completion as a ring with the percentage in the middle, and each counted part of the profile listed
 * beside it with its own bar; a part links to its place on My Profile.
 */
export function CompletionPie({ percent, sections }: { percent: number; sections: StrengthSection[] }) {
  const parts = sections.filter((s) => s.counted);
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center lg:gap-10">
      <div className="relative h-44 w-44 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={`Profile ${percent}% complete: ${parts.map((s) => `${s.label} ${s.percent}%`).join(", ")}`}>
          <circle cx="50" cy="50" r="40" fill="none" strokeWidth="14" className="stroke-muted" />
          {percent > 0 && <circle cx="50" cy="50" r="40" fill="none" strokeWidth="14" pathLength={100} strokeDasharray={`${percent} ${100 - percent}`} strokeLinecap={percent < 100 ? "round" : "butt"} className="stroke-primary" />}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-4xl font-semibold leading-none tabular-nums">{percent}%</span>
          <span className="mt-1.5 text-xs text-muted-foreground">complete</span>
        </div>
      </div>
      <ul className="grid w-full min-w-0 gap-x-8 gap-y-1 sm:grid-cols-2">
        {parts.map((s) => (
          <li key={s.id}>
            <Link href={`/student/profile#${s.id}`} className="block rounded-xl px-2 py-1.5 transition-colors hover:bg-muted">
              <span className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium">{s.label}</span>
                {s.done
                  ? <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand-teal"><Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3} />Done</span>
                  : <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{s.percent}%</span>}
              </span>
              <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <span className={cn("block h-full rounded-full", s.done ? "bg-brand-teal" : "bg-primary")} style={{ width: `${s.percent}%` }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
