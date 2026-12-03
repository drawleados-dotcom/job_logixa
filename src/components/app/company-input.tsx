"use client";
import * as React from "react";
import { Building2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputClass } from "@/components/ui/input";
import type { Suggestion } from "@/lib/services/job-suggest";

/** Company name type-ahead from verified employers. Typed free text is always allowed. */
export function CompanyInput({ value, onChange, onBlur, invalid, placeholder = "Start typing a company", "aria-label": ariaLabel }: {
  value: string; onChange: (value: string) => void; onBlur?: () => void; invalid?: boolean; placeholder?: string; "aria-label"?: string;
}) {
  const listId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [items, setItems] = React.useState<Suggestion[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(value.trim()), 160);
    return () => clearTimeout(timer);
  }, [value]);

  React.useEffect(() => {
    if (!open || query.length < 1) { setItems([]); return; }
    const controller = new AbortController();
    setLoading(true);
    fetch(`/api/job-suggest?field=company&q=${encodeURIComponent(query)}&limit=8`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : { items: [] })
      .then((data: { items: Suggestion[] }) => { setItems(data.items); setActive(-1); })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [open, query]);

  const options = items.filter((item) => item.label.toLowerCase() !== value.trim().toLowerCase());
  const show = open && (options.length > 0 || (loading && query.length >= 1));
  function pick(item: Suggestion) {
    onChange(item.label);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className="relative">
      <input
        role="combobox" aria-autocomplete="list" aria-expanded={show} aria-controls={listId}
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined} aria-label={ariaLabel} autoComplete="off" value={value} placeholder={placeholder}
        onChange={(event) => { onChange(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => { setTimeout(() => setOpen(false), 120); onBlur?.(); }}
        onKeyDown={(event) => {
          if (show && event.key === "ArrowDown") { event.preventDefault(); setActive((current) => Math.min(options.length - 1, current + 1)); }
          else if (show && event.key === "ArrowUp") { event.preventDefault(); setActive((current) => Math.max(-1, current - 1)); }
          else if (show && event.key === "Enter" && active >= 0 && options[active]) { event.preventDefault(); pick(options[active]!); }
          else if (event.key === "Escape") setOpen(false);
        }}
        className={cn(inputClass, "pl-10", invalid && "border-destructive")}
      />
      <Building2 aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      {loading && <Loader2 aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      {show && (
        <ul id={listId} role="listbox" aria-label="Company suggestions" className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-72 overflow-y-auto rounded-2xl border border-black/5 bg-popover p-1.5 shadow-2xl">
          {options.map((item, index) => (
            <li key={item.label} id={`${listId}-${index}`} role="option" aria-selected={index === active}
              onMouseDown={(event) => { event.preventDefault(); pick(item); }} onMouseEnter={() => setActive(index)}
              className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm", index === active && "bg-muted")}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/[0.06] text-primary"><Building2 className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
              <span className="shrink-0 text-xs text-muted-foreground">Company</span>
            </li>
          ))}
          {options.length === 0 && loading && <li className="px-3 py-2.5 text-sm text-muted-foreground">Searching companies…</li>}
        </ul>
      )}
    </div>
  );
}
