"use client";
import * as React from "react";
import * as P from "@radix-ui/react-popover";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, parseISO, startOfMonth, startOfWeek, subMonths } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** A themed date field storing the same YYYY-MM-DD value as a native date input. */
export function DatePicker({ value, onChange, label = "Choose date" }: { value: string; onChange: (value: string) => void; label?: string }) {
  const validSelected = React.useMemo(() => {
    if (!value) return null;
    const parsed = parseISO(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [value]);
  const [open, setOpen] = React.useState(false);
  const [month, setMonth] = React.useState(() => startOfMonth(validSelected ?? new Date()));

  React.useEffect(() => {
    if (validSelected) setMonth(startOfMonth(validSelected));
  }, [validSelected]);

  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });
  const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  function choose(day: Date) {
    onChange(format(day, "yyyy-MM-dd"));
    setOpen(false);
  }

  return (
    <P.Root open={open} onOpenChange={setOpen}>
      <P.Trigger asChild>
        <button type="button" aria-label={label} aria-haspopup="dialog" aria-expanded={open} className={cn(inputClass, "flex items-center justify-between text-left font-normal")}>
          <span className={validSelected ? "text-foreground" : "text-muted-foreground"}>{validSelected ? format(validSelected, "dd-MM-yyyy") : "dd-mm-yyyy"}</span>
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </P.Trigger>
      <P.Portal>
        {/* Opens below the field, or above when there is more room there; on a short window it is
            capped to the room left (8px from the edge) and scrolls instead of running off screen. */}
        <P.Content side="bottom" align="start" sideOffset={6} collisionPadding={8} onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-[70] max-h-[var(--radix-popover-content-available-height)] w-[17.5rem] overflow-y-auto rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-xl outline-none">
          <div className="mb-3 flex items-center justify-between">
            <p className="px-1 text-sm font-semibold">{format(month, "MMMM yyyy")}</p>
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-lg" aria-label="Previous month" onClick={() => setMonth((m) => subMonths(m, 1))}><ChevronLeft /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-lg" aria-label="Next month" onClick={() => setMonth((m) => addMonths(m, 1))}><ChevronRight /></Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {weekdays.map((day) => <div key={day} className="py-1 text-[11px] font-medium text-muted-foreground">{day}</div>)}
            {days.map((day) => {
              const selectedDay = !!validSelected && isSameDay(day, validSelected);
              return (
                <button key={day.toISOString()} type="button" aria-label={format(day, "EEEE, d MMMM yyyy")} aria-pressed={selectedDay}
                  onClick={() => choose(day)}
                  className={cn(
                    "h-8 rounded-lg text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    !isSameMonth(day, month) && "text-muted-foreground/50",
                    isToday(day) && !selectedDay && "font-semibold text-primary ring-1 ring-inset ring-primary/30",
                    selectedDay && "bg-primary text-primary-foreground hover:bg-primary/90",
                  )}>{format(day, "d")}</button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
            <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground" onClick={() => { onChange(""); setOpen(false); }}>Clear</Button>
            <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-primary" onClick={() => choose(new Date())}>Today</Button>
          </div>
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
