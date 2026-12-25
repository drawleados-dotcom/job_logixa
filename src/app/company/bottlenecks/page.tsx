import Link from "next/link";
import { CalendarClock, ClipboardCheck, FileSearch, Handshake, Lightbulb, MessageSquare, Settings, type LucideIcon } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { bottleneckReport } from "@/lib/services/bottlenecks";
import { MIN_SAMPLE, SEVERITY_TONE, type BottleneckKind } from "@/lib/bottlenecks";
import { PageHeader } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { QuickActions } from "./quick-actions";
import { getSetting } from "@/lib/services/settings";

const ICON: Record<BottleneckKind, LucideIcon> = { screening: FileSearch, interview: CalendarClock, assessment: ClipboardCheck, approval: Handshake, communication: MessageSquare };
const RATE = { success: "text-success", warning: "text-warning", destructive: "text-destructive", secondary: "text-muted-foreground" } as const;
const SHOWN = 25;
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** Hiring Bottleneck Detector: who is past the Recruitment SLA at each step, and what to do about it. */
export default async function BottlenecksPage() {
  const actor = await requirePortal("COMPANY");
  // Switched off by the platform (AI Control Center).
  if (!(await getSetting("aiBottlenecks"))) return <PageHeader title="Hiring bottlenecks" back={{ href: "/company", label: "Dashboard" }} description="Bottleneck detection is switched off on this platform." />;
  const { bottlenecks, screeningLoad, availability, canAct } = await bottleneckReport(actor);
  const slot = (start: Date, end: Date) => {
    const f = (o: Intl.DateTimeFormatOptions, d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: availability.timeZone, ...o }).format(d);
    return `${f({ weekday: "short", day: "numeric", month: "short" }, start)}, ${f({ hour: "numeric", minute: "2-digit" }, start)} – ${f({ hour: "numeric", minute: "2-digit" }, end)}`;
  };
  return (
    <>
      <PageHeader title="Hiring bottlenecks" back={{ href: "/company", label: "Dashboard" }}
        description={`Active candidates waiting longer than your recruitment SLA, in business days. Below 10% overdue is healthy, 10% to 20% a warning, 20% or more critical. Steps with fewer than ${MIN_SAMPLE} candidates aren't rated.`}
        actions={<Button asChild variant="outline"><Link href="/company/settings#recruitment-sla"><Settings /> Recruitment SLAs</Link></Button>} />
      <div className="space-y-6">
        {bottlenecks.map((b) => {
          const Icon = ICON[b.kind];
          return (
            <Card key={b.kind} id={b.kind} className="scroll-mt-24">
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0 sm:flex-nowrap">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" /><CardTitle>{b.title}</CardTitle></div>
                  <p className="mt-1 text-sm text-muted-foreground">{b.description} · {b.sla}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-sm">
                  <span className="text-muted-foreground">{b.active === 0 ? "No active candidates" : <>{b.overdue} of {b.active} overdue · <b className={cn("font-semibold tabular-nums", RATE[SEVERITY_TONE[b.severity]])}>{b.rate}%</b></>}</span>
                  <Badge variant={SEVERITY_TONE[b.severity]}>{b.severity}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="flex items-start gap-2 rounded-2xl bg-muted/60 px-4 py-3 text-sm"><Lightbulb aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{b.recommendation}</span></p>

                {b.kind === "screening" && b.overdue > 0 && (
                  <div>
                    <h4 className="mb-2 text-sm font-semibold">Screening queue by recruiter</h4>
                    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{screeningLoad.map((r) => (
                      <li key={r.id ?? "none"}>
                        <Link href={`/company/candidates?assigned=${r.id ?? "none"}&delayed=1`} className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm hover:bg-muted/60">
                          <span className="truncate font-medium">{r.name}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{r.pending} pending · <span className={r.overdue ? "text-destructive" : undefined}>{r.overdue} overdue</span></span>
                        </Link>
                      </li>
                    ))}</ul>
                  </div>
                )}

                {b.kind === "interview" && b.overdue > 0 && (
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                      <h4 className="mb-2 text-sm font-semibold">Suggested interview slots</h4>
                      {availability.slots.length === 0 ? <p className="text-sm text-muted-foreground">Nobody on the team is free in the next three business days.</p> : (
                        <ul className="space-y-2">{availability.slots.map((s) => (
                          <li key={+s.start} className="rounded-xl border px-3 py-2 text-sm">
                            <div className="font-medium">{slot(s.start, s.end)}</div>
                            <div className="text-xs text-muted-foreground">Free: {s.free.slice(0, 4).join(", ")}{s.free.length > 4 && ` and ${s.free.length - 4} more`}</div>
                          </li>
                        ))}</ul>
                      )}
                    </div>
                    <div>
                      <h4 className="mb-2 text-sm font-semibold">Interviewers, next three business days</h4>
                      <ul className="space-y-2">{[...availability.interviewers].sort((x, y) => Number(x.available) - Number(y.available)).slice(0, 8).map((p) => (
                        <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
                          <span className="truncate font-medium">{p.name}</span>
                          <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">{p.booked} booked<Badge variant={p.available ? "success" : "destructive"}>{p.available ? "Available" : "Unavailable"}</Badge></span>
                        </li>
                      ))}</ul>
                    </div>
                    <p className="text-xs text-muted-foreground lg:col-span-2">Based on interviews booked in Talentsphere, 10 am to 6 pm. Other calendars aren&apos;t checked. <Link href="/company/interviews" className="text-primary hover:underline">Schedule interviews</Link></p>
                  </div>
                )}

                {b.rows.length > 0 && (
                  <>
                    <ul className="divide-y rounded-2xl border lg:hidden">{b.rows.slice(0, SHOWN).map((r) => (
                      <li key={r.id} className="space-y-2 p-4 text-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0"><Link href={r.href} className="block truncate font-medium hover:text-primary">{r.name}</Link><p className="truncate text-xs text-muted-foreground">{r.jobTitle} · {r.stage}</p></div>
                          <div className="shrink-0 text-right"><b className="block">{days(r.waitingDays)}</b><span className="text-xs text-destructive">{r.overdueDays ? `${r.overdueDays} overdue` : "Overdue today"}</span></div>
                        </div>
                        <p className="text-xs text-muted-foreground">{r.reason}</p>
                        <div className="flex flex-wrap gap-2"><Button asChild size="sm"><Link href={r.href}>{r.action}</Link></Button>{canAct && <QuickActions row={r} draft={r.draft} />}</div>
                      </li>
                    ))}</ul>
                    <div className="rounded-2xl border max-lg:hidden">
                      <Table>
                        <THead><TR><TH>Candidate</TH><TH>Position</TH><TH>Stage</TH><TH>Waiting</TH><TH>Recommended action</TH></TR></THead>
                        <TBody>{b.rows.slice(0, SHOWN).map((r) => (
                          <TR key={r.id}>
                            <TD><Link href={r.href} className="font-medium hover:text-primary">{r.name}</Link><div className="text-xs text-muted-foreground">{r.reason}</div></TD>
                            <TD>{r.jobTitle}</TD>
                            <TD>{r.stage}</TD>
                            <TD className="whitespace-nowrap tabular-nums">{days(r.waitingDays)}<div className="text-xs text-destructive">{r.overdueDays ? `${r.overdueDays} overdue` : "Overdue today"}</div></TD>
                            <TD><div className="flex flex-wrap gap-2"><Button asChild size="sm"><Link href={r.href}>{r.action}</Link></Button>{canAct && <QuickActions row={r} draft={r.draft} />}</div></TD>
                          </TR>
                        ))}</TBody>
                      </Table>
                    </div>
                    {b.rows.length > SHOWN && <p className="text-xs text-muted-foreground">Showing the {SHOWN} longest waits of {b.rows.length}.</p>}
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </>
  );
}
