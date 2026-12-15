"use client";
import * as React from "react";
import { Building2, GraduationCap, Loader2, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/input";

/** A place from /api/places (or an extra option such as a Logixa partner college). */
export type PlaceOption = { name: string; city: string | null; state: string | null; country: string; cc: string; label: string; id?: string; badge?: string };
export type PlaceKind = "city" | "college" | "university";

const ICON = { city: MapPin, college: Building2, university: GraduationCap } as const;

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Text input with a type-ahead list of world cities, colleges or universities (ARIA combobox).
 * Typing free text is always allowed; picking an option calls `onPick` too, so the form can fill
 * related fields (a city's state and country, a college's city). `extra` options (e.g. partner
 * colleges, "Remote") are matched locally and listed first.
 */
export const PlaceInput = React.forwardRef<HTMLInputElement, {
  kind: PlaceKind;
  value: string;
  onChange: (value: string) => void;
  onPick?: (place: PlaceOption) => void;
  extra?: PlaceOption[];
  /** false: only the `extra` options (e.g. partner colleges only). */
  remote?: boolean;
  /** Minimum typed characters before requesting remote suggestions. */
  minQueryLength?: number;
  placeholder?: string;
  id?: string;
  name?: string;
  invalid?: boolean;
  className?: string;
  /** Keep the text after picking (tag inputs clear it themselves). */
  autoComplete?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  onBlur?: () => void;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
}>(function PlaceInput({ kind, value, onChange, onPick, extra = [], remote: useRemote = true, minQueryLength = 2, placeholder, id, name, invalid, className, autoComplete = "off", onKeyDown, onBlur, disabled, ...aria }, ref) {
  const listId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [remote, setRemote] = React.useState<PlaceOption[]>([]);
  const [loading, setLoading] = React.useState(false);
  const query = useDebounced(value.trim(), 160);

  React.useEffect(() => {
    if (!open || !useRemote || query.length < minQueryLength) { setRemote([]); return; }
    const ctrl = new AbortController();
    setLoading(true);
    // Answers are cached for a day: raise `v` when the lists change, so nobody keeps seeing the old ones.
    fetch(`/api/places?kind=${kind}&q=${encodeURIComponent(query)}&limit=8&v=2`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: PlaceOption[] }) => { setRemote(d.items); setActive(-1); })
      .catch(() => {})
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [kind, query, open, useRemote, minQueryLength]);

  const q = value.trim().toLowerCase();
  const local = q ? extra.filter((o) => `${o.name} ${o.city ?? ""} ${o.state ?? ""}`.toLowerCase().includes(q)).slice(0, 5) : extra.slice(0, 5);
  const seen = new Set(local.map((o) => `${o.name.toLowerCase()}|${(o.city ?? "").toLowerCase()}`));
  const options = [...local, ...remote.filter((o) => !seen.has(`${o.name.toLowerCase()}|${(o.city ?? "").toLowerCase()}`))];
  const show = open && (options.length > 0 || (loading && q.length >= minQueryLength));
  // The highlighted option (hover or arrow keys) shows its full name in the box until the pointer
  // leaves the list, Escape or blur; the typed text stays the value and drives the search.
  const preview = show && active >= 0 ? options[active]?.name : undefined;
  const Icon = ICON[kind];

  function pick(o: PlaceOption) {
    onChange(o.name);
    onPick?.(o);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className="relative">
      <input
        ref={ref}
        id={id}
        name={name}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={listId}
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        autoComplete={autoComplete}
        disabled={disabled}
        value={preview ?? value}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); setActive(-1); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => { setActive(-1); setTimeout(() => setOpen(false), 120); onBlur?.(); }}
        onKeyDown={(e) => {
          if (show && e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); return; }
          if (show && e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); return; }
          if (show && e.key === "Enter" && active >= 0 && options[active]) { e.preventDefault(); pick(options[active]!); return; }
          if (e.key === "Escape" && show) { e.preventDefault(); setOpen(false); setActive(-1); return; }
          onKeyDown?.(e);
        }}
        className={cn(inputClass, "pl-10", invalid && "border-destructive", className)}
        {...aria}
      />
      <Icon aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      {loading && <Loader2 aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      {show && (
        <ul id={listId} role="listbox" onMouseLeave={() => setActive(-1)} className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-80 overflow-y-auto rounded-2xl border border-black/5 bg-popover p-1.5 shadow-2xl">
          {options.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">Searching…</li>}
          {options.map((o, i) => (
            <li
              key={`${o.id ?? ""}${o.label}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
              onMouseEnter={() => setActive(i)}
              className={cn("flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5", i === active && "bg-muted")}
            >
              <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full", o.badge ? "bg-brand-teal/10 text-brand-teal" : "bg-primary/[0.06] text-primary")}><Icon className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{o.name}</span>
                  {o.badge && <span className="shrink-0 rounded-full bg-brand-teal/10 px-2 py-0.5 text-[10px] font-semibold text-brand-teal">{o.badge}</span>}
                </span>
                <span className="block truncate text-xs text-muted-foreground">{kind === "city" ? [o.state, o.country].filter(Boolean).join(", ") : [o.city, o.state, o.country].filter(Boolean).join(", ")}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
