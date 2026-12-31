import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getActor } from "@/lib/auth/current";
import { PRINCIPAL_LABEL } from "@/lib/permissions";
import { KpiCard, PageHeader } from "./page";

export type Stat = { label: string; value: React.ReactNode; icon: LucideIcon; href?: string; hint?: string; pending?: number; tone?: "default" | "success" | "warning" | "destructive" };
/** A line of the overview card: what it is, how things stand, and a pill that opens the screen to work on it. */
export type Row = { title: string; note: string; href: string; action: string };
/** Without `href` it only informs. */
export type Insight = { title: string; note: string; href?: string };

/**
 * The one layout of every admin section: four figures, the section's work, and shortcuts with how things
 * stand. `corner` is a fifth figure at the top right, level with the title and above the last tile.
 * `scrollRows` keeps a full list inside the overview card instead of stretching the page.
 */
export async function AdminSection({ title, description, actions, corner, stats, rows, rowsLink, scrollRows, empty = "Nothing here yet.", insights }: {
  title: string; description: string; actions?: React.ReactNode; corner?: Stat & { href: string }; stats: Stat[]; rows: Row[]; rowsLink?: { href: string; label: string }; scrollRows?: boolean; empty?: string; insights: Insight[];
}) {
  const role = (await getActor())?.role === "SUPER_ADMIN" ? PRINCIPAL_LABEL.SUPER_ADMIN : PRINCIPAL_LABEL.PLATFORM_ADMIN;
  return (
    <>
      {corner ? (
        <div className="grid gap-x-4 xl:grid-cols-4">
          <div className="min-w-0 xl:col-span-3"><PageHeader title={title} crumb={role} description={description} actions={actions} /></div>
          <CornerTile {...corner} />
        </div>
      ) : <PageHeader title={title} crumb={role} description={description} actions={actions} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((s) => <KpiCard key={s.label} {...s} />)}</div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
            <CardTitle>{title} Overview</CardTitle>
            {rowsLink && <Link href={rowsLink.href} className="shrink-0 text-xs font-semibold text-brand-teal hover:underline">{rowsLink.label}</Link>}
          </CardHeader>
          <CardContent className={scrollRows ? "max-h-[32rem] overflow-y-auto" : undefined}><SectionRows rows={rows} empty={empty} /></CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Insights &amp; Actions</CardTitle></CardHeader>
          <CardContent className="space-y-2">{insights.map((i) => <InsightLine key={i.title} {...i} />)}</CardContent>
        </Card>
      </div>
    </>
  );
}

/** A figure on one line, so the tile is no taller than the title beside it. */
function CornerTile({ label, value, icon: Icon, href }: Stat & { href: string }) {
  return (
    <Link href={href} className="panel group mb-4 flex items-center gap-2.5 self-end p-5 transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/[0.07] text-primary"><Icon aria-hidden="true" className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">{label}</span>
      <span className="font-display text-[2rem] font-medium leading-none tracking-tight tabular-nums">{value}</span>
      <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 self-start text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  );
}

export function SectionRows({ rows, empty }: { rows: Row[]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y">
      {rows.map((r) => (
        <li key={r.title + r.href} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <div className="break-words text-sm font-medium">{r.title}</div>
            <p className="mt-0.5 text-xs text-muted-foreground">{r.note}</p>
          </div>
          <Link href={r.href} aria-label={`${r.action}: ${r.title}`} className="shrink-0 rounded-full bg-brand-teal/[0.12] px-4 py-1.5 text-xs font-semibold text-brand-teal transition-colors hover:bg-brand-teal hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{r.action}</Link>
        </li>
      ))}
    </ul>
  );
}

function InsightLine({ title, note, href }: Insight) {
  const text = <span className="min-w-0 flex-1"><b className="block text-sm font-medium">{title}</b><span className="text-xs text-muted-foreground">{note}</span></span>;
  const tile = "flex items-center gap-3 rounded-2xl bg-muted/70 px-4 py-3";
  if (!href) return <div className={tile}>{text}</div>;
  return <Link href={href} className={`${tile} transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}>{text}<ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" /></Link>;
}

/** A page's list of rows on its own card (alerts, suggestions). The page header names it. */
export function RowsCard({ rows, empty }: { rows: Row[]; empty: string }) {
  return (
    <Card className="max-w-4xl">
      <CardContent className="pt-6"><SectionRows rows={rows} empty={empty} /></CardContent>
    </Card>
  );
}
