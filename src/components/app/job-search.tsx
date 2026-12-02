"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as P from "@radix-ui/react-popover";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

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

  const field = "h-11 w-full min-w-0 bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground lg:px-5";
  const divider = <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-border lg:block" />;
  return (
    <form role="search" onSubmit={submit} className="flex flex-col lg:flex-row lg:items-center">
      <input
        name="q"
        defaultValue={current.q}
        aria-label="Keyword, designation or company"
        placeholder="Enter keyword / designation / companies"
        className={cn(field, "border-b lg:flex-[1.4] lg:border-0")}
      />
      {divider}
      <div className="relative border-b lg:flex-1 lg:border-0">
        <select
          name="experience"
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          aria-label="Experience"
          className={cn(field, "cursor-pointer appearance-none pr-10 lg:pr-10", !experience && "text-muted-foreground")}
        >
          <option value="">Select experience</option>
          {EXPERIENCE.map((o) => <option key={o.value} value={o.value} className="text-foreground">{o.label}</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      </div>
      {divider}
      <input
        name="location"
        defaultValue={current.location}
        aria-label="Location"
        placeholder="Enter location"
        className={cn(field, "lg:flex-1")}
      />
      <Button type="submit" className="mt-2 h-11 rounded-full px-6 text-sm font-semibold lg:ml-2 lg:mt-0">
        <Search /> Search
      </Button>
    </form>
  );
}
