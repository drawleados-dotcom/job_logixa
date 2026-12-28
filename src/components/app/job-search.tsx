"use client";
import * as React from "react";
import { Briefcase, Building2, Globe, Loader2, MapPin, Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Suggestion = { label: string; kind: "role" | "company" | "skill" | "remote" | "city"; count: number; sub?: string };

const KIND: Record<Suggestion["kind"], { icon: LucideIcon; label: string }> = {
  role: { icon: Briefcase, label: "Job role" },
  company: { icon: Building2, label: "Company" },
  skill: { icon: Sparkles, label: "Skill" },
  remote: { icon: Globe, label: "Work from anywhere" },
  city: { icon: MapPin, label: "Location" },
};

/** The query with the part that matches the typed text in bold. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<b className="font-semibold text-primary">{text.slice(i, i + q.length)}</b>{text.slice(i + q.length)}</>;
}

/**
 * A search box with a type-ahead list (ARIA combobox) from /api/job-suggest: roles, companies and
 * skills for the keyword, Remote and places for the location. Free text is always allowed.
 * `kind`: suggest only what has an open job, or only what has an open internship.
 * `onPick` runs when a suggestion is picked (the Find Jobs location filter applies it at once).
 */
export function Suggest({ field, kind, name, defaultValue, placeholder, inputClassName, className, listClassName, onPick, ...aria }: {
  field: "keyword" | "location"; kind: "jobs" | "internships"; name: string; defaultValue: string; placeholder: string; inputClassName: string; className?: string; listClassName?: string;
  onPick?: (value: string) => void; "aria-label": string;
}) {
  const listId = React.useId();
  const [value, setValue] = React.useState(defaultValue);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [items, setItems] = React.useState<Suggestion[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [query, setQuery] = React.useState(defaultValue.trim());

  React.useEffect(() => {
    const t = setTimeout(() => setQuery(value.trim()), 150);
    return () => clearTimeout(t);
  }, [value]);

  React.useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    setLoading(true);
    fetch(`/api/job-suggest?field=${field}&kind=${kind}&q=${encodeURIComponent(query)}&limit=8`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: Suggestion[] }) => { setItems(d.items); setActive(-1); })
      .catch(() => {})
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [field, kind, query, open]);

  // Hide the one suggestion that is exactly what's typed already.
  const options = items.filter((o) => o.label.toLowerCase() !== value.trim().toLowerCase() || items.length > 1);
  const show = open && options.length > 0;
  const title = field === "keyword" ? (query ? "Suggestions" : kind === "jobs" ? "Popular roles" : "Popular internships") : (query ? "Locations" : "Popular locations");

  function pick(o: Suggestion) {
    setValue(o.label);
    setOpen(false);
    setActive(-1);
    onPick?.(o.label);
  }

  return (
    <div className={cn("relative", className)}>
      <input
        name={name}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={listId}
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => { setValue(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (show && e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); return; }
          if (show && e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); return; }
          if (show && e.key === "Enter" && active >= 0 && options[active]) { e.preventDefault(); pick(options[active]!); return; }
          if (show && e.key === "Tab") setOpen(false);
        }}
        className={cn(inputClassName, loading && open && "pr-9 lg:pr-9")}
        {...aria}
      />
      {loading && open && <Loader2 aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      {show && (
        <div className={cn("absolute left-0 top-[calc(100%+0.85rem)] z-50 w-full min-w-[17rem] overflow-hidden rounded-2xl border border-black/5 bg-popover shadow-2xl duration-150 animate-in fade-in-0 slide-in-from-top-1 lg:w-[22rem]", listClassName)}>
          <p className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
          <ul id={listId} role="listbox" aria-label={title} className="max-h-80 overflow-y-auto p-1.5 pt-0">
            {options.map((o, i) => {
              const k = KIND[o.kind];
              const sub = o.count > 0 ? `${o.count} open ${kind === "jobs" ? "job" : "internship"}${o.count === 1 ? "" : "s"}` : o.sub ?? k.label;
              return (
                <li
                  key={`${o.kind}:${o.label}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); pick(o); }}
                  onMouseEnter={() => setActive(i)}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2", i === active && "bg-muted")}
                >
                  <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", o.count > 0 ? "bg-brand-teal/10 text-brand-teal" : "bg-primary/[0.06] text-primary")}>
                    <k.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium"><Highlight text={o.label} query={query} /></span>
                    <span className="block truncate text-xs text-muted-foreground">{o.count > 0 && o.sub ? `${o.sub} · ${sub}` : sub}</span>
                  </span>
                  {(o.kind === "company" || o.kind === "skill") && <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">{k.label}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
