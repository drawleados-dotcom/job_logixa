"use client";
import * as React from "react";
import * as P from "@radix-ui/react-popover";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DatePicker, UNFINISHED_DATE } from "./date-picker";

const pad = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

type Parts = { hour: number; minute: number; pm: boolean };

/** "HH:mm" (24-hour) to a 12-hour clock. */
function split(time: string): Parts | null {
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m) return null;
  const h = Number(m[1]);
  return { hour: h % 12 || 12, minute: Number(m[2]), pm: h >= 12 };
}
const join = ({ hour, minute, pm }: Parts) => `${pad((hour % 12) + (pm ? 12 : 0))}:${pad(minute)}`;

/** One scrolling column of the time picker (hours, minutes or AM / PM); opens with the chosen one in view. */
function Column({ label, items }: { label: string; items: { key: string; text: string; selected: boolean; disabled?: boolean; pick: () => void }[] }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const box = ref.current;
    const chosen = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (box && chosen) box.scrollTop = chosen.offsetTop - box.clientHeight / 2 + chosen.clientHeight / 2;
  }, []);
  return (
    <div ref={ref} role="group" aria-label={label} className="relative flex max-h-56 w-[3.75rem] flex-col gap-1 overflow-y-auto scrollbar-none">
      {items.map((i) => (
        <button key={i.key} type="button" aria-pressed={i.selected} disabled={i.disabled} onClick={i.pick}
          className={cn(
            "h-9 shrink-0 rounded-lg text-sm tabular-nums transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            "disabled:pointer-events-none disabled:text-muted-foreground/40",
            i.selected && "bg-primary font-medium text-primary-foreground hover:bg-primary/90",
          )}>{i.text}</button>
      ))}
    </div>
  );
}

/**
 * A time field in the app's style: hour, minute (5-minute steps) and AM / PM columns in a popover.
 * The value is "HH:mm", 24-hour, as a native time input. `isDisabled` greys out times that can't be
 * chosen (before a minimum).
 */
export function TimePicker({ value, onChange, label = "Choose time", disabled, invalid, isDisabled = () => false }: {
  value: string; onChange: (value: string) => void; label?: string; disabled?: boolean; invalid?: boolean; isDisabled?: (time: string) => boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const t = split(value);
  // Until all three are chosen, the others start at 9:00 AM.
  const pick = (next: Partial<Parts>) => onChange(join({ hour: t?.hour ?? 9, minute: t?.minute ?? 0, pm: t?.pm ?? false, ...next }));
  const pm = t?.pm ?? false;
  // A time typed elsewhere off the 5-minute steps stays choosable.
  const minutes = t && t.minute % 5 ? [...MINUTES, t.minute].sort((a, b) => a - b) : MINUTES;
  const shown = t ? `${pad(t.hour)}:${pad(t.minute)} ${t.pm ? "PM" : "AM"}` : "";
  return (
    <P.Root open={open} onOpenChange={setOpen}>
      <P.Trigger asChild>
        <button type="button" disabled={disabled} aria-label={shown ? `${label}, ${shown}` : label} aria-haspopup="dialog" aria-expanded={open} aria-invalid={invalid || undefined}
          className={cn(inputClass, "flex items-center justify-between gap-2 text-left disabled:opacity-50", invalid && "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15")}>
          <span className={cn("tabular-nums", !shown && "text-muted-foreground")}>{shown || "--:-- --"}</span>
          <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </P.Trigger>
      <P.Portal>
        <P.Content side="bottom" align="end" sideOffset={6} collisionPadding={8}
          className="z-[70] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-xl outline-none">
          <div className="mb-2 grid grid-cols-3 gap-1 text-center text-[11px] font-medium text-muted-foreground"><span>Hour</span><span>Min</span><span /></div>
          <div className="flex gap-1">
            <Column label="Hour" items={HOURS.map((h) => ({ key: String(h), text: pad(h), selected: t?.hour === h, disabled: isDisabled(join({ hour: h, minute: 59, pm })), pick: () => pick({ hour: h }) }))} />
            <Column label="Minute" items={minutes.map((m) => ({ key: String(m), text: pad(m), selected: t?.minute === m, disabled: !!t && isDisabled(join({ ...t, minute: m })), pick: () => pick({ minute: m }) }))} />
            <Column label="AM or PM" items={[false, true].map((p) => ({ key: p ? "pm" : "am", text: p ? "PM" : "AM", selected: !!t && t.pm === p, disabled: isDisabled(join({ hour: 11, minute: 59, pm: p })), pick: () => pick({ pm: p }) }))} />
          </div>
          <div className="mt-2 flex justify-end border-t border-border pt-2">
            <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-primary" onClick={() => setOpen(false)}>Done</Button>
          </div>
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}

const parts = (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) ? { date: v.slice(0, 10), time: v.slice(11, 16) } : { date: "", time: "" });

/**
 * A date and time field in the app's style, in place of the browser's datetime-local picker: the
 * calendar of DatePicker and a TimePicker side by side. The value is the same "YYYY-MM-DDTHH:mm" in
 * the user's time zone; while only one half is filled it sends UNFINISHED_DATE, so the form shows its
 * date error instead of saving half a time. `min` ("YYYY-MM-DDTHH:mm") greys out earlier days and times.
 */
export function DateTimePicker({ value, onChange, label = "Date & time", min, disabled, invalid, inputRef, onBlur }: {
  value: string; onChange: (value: string) => void; label?: string; min?: string; disabled?: boolean; invalid?: boolean;
  inputRef?: React.Ref<HTMLInputElement>; onBlur?: () => void;
}) {
  const [date, setDate] = React.useState(() => parts(value).date);
  const [time, setTime] = React.useState(() => parts(value).time);
  // The last value this field sent; any other value came from outside (a form reset).
  const sent = React.useRef(value);
  React.useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    const p = parts(value);
    setDate(p.date);
    setTime(p.time);
  }, [value]);

  function send(d: string, t: string) {
    const next = !d && !t ? "" : /^\d{4}-\d{2}-\d{2}$/.test(d) && t ? `${d}T${t}` : UNFINISHED_DATE;
    sent.current = next;
    onChange(next);
  }
  const floor = min?.slice(0, 16);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,9.5rem)] gap-2">
      <DatePicker value={date} onChange={(d) => { setDate(d); send(d, time); }} label={`${label}: date`} min={floor?.slice(0, 10)}
        disabled={disabled} invalid={invalid} inputRef={inputRef} onBlur={onBlur} />
      <TimePicker value={time} onChange={(t) => { setTime(t); send(date, t); }} label={`${label}: time`} disabled={disabled} invalid={invalid}
        isDisabled={(t) => !!floor && /^\d{4}-\d{2}-\d{2}$/.test(date) && `${date}T${t}` < floor} />
    </div>
  );
}
