"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as P from "@radix-ui/react-popover";
import { Briefcase, Building2, Globe, Loader2, MapPin, Search, Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";

/** The fields the header search sets on the jobs page (see jobSearchSchema). */
const FIELDS = ["q", "experience", "location"] as const;

const EXPERIENCE = [
  { value: "0", label: "Fresher (less than 1 year)" },
  ...Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} year${i ? "s" : ""}` })),
];

/** Current search on the jobs page; empty on other pages. */
function useCurrentSearch(href: string) {
  const pathname = usePathname();
  const params = useSearchParams();
  const onJobs = pathname === href;
  return Object.fromEntries(FIELDS.map((k) => [k, onJobs ? params.get(k) ?? "" : ""])) as Record<(typeof FIELDS)[number], string>;
}

const Ctx = React.createContext<{ href: string; close: () => void } | null>(null);

/**
 * Wraps the header bar. The full search opens inside the bar (centred on the page on large screens,
 * from its top on small ones) and everything behind it blurs until it closes.
 * Put `JobSearchTrigger` (the small pill) anywhere inside.
 */
export function JobSearch({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const ctx = React.useMemo(() => ({ href, close: () => setOpen(false) }), [href]);
  // The bar sits beside the sidebar, so anchor to a strip as tall as the bar but as wide as the
  // window: the search then centres on the page rather than on the bar.
  const barRef = React.useRef<HTMLDivElement>(null);
  const anchor = React.useRef({
    getBoundingClientRect() {
      const r = barRef.current?.getBoundingClientRect();
      return DOMRect.fromRect({ x: 0, y: r?.top ?? 0, width: document.documentElement.clientWidth, height: r?.height ?? 0 });
    },
  });
  return (
    <Ctx.Provider value={ctx}>
      <P.Root open={open} onOpenChange={setOpen} modal>
        <P.Anchor virtualRef={anchor} />
        <div ref={barRef} className={className}>{children}</div>
        {/* Blurs the page, header included; a click on it closes the search. (A popover portal takes one child.) */}
        <P.Portal>
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-primary/10 backdrop-blur-md duration-200 animate-in fade-in-0" />
        </P.Portal>
        <P.Portal>
          {/* Placed under the bar, then moved up into it. No collision flipping: the bar is always at the top. */}
          <P.Content
            side="bottom"
            align="center"
            sideOffset={0}
            avoidCollisions={false}
            aria-label="Search jobs"
            className={cn(
              "z-50 w-[calc(100vw-2rem)] outline-none sm:w-[28rem] lg:w-[min(60rem,calc(var(--radix-popover-trigger-width)_-_2rem))]",
              "translate-y-[calc(0.75rem_-_var(--radix-popover-trigger-height))] lg:translate-y-[calc(-50%_-_var(--radix-popover-trigger-height)_/_2)]",
            )}
          >
            <div className="rounded-3xl border border-black/5 bg-popover p-2 shadow-2xl duration-200 animate-in fade-in-0 zoom-in-95 lg:rounded-full">
              <SearchForm />
            </div>
          </P.Content>
        </P.Portal>
      </P.Root>
    </Ctx.Provider>
  );
}

/** The minimal search pill; shows the current keyword / location when there is one. */
export function JobSearchTrigger({ className }: { className?: string }) {
  const { href } = React.useContext(Ctx)!;
  const current = useCurrentSearch(href);
  const summary = [current.q, current.location].filter(Boolean).join(" · ");
  return (
    <P.Trigger asChild>
      <button
        type="button"
        aria-label={summary ? `Search jobs: ${summary}` : "Search jobs"}
        className={cn(
          "flex h-12 items-center gap-2 rounded-full bg-card p-1.5 text-sm text-foreground shadow-sm ring-1 ring-black/[0.04] transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:pl-4",
          className,
        )}
      >
        <span className={cn("hidden min-w-0 flex-1 truncate text-left sm:block", !summary && "text-muted-foreground")}>{summary || "Search jobs here"}</span>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Search className="h-4 w-4" />
        </span>
      </button>
    </P.Trigger>
  );
}

/** Keyword | experience | location | Search. Mounts on every open, so it starts from the current search. */
function SearchForm() {
  const { href, close } = React.useContext(Ctx)!;
  const router = useRouter();
  const current = useCurrentSearch(href);
  const [experience, setExperience] = React.useState(current.experience);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const params = new URLSearchParams();
    // Leave out empty fields: an empty "experience" would read as 0 years.
    for (const k of FIELDS) {
      const v = String(data.get(k) ?? "").trim();
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    router.push(qs ? `${href}?${qs}` : href);
    close();
  }

  // Each field is its own lightly tinted pill, so the three read as separate boxes; focus lifts it to white.
  const field = cn(
    "h-11 w-full min-w-0 rounded-full border border-transparent bg-muted/70 px-4 text-sm shadow-none outline-none transition-colors placeholder:text-muted-foreground lg:px-5",
    "hover:border-foreground/10 hover:bg-muted focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-primary/10 focus-visible:border-primary/40 focus-visible:ring-primary/10",
  );
  return (
    <form role="search" onSubmit={submit} className="flex flex-col gap-2 lg:flex-row lg:items-center">
      <Suggest
        field="keyword"
        name="q"
        defaultValue={current.q}
        aria-label="Keyword, designation or company"
        placeholder="Enter keyword / designation / companies"
        inputClassName={field}
        className="lg:flex-[1.4]"
      />
      <div className="relative lg:flex-1">
        <NativeSelect
          name="experience"
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          aria-label="Experience"
          className={cn(field, "cursor-pointer appearance-none pr-4 lg:pr-5", !experience && "text-muted-foreground")}
        >
          <option value="">Select experience</option>
          {EXPERIENCE.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </NativeSelect>
      </div>
      <Suggest
        field="location"
        name="location"
        defaultValue={current.location}
        aria-label="Location"
        placeholder="Enter location"
        inputClassName={field}
        className="lg:flex-1"
      />
      <Button type="submit" className="h-11 rounded-full px-6 text-sm font-semibold">
        <Search /> Search
      </Button>
    </form>
  );
}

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
 * `onPick` runs when a suggestion is picked (the Find Jobs location filter applies it at once).
 */
export function Suggest({ field, name, defaultValue, placeholder, inputClassName, className, listClassName, onPick, ...aria }: {
  field: "keyword" | "location"; name: string; defaultValue: string; placeholder: string; inputClassName: string; className?: string; listClassName?: string;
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
    fetch(`/api/job-suggest?field=${field}&q=${encodeURIComponent(query)}&limit=8`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items: Suggestion[] }) => { setItems(d.items); setActive(-1); })
      .catch(() => {})
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [field, query, open]);

  // Hide the one suggestion that is exactly what's typed already.
  const options = items.filter((o) => o.label.toLowerCase() !== value.trim().toLowerCase() || items.length > 1);
  const show = open && options.length > 0;
  const title = field === "keyword" ? (query ? "Suggestions" : "Popular roles") : (query ? "Locations" : "Popular locations");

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
        className={cn(inputClassName, "pr-9 lg:pr-9")}
        {...aria}
      />
      {loading && open && <Loader2 aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      {show && (
        <div className={cn("absolute left-0 top-[calc(100%+0.85rem)] z-50 w-full min-w-[17rem] overflow-hidden rounded-2xl border border-black/5 bg-popover shadow-2xl duration-150 animate-in fade-in-0 slide-in-from-top-1 lg:w-[22rem]", listClassName)}>
          <p className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
          <ul id={listId} role="listbox" aria-label={title} className="max-h-80 overflow-y-auto p-1.5 pt-0">
            {options.map((o, i) => {
              const k = KIND[o.kind];
              const sub = o.count > 0 ? `${o.count} open ${o.count === 1 ? "job" : "jobs"}` : o.sub ?? k.label;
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
