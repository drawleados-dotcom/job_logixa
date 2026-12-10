"use client";
import * as React from "react";
import * as P from "@radix-ui/react-popover";
import { addMonths, addYears, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, parseISO, setMonth as withMonth, setYear as withYear, startOfMonth, startOfWeek, subMonths, subYears } from "date-fns";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** Years shown at once when picking a year. */
const YEARS_PER_PAGE = 12;

/**
 * A themed date field storing the same YYYY-MM-DD value as a native date input. In the calendar,
 * the month and the year in the header open a month grid and a year grid, so a date far away (a
 * date of birth, say) takes a few clicks instead of one click per month.
 */
export function DatePicker({ value, onChange, label = "Choose date" }: { value: string; onChange: (value: string) => void; label?: string }) {
  const validSelected = React.useMemo(() => {
    if (!value) return null;
    const parsed = parseISO(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [value]);
  const [open, setOpen] = React.useState(false);
  const [month, setMonth] = React.useState(() => startOfMonth(validSelected ?? new Date()));
  // What the calendar shows: the days of `month`, the months of its year, or a page of years.
  const [view, setView] = React.useState<"days" | "months" | "years">("days");
  const [yearPageStart, setYearPageStart] = React.useState(0);

  React.useEffect(() => {
    if (validSelected) setMonth(startOfMonth(validSelected));
  }, [validSelected]);

  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });
  const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  function choose(day: Date) {
    onChange(format(day, "yyyy-MM-dd"));
    setOpen(false);
  }
  function showYears() {
    const year = month.getFullYear();
    setYearPageStart(year - (year % YEARS_PER_PAGE));
    setView("years");
  }
  const thisMonth = startOfMonth(new Date());
  const years = Array.from({ length: YEARS_PER_PAGE }, (_, i) => yearPageStart + i);
  const step = (dir: 1 | -1) => {
    if (view === "days") setMonth((m) => (dir > 0 ? addMonths(m, 1) : subMonths(m, 1)));
    else if (view === "months") setMonth((m) => (dir > 0 ? addYears(m, 1) : subYears(m, 1)));
    else setYearPageStart((y) => y + dir * YEARS_PER_PAGE);
  };
  const stepLabel = { days: "month", months: "year", years: `${YEARS_PER_PAGE} years` }[view];
  const headerButton = "flex items-center gap-0.5 rounded-lg px-1.5 py-1 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const cell = (selected: boolean, current: boolean) => cn(
    "h-11 rounded-lg text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    current && !selected && "font-semibold text-primary ring-1 ring-inset ring-primary/30",
    selected && "bg-primary text-primary-foreground hover:bg-primary/90",
  );

  return (
    <P.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) setView("days"); }}>
      <P.Trigger asChild>
        <button type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} className={cn(inputClass, "flex items-center justify-between text-left font-normal")}>
          <span className={validSelected ? "text-foreground" : "text-muted-foreground"}>{validSelected ? format(validSelected, "dd-MM-yyyy") : "dd-mm-yyyy"}</span>
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </P.Trigger>
      <P.Portal>
        <P.Content side="bottom" align="start" sideOffset={6} onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-[70] w-[17.5rem] rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-xl outline-none">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center">
              {view === "years" ? (
                <p className="px-1.5 py-1 text-sm font-semibold">{years[0]} – {years[years.length - 1]}</p>
              ) : (
                <>
                  {view === "days" && (
                    <button type="button" className={headerButton} aria-label={`Choose month, ${format(month, "MMMM")}`} onClick={() => setView("months")}>
                      {format(month, "MMMM")}<ChevronDown aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  )}
                  <button type="button" className={headerButton} aria-label={`Choose year, ${format(month, "yyyy")}`} onClick={showYears}>
                    {format(month, "yyyy")}<ChevronDown aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                </>
              )}
            </div>
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-lg" aria-label={`Previous ${stepLabel}`} onClick={() => step(-1)}><ChevronLeft /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-lg" aria-label={`Next ${stepLabel}`} onClick={() => step(1)}><ChevronRight /></Button>
            </div>
          </div>
          {view === "months" && (
            <div className="grid grid-cols-3 gap-1 text-center">
              {Array.from({ length: 12 }, (_, i) => withMonth(month, i)).map((m) => (
                <button key={m.getMonth()} type="button" aria-label={format(m, "MMMM yyyy")} aria-pressed={!!validSelected && isSameMonth(m, validSelected)}
                  onClick={() => { setMonth(m); setView("days"); }}
                  className={cell(!!validSelected && isSameMonth(m, validSelected), isSameMonth(m, thisMonth))}>{format(m, "MMM")}</button>
              ))}
            </div>
          )}
          {view === "years" && (
            <div className="grid grid-cols-3 gap-1 text-center">
              {years.map((y) => (
                <button key={y} type="button" aria-label={String(y)} aria-pressed={validSelected?.getFullYear() === y}
                  onClick={() => { setMonth((m) => withYear(m, y)); setView("months"); }}
                  className={cell(validSelected?.getFullYear() === y, thisMonth.getFullYear() === y)}>{y}</button>
              ))}
            </div>
          )}
          {view === "days" && <div className="grid grid-cols-7 gap-1 text-center">
            {weekdays.map((day) => <div key={day} className="py-1 text-[11px] font-medium text-muted-foreground">{day}</div>)}
            {days.map((day) => {
              const selectedDay = !!validSelected && isSameDay(day, validSelected);
              return (
                <button key={day.toISOString()} type="button" aria-label={format(day, "EEEE, d MMMM yyyy")} aria-pressed={selectedDay}
                  onClick={() => choose(day)}
                  className={cn(
                    "h-9 rounded-lg text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    !isSameMonth(day, month) && "text-muted-foreground/50",
                    isToday(day) && !selectedDay && "font-semibold text-primary ring-1 ring-inset ring-primary/30",
                    selectedDay && "bg-primary text-primary-foreground hover:bg-primary/90",
                  )}>{format(day, "d")}</button>
              );
            })}
          </div>}
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
            <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground" onClick={() => { onChange(""); setOpen(false); }}>Clear</Button>
            <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-primary" onClick={() => choose(new Date())}>Today</Button>
          </div>
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
