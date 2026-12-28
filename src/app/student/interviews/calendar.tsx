"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** An interview on the calendar. `day`: yyyy-MM-dd in its own time zone; `id`: its row's anchor on the page. */
export type Mark = { id: string; day: string; title: string; time: string; state: "upcoming" | "past" };

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pad = (n: number) => String(n).padStart(2, "0");
const ARROW = "flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** A month at a time, opening on the next interview's. A day with an interview is filled and leads to it in the lists. */
export function InterviewCalendar({ marks, today, start }: { marks: Mark[]; today: string; start: string }) {
  // Months are counted from year 0, so the arrows only add and subtract.
  const [month, setMonth] = React.useState(() => Number(start.slice(0, 4)) * 12 + Number(start.slice(5, 7)) - 1);
  const year = Math.floor(month / 12), m = month % 12;
  const title = new Date(Date.UTC(year, m, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
  const cells: (number | null)[] = [...Array<null>(new Date(Date.UTC(year, m, 1)).getUTCDay()).fill(null), ...Array.from({ length: new Date(Date.UTC(year, m + 1, 0)).getUTCDate() }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Previous month" className={ARROW} onClick={() => setMonth(month - 1)}><ChevronLeft className="h-4 w-4" /></button>
        <h3 aria-live="polite" className="text-sm font-semibold">{title}</h3>
        <button type="button" aria-label="Next month" className={ARROW} onClick={() => setMonth(month + 1)}><ChevronRight className="h-4 w-4" /></button>
      </div>
      <table className="mt-3 w-full table-fixed text-center text-sm">
        <thead><tr>{WEEKDAYS.map((d) => <th key={d} scope="col" abbr={d} className="pb-2 text-xs font-medium text-muted-foreground">{d.slice(0, 2)}</th>)}</tr></thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((d, i) => {
                if (!d) return <td key={i} />;
                const day = `${year}-${pad(m + 1)}-${pad(d)}`;
                const on = marks.filter((x) => x.day === day);
                const next = on.find((x) => x.state === "upcoming") ?? on[0];
                const cell = cn("mx-auto flex aspect-square w-full max-w-9 items-center justify-center rounded-full tabular-nums", day === today && "font-semibold ring-1 ring-inset ring-brand-teal text-brand-teal");
                return (
                  <td key={i} className="p-0.5" aria-current={day === today ? "date" : undefined}>
                    {next ? (
                      <a href={`#${next.id}`} title={on.map((x) => `${x.time}, ${x.title}`).join("\n")} aria-label={`${d} ${title}: ${on.map((x) => `${x.state === "past" ? "past " : ""}interview, ${x.title}, ${x.time}`).join("; ")}`}
                        className={cn(cell, "font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", next.state === "upcoming" ? "bg-primary text-primary-foreground hover:bg-primary/85" : "bg-primary/10 text-primary hover:bg-primary/20")}>{d}</a>
                    ) : <span className={cell}>{d}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t pt-4 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-full bg-primary" />Interview</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-full bg-primary/20" />Past</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-full ring-1 ring-inset ring-brand-teal" />Today</li>
      </ul>
    </div>
  );
}
