"use client";
import * as React from "react";
import * as P from "@radix-ui/react-popover";
import { addMonths, addYears, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, isValid, parse, parseISO, setMonth as withMonth, setYear as withYear, startOfMonth, startOfWeek, subMonths, subYears } from "date-fns";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** Years shown at once when picking a year in the calendar. */
const YEARS_PER_PAGE = 12;

/** What the field sends while its text is not a whole date, so the form can't save it (new Date() of it is invalid). */
export const UNFINISHED_DATE = "invalid-date";

const iso = (d: Date) => format(d, "yyyy-MM-dd");
const shown = (d: Date) => format(d, "dd-MM-yyyy");

function fromIso(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const d = parseISO(value.slice(0, 10));
  return isValid(d) ? d : null;
}

/** dd-mm-yyyy (or with / or .; one-digit day and month allowed) to a date, if it is a real one. */
export function parseTypedDate(text: string) {
  const m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(text.trim().replace(/[./]/g, "-"));
  if (!m) return null;
  const d = parse(`${m[1]!.padStart(2, "0")}-${m[2]!.padStart(2, "0")}-${m[3]}`, "dd-MM-yyyy", new Date());
  return isValid(d) && d.getFullYear() >= 1900 && d.getFullYear() <= 2100 ? d : null;
}

/**
 * Keeps typed text in dd-mm-yyyy shape: digits only, a dash after the day and the month (typed or
 * added), at most 2 + 2 + 4 digits. "10122026" becomes "10-12-2026"; "1/2/2026" stays "1-2-2026".
 */
export function maskTypedDate(raw: string, adding: boolean) {
  const done: string[] = []; // finished day / month
  let cur = "";
  for (const ch of raw.replace(/[./]/g, "-").replace(/[^\d-]/g, "")) {
    if (ch === "-") {
      if (done.length < 2 && cur) { done.push(cur); cur = ""; }
      continue;
    }
    if (cur.length === (done.length < 2 ? 2 : 4)) {
      if (done.length === 2) continue; // the year is full
      done.push(cur); cur = "";
    }
    cur += ch;
  }
  const text = [...done, cur].join("-");
  return adding && done.length < 2 && cur.length === 2 ? `${text}-` : text;
}

/**
 * A date field storing the same YYYY-MM-DD value as a native date input. The date can be typed
 * (dd-mm-yyyy) or picked from the calendar button. While the text is not a whole, real date the
 * field sends UNFINISHED_DATE, so the form shows its date error instead of saving or dropping it.
 * In the calendar, the month and the year in the header open a month grid and a year grid, so a
 * date far away (a date of birth, say) takes a few clicks instead of one click per month.
 * `min` / `max` (YYYY-MM-DD) grey out the days outside them, as a native date input does.
 */
