import { requirePortal } from "@/lib/auth/current";
import { companyHealth } from "@/lib/services/analytics";
import { getSetting } from "@/lib/services/settings";
import { recommendedActions } from "@/lib/bottlenecks";
import { healthBand, healthBasis, indicatorTone, type HealthKey } from "@/lib/recruitment-health";
import { HEALTH_BAR, HEALTH_TEXT } from "@/lib/health-tone";
import { TREND_RANGES, toTrendRange } from "@/lib/periods";
import { PillLink } from "@/components/app/page";
import { PeriodSelect } from "@/components/app/period-select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { listParams } from "@/lib/list-params";
import { AnalyticsHeader } from "../header";

export const metadata = { title: "Recruitment Health" };

/** Where two of the actions lead while the bottleneck pages are switched off (AI Control Center). */
const WITHOUT_DETECTOR: Partial<Record<HealthKey, string>> = { screening: "/company/candidates?stage=NEW&delayed=1", response: "/company/inbox" };

/** Analytics → Recruitment Health: the score, the five indicators behind it, and what to do about them. */
export default async function RecruitmentHealthPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const range = toTrendRange((await listParams(searchParams)).range);
  const actor = await requirePortal("COMPANY");
  const [{ health, bottlenecks }, detectorOn] = await Promise.all([companyHealth(actor, range), getSetting("aiBottlenecks")]);
  const { score, previous, parts, recommendations, priorities } = health;
  const band = score == null ? null : healthBand(score);
  const noData = parts.filter((p) => p.percent == null).map((p) => p.label);
  const change = score == null || previous == null ? null : score - previous;
  const actions = detectorOn
    ? recommendedActions(bottlenecks).map((a) => ({ key: a.kind as string, title: a.title, detail: a.detail, href: `/company/bottlenecks/${a.kind}` }))
    : priorities.map((p) => ({ key: p.key as string, title: p.action, detail: `${p.label} ${p.percent}%`, href: WITHOUT_DETECTOR[p.key] ?? p.href }));
  return (
    <>
      <AnalyticsHeader current="Recruitment Health" actions={<PeriodSelect value={range} basePath="/company/analytics/health" />} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]">
        <Card>
          <CardHeader><CardTitle className="text-lg">Overall Recruitment Health</CardTitle></CardHeader>
          <CardContent>
            <p><span className={cn("font-display text-7xl font-semibold leading-none tracking-tight tabular-nums", band && HEALTH_TEXT[band.tone])}>{score ?? "–"}</span><span className="ml-3 text-2xl text-muted-foreground">/ 100</span></p>
            {band
              ? <Badge variant={band.tone} className="mt-5 px-3 py-1 text-sm">{band.label}</Badge>
              : <p className="mt-5 text-sm text-muted-foreground">Nothing to score for this period yet. The score builds as recruitment activity is recorded.</p>}
            {band && healthBasis(parts) && <p className="mt-3 text-sm text-muted-foreground">{healthBasis(parts)}</p>}
            {change != null && <p className={cn("mt-4 text-sm font-medium", change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground")}>{change ? `${change > 0 ? "+" : "−"}${Math.abs(change)} ${Math.abs(change) === 1 ? "point" : "points"} vs previous period` : "No change vs previous period"}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-lg">Health Score Breakdown</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-5">{parts.map((p) => (
              <li key={p.key} title={p.hint} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 text-sm sm:grid-cols-[11rem_minmax(0,1fr)_4rem]">
                <span>{p.label}</span>
                <span aria-hidden="true" className="h-3.5 overflow-hidden rounded-full bg-foreground/[0.07] max-sm:order-last max-sm:col-span-2">
                  {p.percent != null && <span className={cn("block h-full rounded-full", HEALTH_BAR[indicatorTone(p.percent)])} style={{ width: `${p.percent}%` }} />}
                </span>
                {p.percent == null ? <span className="text-right text-muted-foreground">No data</span> : <span className="text-right font-semibold tabular-nums">{p.percent}%</span>}
              </li>
            ))}</ul>
          </CardContent>
        </Card>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader><CardTitle className="text-lg">Performance &amp; Recommendations</CardTitle></CardHeader>
          <CardContent>
            {recommendations.length === 0 ? <p className="text-sm text-muted-foreground">{noData.length === parts.length ? "Recommendations appear once there is recruitment activity in this period." : "Every indicator with data is at 70% or above."}</p> : (
              <ul className="space-y-7">{recommendations.map((r) => {
                const p = parts.find((x) => x.key === r.key)!;
                return (
                  <li key={r.key} className="grid gap-x-5 gap-y-2 sm:grid-cols-[6rem_minmax(0,1fr)]">
                    <Badge variant={r.tone} className="self-start justify-self-start px-3 py-1">{r.tone === "destructive" ? "Critical" : "Attention"}</Badge>
                    <div><h4 className="font-semibold">{r.label}</h4><p className="mt-1 text-sm text-muted-foreground">{p.total - p.met} of {p.total} late. {r.recommendation}</p></div>
                  </li>
                );
              })}</ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-lg">Priority Actions</CardTitle></CardHeader>
          <CardContent>
            {actions.length === 0 ? <p className="text-sm text-muted-foreground">{detectorOn ? "Nothing to do: no candidate is past your recruitment SLA." : "Nothing needs action in this period."}</p> : (
              <ul className="space-y-6">{actions.map((a) => (
                <li key={a.key} className="flex items-start justify-between gap-4">
                  <div className="min-w-0"><h4 className="font-semibold">{a.title}</h4><p className="mt-1 text-sm text-muted-foreground">{a.detail}</p></div>
                  <PillLink href={a.href} aria-label={`Open: ${a.title}`}>Open</PillLink>
                </li>
              ))}</ul>
            )}
          </CardContent>
        </Card>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Score, breakdown and recommendations: {TREND_RANGES.find((r) => r.key === range)!.option.toLowerCase()}.{detectorOn && " Priority actions: candidates past your recruitment SLA today."}</p>
    </>
  );
}
