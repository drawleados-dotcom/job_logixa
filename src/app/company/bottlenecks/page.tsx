import Link from "next/link";
import { Settings } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { bottleneckReport } from "@/lib/services/bottlenecks";
import { getSetting } from "@/lib/services/settings";
import { bottleneckSummary, MIN_SAMPLE, recommendedActions, SEVERITY_TONE, type Severity } from "@/lib/bottlenecks";
import { KpiCard, PageHeader } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata = { title: "Hiring Bottlenecks" };

const TITLE = "Hiring Bottleneck Detector";
const BAR: Record<Severity, string> = { Critical: "bg-destructive", Warning: "bg-warning", Healthy: "bg-success", "Low sample": "bg-muted-foreground/60" };
const caseHref = (kind: string) => `/company/bottlenecks/${kind}`;

/** Hiring Bottleneck Detector: how many candidates are past the Recruitment SLA at each stage, and what to do first. */
export default async function BottlenecksPage() {
  const actor = await requirePortal("COMPANY");
  // Switched off by the platform (AI Control Center).
  if (!(await getSetting("aiBottlenecks"))) return <PageHeader title={TITLE} back={{ href: "/company", label: "Dashboard" }} description="Bottleneck detection is switched off on this platform." />;
  const { bottlenecks, activeCandidates } = await bottleneckReport(actor);
  const { overdue, critical, longestDelay } = bottleneckSummary(bottlenecks);
  const actions = recommendedActions(bottlenecks);
  return (
    <>
      <PageHeader title={TITLE}
        description={<>Talentsphere / <Link href="/company" className="hover:text-foreground hover:underline">Employer Portal</Link> / {TITLE}</>}
        actions={<Button asChild variant="outline"><Link href="/company/settings#recruitment-sla"><Settings /> Recruitment SLAs</Link></Button>} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard label="Active candidates" value={activeCandidates} />
        <KpiCard label="Overdue cases" value={overdue} />
        <KpiCard label="Critical stages" value={critical} />
        <KpiCard label="Longest delay" value={`${longestDelay} ${longestDelay === 1 ? "day" : "days"}`} />
      </div>
      <div className="mt-5 grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Card className="flex flex-col">
          <CardHeader><CardTitle className="text-lg">Stage Bottleneck Analysis</CardTitle></CardHeader>
          <CardContent className="flex flex-1 flex-col">
            <ul className="space-y-7">
              {bottlenecks.map((b) => (
                <li key={b.kind} id={b.kind} className="grid scroll-mt-24 grid-cols-[minmax(0,1fr)_6rem] items-center gap-4 sm:gap-8">
                  <div className="min-w-0">
                    <Link href={caseHref(b.kind)} className="font-semibold hover:text-primary hover:underline">{b.label}</Link>
                    <p className="mt-1 text-sm text-muted-foreground">{b.active === 0 ? "No active candidates" : `${b.overdue} of ${b.active} overdue`}</p>
                    <div role="progressbar" aria-label={`${b.label}: overdue`} aria-valuenow={b.rate ?? 0} aria-valuemin={0} aria-valuemax={100} className="mt-2.5 h-3.5 overflow-hidden rounded-full bg-foreground/[0.07]">
                      <div className={cn("h-full rounded-full", BAR[b.severity])} style={{ width: `${b.rate ?? 0}%` }} />
                    </div>
                  </div>
                  <Badge variant={SEVERITY_TONE[b.severity]} className="justify-self-end px-3 py-1">{b.severity}</Badge>
                </li>
              ))}
            </ul>
            <p className="mt-auto pt-7 text-xs text-muted-foreground">Overdue means waiting longer than your recruitment SLA, in business days. Below 10% overdue is healthy, 10% to 20% a warning, 20% or more critical. Stages with fewer than {MIN_SAMPLE} candidates aren&apos;t rated. A candidate can be overdue at a stage and for a reply.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-lg">Recommended Actions</CardTitle></CardHeader>
          <CardContent>
            {actions.length === 0 ? <p className="text-sm text-muted-foreground">Nothing to do: no candidate is past your recruitment SLA.</p> : (
              <ol className="space-y-6">
                {actions.map((a, i) => (
                  <li key={a.kind}>
                    <h4 className="font-semibold">{i + 1}. {a.title}</h4>
                    <p className="mt-1 text-sm text-muted-foreground">{a.detail}</p>
                    <Link href={caseHref(a.kind)} aria-label={`View cases: ${a.title}`} className="mt-2.5 inline-flex rounded-full bg-success/[0.12] px-4 py-1.5 text-sm font-semibold text-success transition-colors hover:bg-success/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">View cases</Link>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