export function DatePicker({ value, onChange, label = "Choose date", min, max, disabled, invalid: failed, inputRef, onBlur }: {
  value: string; onChange: (value: string) => void; label?: string; min?: string; max?: string; disabled?: boolean;
  /** The form found something wrong with the date. */
  invalid?: boolean;
  inputRef?: React.Ref<HTMLInputElement>; onBlur?: () => void;
}) {
  const selected = React.useMemo(() => fromIso(value), [value]);
  const [text, setText] = React.useState(() => (selected ? shown(selected) : ""));
  const [touched, setTouched] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [month, setMonth] = React.useState(() => startOfMonth(selected ?? new Date()));
  // What the calendar shows: the days of `month`, the months of its year, or a page of years.
  const [view, setView] = React.useState<"days" | "months" | "years">("days");
  const [yearPageStart, setYearPageStart] = React.useState(0);
  // The last value this field sent; any other value came from outside (form reset, another entry).
  const sent = React.useRef(value);

  React.useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    setText(selected ? shown(selected) : "");
    setTouched(false);
    if (selected) setMonth(startOfMonth(selected));
  }, [value, selected]);

  const typed = parseTypedDate(text);
  const invalid = failed || (touched && text.trim() !== "" && !typed);
  const outside = (from: Date, to = from) => (!!min && iso(to) < min) || (!!max && iso(from) > max);

  function send(next: string) {
    sent.current = next;
    onChange(next);
  }

  function type(raw: string) {
    const next = maskTypedDate(raw, raw.length > text.length);
    setText(next);
    const d = parseTypedDate(next);
    if (d) setMonth(startOfMonth(d));
    send(!next ? "" : d ? iso(d) : UNFINISHED_DATE);
  }

  function choose(day: Date) {
    setText(shown(day));
    setTouched(false);
    send(iso(day));
    setOpen(false);
  }

  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });
  const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const current = typed ?? selected;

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
  /** The page before / after the one shown has nothing to choose. */
  const atEnd = (dir: 1 | -1) => {
    const edge = view === "days" ? (dir > 0 ? addMonths(month, 1) : endOfMonth(subMonths(month, 1)))
      : view === "months" ? new Date(month.getFullYear() + dir, dir > 0 ? 0 : 11, dir > 0 ? 1 : 31)
      : dir > 0 ? new Date(yearPageStart + YEARS_PER_PAGE, 0, 1) : new Date(yearPageStart - 1, 11, 31);
    return dir > 0 ? !!max && iso(edge) > max : !!min && iso(edge) < min;
  };
  const stepLabel = { days: "month", months: "year", years: `${YEARS_PER_PAGE} years` }[view];
  const headerButton = "flex items-center gap-0.5 rounded-lg px-1.5 py-1 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const off = "disabled:pointer-events-none disabled:font-normal disabled:text-muted-foreground/40 disabled:ring-0";
  const cell = (isSelected: boolean, isCurrent: boolean) => cn(
    off, "h-10 rounded-lg text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    isCurrent && !isSelected && "font-semibold text-primary ring-1 ring-inset ring-primary/30",
    isSelected && "bg-primary text-primary-foreground hover:bg-primary/90",
  );

  return (
    <P.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) setView("days"); }}>
      <P.Anchor asChild>
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            disabled={disabled}
            inputMode="numeric"
            autoComplete="off"
            aria-label={label}
            aria-invalid={invalid || undefined}
            placeholder="dd-mm-yyyy"
            maxLength={10}
            value={text}
            onChange={(e) => type(e.target.value)}
            onBlur={() => { setTouched(true); onBlur?.(); }}
            onKeyDown={(e) => { if (e.key === "ArrowDown" && e.altKey) { e.preventDefault(); setOpen(true); } }}
            className={cn(inputClass, "pr-11", invalid && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15")}
          />
          <P.Trigger asChild>
            <button type="button" disabled={disabled} aria-label={`${label}: open calendar`} aria-haspopup="dialog" aria-expanded={open}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50">
              <CalendarDays aria-hidden="true" className="h-4 w-4" />
            </button>
          </P.Trigger>
        </div>
      </P.Anchor>
      <P.Portal>
        {/* Opens below the field, or above when there is more room there; on a short window it is
            capped to the room left (8px from the edge) and scrolls instead of running off screen. */}
        <P.Content side="bottom" align="start" sideOffset={6} collisionPadding={8} onOpenAutoFocus={(event) => event.preventDefault()}
          className="z-[70] max-h-[var(--radix-popover-content-available-height)] w-[17.5rem] overflow-y-auto rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-xl outline-none">
          <div className="mb-2 flex items-center justify-between">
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
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-lg" disabled={atEnd(-1)} aria-label={`Previous ${stepLabel}`} onClick={() => step(-1)}><ChevronLeft /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-lg" disabled={atEnd(1)} aria-label={`Next ${stepLabel}`} onClick={() => step(1)}><ChevronRight /></Button>
            </div>
          </div>
          {view === "months" && (
            <div className="grid grid-cols-3 gap-1 text-center">
              {Array.from({ length: 12 }, (_, i) => withMonth(month, i)).map((m) => (
                <button key={m.getMonth()} type="button" disabled={outside(m, endOfMonth(m))} aria-label={format(m, "MMMM yyyy")} aria-pressed={!!current && isSameMonth(m, current)}
                  onClick={() => { setMonth(m); setView("days"); }}
                  className={cell(!!current && isSameMonth(m, current), isSameMonth(m, thisMonth))}>{format(m, "MMM")}</button>
              ))}
            </div>
          )}
          {view === "years" && (
            <div className="grid grid-cols-3 gap-1 text-center">
              {years.map((y) => (
                <button key={y} type="button" disabled={outside(new Date(y, 0, 1), new Date(y, 11, 31))} aria-label={String(y)} aria-pressed={current?.getFullYear() === y}
                  onClick={() => { setMonth((m) => withYear(m, y)); setView("months"); }}
                  className={cell(current?.getFullYear() === y, thisMonth.getFullYear() === y)}>{y}</button>
              ))}
            </div>
          )}
          {view === "days" && <div className="grid grid-cols-7 gap-1 text-center">
            {weekdays.map((day) => <div key={day} className="py-0.5 text-[11px] font-medium text-muted-foreground">{day}</div>)}
            {days.map((day) => {
              const selectedDay = !!current && isSameDay(day, current);
              return (
                <button key={day.toISOString()} type="button" disabled={outside(day)} aria-label={format(day, "EEEE, d MMMM yyyy")} aria-pressed={selectedDay}
                  onClick={() => choose(day)}
                  className={cn(
                    off, "h-8 rounded-lg text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    !isSameMonth(day, month) && "text-muted-foreground/50",
                    isToday(day) && !selectedDay && "font-semibold text-primary ring-1 ring-inset ring-primary/30",
                    selectedDay && "bg-primary text-primary-foreground hover:bg-primary/90",
                  )}>{format(day, "d")}</button>
              );
            })}
          </div>}
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
            <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground" onClick={() => { setText(""); setTouched(false); send(""); setOpen(false); }}>Clear</Button>
            <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-primary" disabled={outside(new Date())} onClick={() => choose(new Date())}>Today</Button>
          </div>
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
