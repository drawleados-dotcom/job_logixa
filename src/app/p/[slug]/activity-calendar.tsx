"use client";
import * as React from "react";
import { NativeSelect } from "@/components/ui/input";
import { ACTIVITY_KINDS, activityYear, activityYears, type ActivityKind, type ProfileActivity } from "@/lib/public-profile";
import { cn } from "@/lib/utils";

const SHADE = ["bg-brand-teal/10", "bg-brand-teal/40", "bg-brand-teal/70", "bg-brand-teal"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** From the text, so the day is the same in every time zone. */
const dayLabel = (day: string) => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;

/** A year of the student's projects, certificates, experience and achievements, one square a day. */
export function ActivityCalendar({ activity, today }: { activity: ProfileActivity[]; today: string }) {
  const years = activityYears(activity, today);
  const [year, setYear] = React.useState(years[0]!);
  const [kind, setKind] = React.useState<ActivityKind | "all">("all");
  const { weeks, total, activeDays, bestStreak } = activityYear(activity, year, kind);
  // Narrow screens show part of the year: start at the latest weeks of this year.
  const scroller = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = String(year) === today.slice(0, 4) ? (el.scrollWidth * Number(today.slice(5, 7))) / 12 - el.clientWidth : 0;
  }, [year, today]);

  return (
    <section aria-labelledby="activity" className="panel p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="activity" className="font-display text-lg font-semibold tracking-tight">Activity</h2>
        <NativeSelect aria-label="Year" value={String(year)} onChange={(e) => setYear(Number(e.target.value))} className="w-28">
          {years.map((y) => <option key={y} value={String(y)}>{String(y)}</option>)}
        </NativeSelect>
      </div>
      <div role="group" aria-label="Show" className="mt-4 flex flex-wrap gap-2">
        {[{ id: "all" as const, label: "All" }, ...ACTIVITY_KINDS].map((k) => (
          <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}
            className={cn("h-9 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", kind === k.id ? "bg-primary text-primary-foreground" : "border bg-card hover:bg-muted")}>{k.label}</button>
        ))}
      </div>
      <div ref={scroller} className="mt-5 overflow-x-auto pb-2 scrollbar-thin" tabIndex={0} role="group" aria-label={`${total} ${total === 1 ? "update" : "updates"} on ${activeDays} ${activeDays === 1 ? "day" : "days"} in ${year}`}>
        <div className="flex min-w-[46rem] gap-[3px]">
          {weeks.map((week, i) => {
            const month = week.find((d) => d?.day.endsWith("-01"))?.day.slice(5, 7);
            return (
              <div key={i} className="min-w-0 flex-1">
                <div className="grid gap-[3px]">
                  {week.map((d, n) => (
                    <span key={n} title={d && d.day <= today ? `${dayLabel(d.day)}: ${d.count || "no"} ${d.count === 1 ? "update" : "updates"}` : undefined}
                      className={cn("aspect-square rounded-[3px]", d && (d.day > today ? "bg-muted" : SHADE[Math.min(d.count, 3)]))} />
                  ))}
                </div>
                <div className="mt-2 h-4 whitespace-nowrap text-[11px] text-muted-foreground">{month && MONTHS[Number(month) - 1]}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          {[[total, `Updates in ${year}`], [activeDays, "Active days"], [bestStreak, "Best streak (days)"]].map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd></div>
          ))}
        </dl>
        <div aria-hidden="true" className="flex items-center gap-1.5 text-xs text-muted-foreground">Less {SHADE.map((s) => <span key={s} className={cn("h-3.5 w-3.5 rounded-[3px]", s)} />)} More</div>
      </div>
    </section>
  );
}
