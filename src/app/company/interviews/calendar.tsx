import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, dayKey, dayLabel, monthGrid } from "@/lib/calendar-days";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Item = { id: string; name: string; scheduledAt: Date; timezone: string };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const time = (i: Item) => new Intl.DateTimeFormat("en-IN", { timeZone: i.timezone, hour: "numeric", minute: "2-digit" }).format(i.scheduledAt);

/** A month of interviews. Choosing a day lists that day's interviews below; the arrows change month. */
export function InterviewCalendar({ month, day, today, items, href }: {
  month: string; day: string | null; today: string; items: Item[];
  /** This page with other search parameters; a null one is dropped. */
  href: (params: Record<string, string | null>) => string;
}) {
  const byDay = new Map<string, Item[]>();
  for (const i of items) { const k = dayKey(i.scheduledAt, i.timezone); byDay.set(k, [...(byDay.get(k) ?? []), i]); }
  return (
    <Card className="mb-6 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{dayLabel(`${month}-01`, { month: "long", year: "numeric" })}</h2>
        <nav aria-label="Calendar month" className="flex items-center gap-1">
          <Link scroll={false} href={href({ month: addMonths(month, -1), day: null })} aria-label="Previous month" className="icon-btn h-9 w-9"><ChevronLeft className="h-4 w-4" /></Link>
          <Link scroll={false} href={href({ month: null, day: null })} className="rounded-full px-3 py-1.5 text-sm font-medium text-primary hover:bg-muted">Today</Link>
          <Link scroll={false} href={href({ month: addMonths(month, 1), day: null })} aria-label="Next month" className="icon-btn h-9 w-9"><ChevronRight className="h-4 w-4" /></Link>
        </nav>
      </div>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1 pb-1 text-center text-xs font-medium text-muted-foreground">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
      <ol className="grid grid-cols-7 gap-1">
        {monthGrid(month).map((d) => {
          const list = byDay.get(d) ?? [];
          const selected = d === day;
          return (
            <li key={d}>
              <Link scroll={false} href={href(selected ? { day: null, month } : { day: d, month, when: null })} aria-current={selected ? "date" : undefined}
                aria-label={`${dayLabel(d)}, ${list.length} ${list.length === 1 ? "interview" : "interviews"}`}
                className={cn("flex h-12 flex-col rounded-xl border border-border/50 p-1 text-left hover:bg-muted/60 lg:h-24 lg:p-2", list.length > 0 && "bg-primary/[0.06]", !d.startsWith(month) && "opacity-40", selected && "border-primary ring-1 ring-primary")}>
                <span className={cn("flex h-6 w-6 items-center justify-center self-center rounded-full text-xs font-medium tabular-nums lg:self-start", d === today && "bg-primary text-primary-foreground")}>{Number(d.slice(8))}</span>
                {list.length > 0 && <span className="self-center text-[11px] font-semibold leading-none text-primary lg:hidden">{list.length}</span>}
                <span className="mt-1 hidden min-w-0 space-y-0.5 lg:block">
                  {list.slice(0, 2).map((i) => <span key={i.id} className="block truncate text-[11px] leading-tight text-primary">{time(i)} {i.name}</span>)}
                  {list.length > 2 && <span className="block text-[11px] leading-tight text-muted-foreground">+{list.length - 2} more</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
