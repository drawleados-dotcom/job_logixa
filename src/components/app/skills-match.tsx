import { Check, X } from "lucide-react";
import { HatchBar } from "@/components/ui/misc";
import type { SkillsMatch } from "@/lib/ats/score";
import { cn } from "@/lib/utils";

const tone = (p: number): "teal" | "navy" | "rose" => (p >= 70 ? "teal" : p >= 40 ? "navy" : "rose");

/** Which of the job's skills the resume shows: matched in green, missing in red. `compact`: the skills only, without the rate. */
export function SkillsMatchView({ match, compact }: { match: SkillsMatch; compact?: boolean }) {
  const scored = match.required.length ? match.required : match.other;
  const limit = compact ? 8 : undefined;
  return (
    <div>
      {!compact && <div className="flex items-center gap-3">
        <HatchBar value={match.percent} tone={tone(match.percent)} className="flex-1" label={`Skills match ${match.percent}%`} />
        <div className="w-24 text-right leading-tight">
          <div className="font-display text-xl font-semibold tabular-nums">{match.percent}%</div>
          <div className="text-[11px] text-muted-foreground">{match.matched.length} of {scored.length} skills</div>
        </div>
      </div>}
      {scored.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">The job lists no skills to match against.</p>
      ) : (
        <>
          {match.matched.length > 0 && <Chips label={match.required.length ? "Job skills on your resume" : "Skills on your resume"} items={match.matched.slice(0, limit)} more={limit ? match.matched.length - limit : 0} found />}
          {match.missing.length > 0 && <Chips label="Missing from your resume" items={match.missing.slice(0, limit)} more={limit ? match.missing.length - limit : 0} />}
        </>
      )}
      {!compact && match.required.length > 0 && match.other.length > 0 && (
        <Chips label="Also mentioned in the description" items={match.other.map((k) => k.name)} foundSet={new Set(match.other.filter((k) => k.found).map((k) => k.name))} />
      )}
    </div>
  );
}

function Chips({ label, items, more = 0, found, foundSet }: { label: string; items: string[]; more?: number; found?: boolean; foundSet?: Set<string> }) {
  return (
    <div className="mt-3">
      <div className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((name) => {
          const ok = foundSet ? foundSet.has(name) : found;
          const Icon = ok ? Check : X;
          return (
            <span key={name} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", ok ? "bg-success/[0.12] text-success" : "bg-destructive/10 text-destructive")}>
              <Icon className="h-3 w-3" />{name}
            </span>
          );
        })}
        {more > 0 && <span className="rounded-full bg-muted px-2.5 py-1 text-xs">+{more} more</span>}
      </div>
    </div>
  );
}
