import Link from "next/link";
import { subDays } from "date-fns";
import { endOfDay, formatZoned as format, startOfDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { parseRange } from "@/lib/services/analytics";
import { graduationYearOptions } from "@/lib/services/settings";
import { FilterBar, FilterInput, FilterSelect, PageHeader } from "@/components/app/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HatchBar, Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { cn, pct } from "@/lib/utils";

/** What the pages opened from the Platform Analytics overview share: filters, header and cards. */

const PRESETS = [7, 30, 90];
type SegmentKey = "college" | "batch" | "industry";
export type AnalyticsParams = { from?: string; to?: string; days?: string } & Partial<Record<SegmentKey, string>>;

export function readFilters(sp: AnalyticsParams) {
  const days = PRESETS.find((d) => String(d) === sp.days) ?? (sp.from || sp.to ? undefined : 30);
  let range = days ? { from: startOfDay(subDays(new Date(), days - 1)), to: new Date() } : parseRange(sp, 30);
  if (range.from > range.to) range = { from: startOfDay(range.to), to: endOfDay(range.from) }; // dates entered the wrong way round
  return { days, range, segment: { college: sp.college || undefined, batch: Number(sp.batch) || undefined, industry: sp.industry || undefined } };
}

/** Title, 7/30/90 day shortcuts and the filter form. `segments`: the filters that apply to this page. */
export async function AnalyticsHeader({ title, path, sp, segments }: { title: string; path: string; sp: AnalyticsParams; segments: SegmentKey[] }) {
  const { days, range } = readFilters(sp);
  const [colleges, industries] = await Promise.all([
    segments.includes("college") ? db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : [],
    segments.includes("industry") ? db.organization.findMany({ where: { type: "COMPANY", industry: { not: null } }, distinct: ["industry"], select: { industry: true } }) : [],
  ]);
  const keep = Object.fromEntries(segments.flatMap((k) => (sp[k] ? [[k, sp[k]]] : []))) as Record<string, string>;
  return (
    <>
      <PageHeader title={title} back={{ href: "/admin/analytics", label: "Platform Analytics" }} description={`${format(range.from, "dd MMM yyyy")} to ${format(range.to, "dd MMM yyyy")}`}
        actions={<nav aria-label="Date range" className="flex gap-1.5">{PRESETS.map((d) => (
          <Link key={d} href={`${path}?${new URLSearchParams({ ...keep, days: String(d) })}`} scroll={false} aria-current={days === d ? "true" : undefined}
            className={cn("rounded-full px-4 py-2 text-sm transition-colors", days === d ? "bg-primary font-medium text-primary-foreground" : "bg-card text-foreground/75 shadow-sm ring-1 ring-black/[0.04] hover:text-foreground")}>{d} days</Link>
        ))}</nav>} />
      {/* The fields keep what they first showed; the key resets them when a shortcut changes the dates. */}
      <FilterBar key={JSON.stringify(sp)} action={path}>
        <FilterInput label="From" name="from" type="date" defaultValue={format(range.from, "yyyy-MM-dd")} className="max-w-[180px]" />
        <FilterInput label="To" name="to" type="date" defaultValue={format(range.to, "yyyy-MM-dd")} className="max-w-[180px]" />
        {segments.includes("college") && <FilterSelect label="College" name="college" defaultValue={sp.college} options={colleges.map((c) => ({ value: c.id, label: c.name }))} className="sm:max-w-[220px]" />}
        {segments.includes("batch") && <FilterSelect label="Batch" name="batch" defaultValue={sp.batch} options={graduationYearOptions().map((y) => ({ value: String(y), label: String(y) }))} />}
        {segments.includes("industry") && <FilterSelect label="Industry" name="industry" defaultValue={sp.industry} options={industries.map((i) => i.industry!).sort().map((i) => ({ value: i, label: i }))} className="sm:max-w-[220px]" />}
      </FilterBar>
    </>
  );
}

export function ChartCard({ title, description, className, children }: { title: string; description?: string; className?: string; children: React.ReactNode }) {
  return (
    <Card className={className}>
      <CardHeader><CardTitle>{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** A table on its own card, or `empty` when it has no rows. */
export function TableCard({ title, description, head, rows, empty, className }: { title: string; description?: string; head: string[]; rows: { key: string; cells: React.ReactNode[] }[]; empty: string; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader><CardTitle>{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</CardHeader>
      {rows.length === 0 ? <CardContent><p className="text-sm text-muted-foreground">{empty}</p></CardContent> : (
        <Table>
          <THead><TR>{head.map((h) => <TH key={h}>{h}</TH>)}</TR></THead>
          <TBody>{rows.map((r) => <TR key={r.key}>{r.cells.map((c, i) => <TD key={head[i]} className="tabular-nums">{c}</TD>)}</TR>)}</TBody>
        </Table>
      )}
    </Card>
  );
}

/** Each step with its share of the first one. */
export function StepsCard({ title, description, steps, className }: { title: string; description: string; steps: { name: string; value: number }[]; className?: string }) {
  const first = steps[0]!.value;
  return (
    <ChartCard title={title} description={description} className={className}>
      {first === 0 ? <p className="text-sm text-muted-foreground">Nothing in this period.</p> : (
        <ol className="space-y-4">{steps.map((s, i) => (
            <li key={s.name}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm"><span>{s.name}</span><span className="font-semibold tabular-nums">{s.value}{i > 0 && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{Math.round(pct(s.value, first))}%</span>}</span></div>
              {s.value > 0 ? <HatchBar value={pct(s.value, first)} label={s.name} /> : <div className="h-7 rounded-full bg-foreground/[0.04]" />}
            </li>
        ))}</ol>
      )}
    </ChartCard>
  );
}
