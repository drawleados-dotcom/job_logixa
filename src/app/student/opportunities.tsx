"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, ChevronDown, Clock, ListFilter, MapPin, Search, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { QueryForm } from "@/components/app/in-page";
import { cn } from "@/lib/utils";
import { SaveJobButton } from "./jobs/save-button";

export type Opportunity = {
  id: string; href: string; title: string; org: string; location: string | null; mode: string | null;
  /** The label in the middle, e.g. "94% skills match". */
  badge: { text: string; tone: "success" | "default" | "destructive" } | null;
  /** "Closes in 2 days", and the date under it. */
  closes: { text: string; soon: boolean; date: string } | null;
  why: string | null;
  /** Null for a campus drive, which can't be saved. */
  saved: boolean | null;
};
export type OpportunityTab = {
  key: string; label: string; total: number; best: Opportunity[]; closing: Opportunity[];
  all: { href: string; label: string };
  empty: { text: string; href?: string; action?: string };
};

const SHOWN = 3;

function Row({ o, logo, first }: { o: Opportunity; logo: React.ReactNode; first: boolean }) {
  return (
    <li className="py-4 first:pt-5 last:pb-0">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 xl:grid-cols-[auto_minmax(0,1fr)_9rem_10rem_auto]">
        {logo}
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold" title={o.title}>{o.title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="max-w-full truncate">{o.org}</span>
            {o.location && <span className="inline-flex min-w-0 items-center gap-1"><MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{o.location}</span></span>}
            {o.mode && <span className="inline-flex items-center gap-1"><Briefcase aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />{o.mode}</span>}
          </p>
        </div>
        {/* One wrapping line under the title on phones, tablets and small laptops, columns of their own on wider screens. */}
        <div className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 xl:contents">
          <div>{o.badge && <Badge variant={o.badge.tone}>{o.badge.text}</Badge>}</div>
          <div className="text-sm">
            {o.closes && <>
              <span className={cn("flex items-center gap-1.5", o.closes.soon && "font-semibold text-warning")}><Clock aria-hidden="true" className="h-4 w-4 shrink-0" />{o.closes.text}</span>
              <span className="block pl-[1.375rem] text-muted-foreground">{o.closes.date}</span>
            </>}
          </div>
          <div className="flex items-center justify-end gap-3">
            {o.saved !== null && <SaveJobButton jobId={o.id} saved={o.saved} iconOnly className="rounded-xl" />}
            <Button asChild className="rounded-xl"><Link href={o.href} aria-label={`View ${o.title} at ${o.org}`}>{o.saved === null ? "View drive" : "View role"} <ArrowRight /></Link></Button>
          </div>
        </div>
      </div>
      {first && o.why && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-brand-teal/10 px-4 py-2 text-sm xl:ml-14 xl:mr-40">
          <Sparkles aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" /><span><b className="font-semibold">Why matched:</b> {o.why}</span>
        </p>
      )}
    </li>
  );
}

/** Opportunities for you: jobs, internships and campus drives in tabs, by best match or by what closes first. `logos`: by row id. */
export function Opportunities({ tabs, logos }: { tabs: OpportunityTab[]; logos: Record<string, React.ReactNode> }) {
  const [key, setKey] = React.useState(tabs[0]!.key);
  const [closing, setClosing] = React.useState(false);
  const tab = tabs.find((t) => t.key === key) ?? tabs[0]!;
  const rows = (closing ? tab.closing : tab.best).slice(0, SHOWN);
  const buttons = React.useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: React.KeyboardEvent, i: number) => {
    const to = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : -1;
    if (to < 0) return;
    e.preventDefault();
    setKey(tabs[to]!.key);
    buttons.current[to]?.focus();
  };
  return (
    <section aria-label="Opportunities for you" className="panel min-w-0 p-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
        <div className="flex min-w-0 items-center gap-3 xl:mr-auto">
          <Briefcase aria-hidden="true" className="h-6 w-6 shrink-0 text-primary" />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">Opportunities for you</h2>
            <p className="text-sm text-muted-foreground">Jobs that match your profile and career goal.</p>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row xl:flex-1 xl:justify-end">
          <QueryForm action="/student/jobs" role="search" className="relative min-w-0 flex-1 xl:max-w-md">
            <button type="submit" aria-label="Search" className="absolute left-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg"><Search aria-hidden="true" className="h-4 w-4" /></button>
            <input name="q" required aria-label="Search roles, companies or skills" placeholder="Search roles, companies or skills" className="h-10 w-full rounded-xl border border-input bg-card pl-10 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/40" />
          </QueryForm>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" className="rounded-xl"><ListFilter aria-hidden="true" />{closing ? `Closing soon (${tab.closing.length})` : "Best match"}<ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setClosing(false)}>Best match</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setClosing(true)}>Closing soon ({tab.closing.length})</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div role="tablist" aria-label="Kind of opportunity" className="mt-4 flex flex-wrap gap-3 border-b pb-4">
        {tabs.map((t, i) => (
          <button key={t.key} ref={(el) => { buttons.current[i] = el; }} type="button" role="tab" id={`opp-tab-${t.key}`} aria-controls="opp-panel" aria-selected={t.key === tab.key} tabIndex={t.key === tab.key ? 0 : -1}
            onClick={() => setKey(t.key)} onKeyDown={(e) => move(e, i)}
            className={cn("rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", t.key === tab.key ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-secondary")}>
            {t.label}{t.total > 0 && ` (${t.total})`}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="opp-panel" aria-labelledby={`opp-tab-${tab.key}`}>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center text-sm text-muted-foreground">
            <p className="max-w-md">{closing ? "Nothing here closes in the next two weeks." : tab.empty.text}</p>
            {closing ? <Button size="sm" variant="outline" onClick={() => setClosing(false)}>Show best match</Button>
              : tab.empty.href && <Button asChild size="sm" variant="outline"><Link href={tab.empty.href}>{tab.empty.action}</Link></Button>}
          </div>
        ) : <>
          <ul className="divide-y">{rows.map((o, i) => <Row key={o.id} o={o} logo={logos[o.id]} first={i === 0} />)}</ul>
          {(closing ? tab.closing.length : tab.total) > rows.length && <Link href={tab.all.href} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">{tab.all.label} <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>}
        </>}
      </div>
    </section>
  );
}
