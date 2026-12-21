import Link from "next/link";
import { AlarmClock, ArrowDown, ArrowRight, ArrowUp, CalendarDays, CalendarPlus, Check, FileText, Handshake, Minus, TriangleAlert, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { HEALTH_BANDS, healthBand, indicatorTone, type HealthPart } from "@/lib/recruitment-health";
import { SEVERITY_TONE } from "@/lib/bottlenecks";
import type { companyDashboard } from "@/lib/services/analytics";
import { cn, timeAgo } from "@/lib/utils";
import { ROUND_LABEL } from "@/lib/constants";
import { ScheduleInterview } from "@/app/company/candidates/[id]/interviews";

type Data = Awaited<ReturnType<typeof companyDashboard>>;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const linkClass = "inline-flex items-center gap-1 rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const MoreLink = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className={linkClass}>{children}<ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>;

const IconTile = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.12] text-primary"><Icon className="h-5 w-5" /></span>
);

const Nothing = ({ children }: { children: React.ReactNode }) => <p className="flex flex-1 items-center justify-center py-8 text-center text-sm text-muted-foreground">{children}</p>;

/** A dashboard panel: title, an optional link on the right, and its content. */
function Panel({ title, note, action, className, children }: { title: string; note?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <Card className={cn("flex min-w-0 flex-col p-5 sm:p-6", className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold leading-tight tracking-tight">{title}</h2>
          {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </Card>
  );
}

/** A figure: small icon and label on one line, the number centred below. With `href` the whole tile is a link. */
export function StatTile({ label, value, icon: Icon, href, active }: { label: string; value: React.ReactNode; icon: LucideIcon; href?: string; /** The list below is filtered to this figure. */ active?: boolean }) {
  const tile = (
    <Card className={cn("flex h-full flex-col gap-3 p-4", href && "transition-shadow hover:shadow-lg", active && "ring-2 ring-primary/40")}>
      <div className="flex min-h-9 items-center gap-2">
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.12] text-primary"><Icon className="h-4 w-4" /></span>
        <span className="min-w-0 text-[13px] font-medium leading-tight text-muted-foreground">{label}</span>
      </div>
      <div className="mt-auto text-center font-display text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums">{typeof value === "number" ? value.toLocaleString("en-IN") : value}</div>
    </Card>
  );
  return href ? <Link href={href} aria-current={active ? "true" : undefined} className="block h-full rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{tile}</Link> : tile;
}

const RING = { success: "stroke-success", warning: "stroke-warning", destructive: "stroke-destructive" } as const;
const HEALTH_COLOR = { success: "text-success", warning: "text-warning", destructive: "text-destructive" } as const;
const BAR = { success: "bg-success", warning: "bg-warning", destructive: "bg-destructive" } as const;

const IndicatorBar = ({ percent, label }: { percent: number | null; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? undefined} aria-valuetext={percent == null ? "No data" : undefined} className="h-2 overflow-hidden rounded-full bg-foreground/[0.07]">
    <div className={cn("h-full rounded-full", percent != null && BAR[indicatorTone(percent)])} style={{ width: `${percent ?? 0}%` }} />
  </div>
);

/** An indicator's change since the previous period, in points; nothing when either period has no data. */
function IndicatorTrend({ part, before }: { part: HealthPart; before?: HealthPart }) {
  if (part.percent == null || before?.percent == null) return null;
  const change = part.percent - before.percent;
  return <span className={cn("text-xs font-medium", change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground")}>{change ? `${change > 0 ? "+" : "−"}${plural(Math.abs(change), "pt")}` : "No change"}</span>;
}

export function HealthPanel({ health, period }: { health: Data["health"]; period: string }) {
  const { score, previous, parts, previousParts, recommendations, priorities } = health;
  const before = (p: HealthPart) => previousParts?.find((x) => x.key === p.key);
  const band = score == null ? null : healthBand(score);
  const noData = parts.filter((p) => p.percent == null).map((p) => p.label);
  const change = score == null || previous == null ? null : score - previous;
  const ChangeIcon = !change ? Minus : change > 0 ? ArrowUp : ArrowDown;
  return (
    <Panel title="Recruitment Health">
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative h-40 w-40 shrink-0" role="img" aria-label={score == null ? "No score yet" : `Recruitment health ${score} out of 100`}>
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" strokeWidth="13" className="stroke-foreground/[0.07]" />
            {!!score && <circle cx="60" cy="60" r="52" fill="none" strokeWidth="13" strokeLinecap="round" pathLength={100} strokeDasharray={100} strokeDashoffset={100 - score} className={cn("animate-ring", RING[band!.tone])} />}
          </svg>
          <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
            <span className={cn("font-display text-4xl font-semibold tracking-tight", band && HEALTH_COLOR[band.tone])}>{score ?? "–"}</span>
            <span className="ml-1 mt-2 text-sm text-muted-foreground">/ 100</span>
          </div>
        </div>
        <div className="flex flex-col items-center gap-2 sm:items-start sm:self-stretch sm:border-l sm:pl-6 sm:justify-center">
          {band ? <Badge variant={band.tone} className="px-3 py-1 text-sm">{band.label}</Badge> : <p className="max-w-[15rem] text-center text-sm text-muted-foreground sm:text-left">{noData.length === parts.length ? "Nothing to score for this period yet. The score builds as recruitment activity is recorded." : `The score needs all five indicators. No data yet for ${noData.join(", ")}.`}</p>}
          {change != null && (
            <div>
              <div className={cn("flex items-center justify-center gap-1 font-semibold sm:justify-start", change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground")}>
                <ChangeIcon aria-hidden="true" className="h-4 w-4" />{change ? `${change > 0 ? "+" : "−"}${plural(Math.abs(change), "point")}` : "No change"}
              </div>
              <div className="text-xs text-muted-foreground">vs. previous {period} ({previous})</div>
            </div>
          )}
          <Dialog>
            <DialogTrigger className={linkClass}>View health report<ArrowRight aria-hidden="true" className="h-4 w-4" /></DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Recruitment health report</DialogTitle>
                <DialogDescription>{score == null ? "There is no score for this period yet." : `${score} out of 100: Recruitment Health Score is calculated using the weighted indicators below.`}</DialogDescription>
              </DialogHeader>
              <p className="text-xs text-muted-foreground">
                Recruitment Health Score = (Screening Speed × 0.25) + (Candidate Response × 0.20) + (Interview Progress × 0.20) + (Pipeline Movement × 0.20) + (Offer Follow-through × 0.15)
              </p>
              <ul className="space-y-4">
                {parts.map((p) => (
                  <li key={p.label}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm"><span className="font-medium">{p.label}</span><span className="flex items-baseline gap-2 font-semibold tabular-nums"><IndicatorTrend part={p} before={before(p)} /><span>{p.percent == null ? "No data" : `${p.percent}%`} · Weight: {Math.round(p.weight * 100)}%</span></span></div>
                    <div className="mb-1.5"><IndicatorBar percent={p.percent} label={p.label} /></div>
                    <p className="text-xs text-muted-foreground">{p.hint}{p.total > 0 && ` · ${p.met} of ${p.total}`}</p>
                  </li>
                ))}
                <li className="flex justify-between border-t pt-3 text-sm font-semibold"><span>Total</span><span>100%</span></li>
              </ul>
              {recommendations.length > 0 && (
                <section className="space-y-3 border-t pt-4">
                  <h3 className="text-sm font-semibold">Recommendations</h3>
                  <ul className="space-y-3">
                    {recommendations.map((r) => (
                      <li key={r.key} className="text-sm"><span className={cn("font-medium", HEALTH_COLOR[r.tone])}>{r.label} · {r.percent}%</span><p className="text-muted-foreground">{r.recommendation}</p></li>
                    ))}
                  </ul>
                </section>
              )}
              <ul className="space-y-2 border-t pt-4">
                {HEALTH_BANDS.map((item) => (
                  <li key={item.label} className="flex gap-3 text-xs">
                    <span className={cn("w-28 shrink-0 font-semibold", HEALTH_COLOR[item.tone])}>{item.min}-{item.max} · {item.label}</span>
                    <span className="text-muted-foreground">{item.meaning}</span>
                  </li>
                ))}
              </ul>
              <Button asChild variant="outline"><Link href="/company/analytics">Open analytics</Link></Button>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <ul className="mt-5 space-y-3 border-t pt-4">
        {parts.map((p) => (
          <li key={p.key} title={p.hint}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{p.label}</span>
              <span className="flex shrink-0 items-baseline gap-2 tabular-nums"><IndicatorTrend part={p} before={before(p)} /><span className="font-semibold">{p.percent == null ? "No data" : `${p.percent}%`}</span></span>
            </div>
            <IndicatorBar percent={p.percent} label={p.label} />
          </li>
        ))}
      </ul>
      {priorities.length > 0 && (
        <div className="mt-4 border-t pt-4">
          <h3 className="mb-2 text-sm font-semibold">Priority actions</h3>
          <ul className="space-y-2">
            {priorities.map((r) => (
              <li key={r.key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
                <span className="flex items-center gap-2"><TriangleAlert aria-hidden="true" className={cn("h-4 w-4 shrink-0", HEALTH_COLOR[r.tone])} /><span>{r.label} is at {r.percent}%</span></span>
                <MoreLink href={r.href}>{r.action}</MoreLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

export function BottlenecksPanel({ rows }: { rows: Data["bottlenecks"] }) {
  return (
    <Panel title="Hiring Bottlenecks" note="Active candidates past your recruitment SLA, by step">
      <ul className="divide-y rounded-2xl border">
        {rows.map((r) => (
          <li key={r.kind}>
            <Link href={`/company/bottlenecks#${r.kind}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-sm transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted/60">
              <span className="min-w-0">
                <span className="block font-medium">{r.title.replace(" Bottleneck", "")}</span>
                <span className="block text-xs text-muted-foreground">{r.active === 0 ? "No candidates at this step" : `${r.overdue} of ${r.active} overdue · ${r.rate}%`}</span>
              </span>
              <Badge variant={SEVERITY_TONE[r.severity]}>{r.severity}</Badge>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-4"><MoreLink href="/company/bottlenecks">View bottleneck report</MoreLink></div>
    </Panel>
  );
}

/** One colour getting lighter along the pipeline: the stages are steps of one thing. */
const STEP = ["bg-primary", "bg-primary/85", "bg-primary/70", "bg-primary/60", "bg-primary/50", "bg-primary/40"];

export function PipelinePanel({ rows, inProgress }: { rows: Data["pipeline"]; inProgress: number }) {
  return (
    <Panel title="Recruitment Pipeline" note={inProgress ? `Where your ${plural(inProgress, "candidate")} in progress ${inProgress === 1 ? "is" : "are"} now` : undefined}>
      {inProgress === 0 ? <Nothing>No candidates in progress yet.</Nothing> : (
        <ul className="flex flex-1 flex-col justify-between gap-1">
          {rows.map((r, i) => (
            <li key={r.name}>
              <Link href={r.href} className="-mx-2 grid grid-cols-[7.5rem_minmax(0,1fr)_4.75rem] items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-muted sm:grid-cols-[8.5rem_minmax(0,1fr)_5rem]">
                <span className="truncate font-medium" title={r.name}>{r.name}</span>
                <span className="h-3 overflow-hidden rounded bg-foreground/[0.07]"><span className={cn("block h-full rounded-r", STEP[i])} style={{ width: `${r.percent}%` }} /></span>
                <span className="text-right tabular-nums"><b className="font-semibold">{r.value}</b> <span className="text-muted-foreground">({r.percent}%)</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function ActionPanel({ actions: a, tasks: t, toSchedule = 0 }: { actions: Data["actions"]; tasks: Data["tasks"]; /** Interviews the viewer still has to schedule. */ toSchedule?: number }) {
  const rows = [
    { n: t.overdue, icon: AlarmClock, title: `Finish ${plural(t.overdue, "overdue task")}`, text: "Past the deadline in the Action Center", button: "Open", href: "/company/tasks?when=overdue" },
    { n: toSchedule, icon: CalendarPlus, title: `Schedule ${plural(toSchedule, "interview")}`, text: "Candidates moved to an interview stage, no time set", button: "Schedule", href: "/company/interviews#needs-time" },
    { n: a.review, icon: FileText, title: `Review ${plural(a.review, "application")}`, text: `Waiting for a first look in ${plural(a.reviewJobs, "job")}`, button: "Review", href: "/company/candidates?stage=NEW" },
    { n: a.scorecards, icon: CalendarDays, title: `Collect ${plural(a.scorecards, "interview scorecard")}`, text: "Interviews held, feedback pending", button: "Collect", href: "/company/interviews?when=feedback" },
    { n: a.draftOffers, icon: Handshake, title: `Approve ${plural(a.draftOffers, "offer")}`, text: "Drafts ready for a final check and release", button: "Approve", href: "/company/offers?status=DRAFT" },
  ].filter((r) => r.n > 0);
  return (
    <Panel title="Action Center" action={<MoreLink href="/company/tasks">All tasks</MoreLink>}>
      <dl className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([["Overdue", t.overdue, "when=overdue", t.overdue ? "text-destructive" : ""], ["Due today", t.today, "when=today", t.today ? "text-warning" : ""], ["In progress", t.inProgress, "status=IN_PROGRESS", ""], ["Completed", t.completed, "status=COMPLETED", t.completed ? "text-success" : ""]] as const).map(([label, n, qs, tone]) => (
          <div key={label} className="relative rounded-xl bg-muted/60 px-2 py-2.5 text-center transition-colors hover:bg-muted">
            <dt className="text-xs text-muted-foreground"><Link href={`/company/tasks?${qs}`} className="after:absolute after:inset-0">{label}</Link></dt>
            <dd className={cn("mt-1 text-lg font-semibold leading-none tabular-nums", tone)}>{n}</dd>
          </div>
        ))}
      </dl>
      {rows.length === 0 ? <Nothing><Check aria-hidden="true" className="mr-1.5 h-4 w-4 text-primary" />Nothing is waiting for you.</Nothing> : (
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.href} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <IconTile icon={r.icon} />
              <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{r.title}</div><div className="text-xs text-muted-foreground">{r.text}</div></div>
              <Button asChild size="sm" className="w-20"><Link href={r.href} aria-label={r.title}>{r.button}</Link></Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function RecommendedPanel({ candidates, className }: { candidates: Data["recommended"]; className?: string }) {
  return (
    <Panel title="Recommended Candidates" className={className} action={<MoreLink href="/company/candidates">View more</MoreLink>}>
      {candidates.length === 0 ? <Nothing>New applicants whose skills fit your open jobs will show here.</Nothing> : (
        <ul className="divide-y">
          {candidates.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
              <Avatar name={c.name} className="h-10 w-10 bg-primary/[0.12] text-primary" />
              <div className="min-w-0 flex-1 basis-28">
                <div className="truncate text-sm font-semibold">{c.name}</div>
                <div className="flex text-xs text-muted-foreground" title="Share of the job's required skills the candidate has"><span className="truncate">{c.jobTitle}</span><span className="shrink-0 whitespace-pre"> · {c.percent}% match</span></div>
              </div>
              <div className="flex flex-wrap gap-1.5 max-sm:order-last max-sm:w-full">
                {c.skills.slice(0, 3).map((s) => <span key={s} className="rounded-md bg-primary/[0.12] px-2 py-0.5 text-xs font-medium text-primary">{s}</span>)}
              </div>
              <Button asChild size="sm" variant="outline"><Link href={`/company/candidates/${c.id}`} aria-label={`View ${c.name}'s profile`}>View profile</Link></Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** "10:00 am – 10:45 am" and "Tomorrow, 28 Jan IST", in the interview's own time zone. */
function when(start: Date, minutes: number, timeZone: string) {
  const time = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone, hour: "numeric", minute: "2-digit" }).format(d);
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
  const now = Date.now();
  const name = day(start) === day(new Date(now)) ? "Today" : day(start) === day(new Date(now + 86_400_000)) ? "Tomorrow" : new Intl.DateTimeFormat("en-IN", { timeZone, weekday: "short" }).format(start);
  const zone = new Intl.DateTimeFormat("en-IN", { timeZone, timeZoneName: "short" }).formatToParts(start).find((p) => p.type === "timeZoneName")?.value ?? "";
  return { time: `${time(start)} – ${time(new Date(+start + minutes * 60_000))}`, date: `${name}, ${new Intl.DateTimeFormat("en-IN", { timeZone, day: "numeric", month: "short" }).format(start)} ${zone}` };
}

type Team = React.ComponentProps<typeof ScheduleInterview>["team"];

/** Candidates whose interview has no time yet, above the interviews that have one. `team` (to pick interviewers from) adds the Schedule button. */
function NeedsTime({ toSchedule: { total, first }, team }: { toSchedule: Data["toSchedule"]; team?: Team }) {
  return (
    <section aria-label="Interviews to schedule" className="mb-4 rounded-2xl border border-warning/40 bg-warning/[0.07] p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Needs a time ({total})</h3>
        {total > first.length && <Link href="/company/interviews#needs-time" className={linkClass}>See all {total}</Link>}
      </div>
      <ul className="divide-y divide-warning/25">
        {first.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <Link href={`/company/candidates/${c.id}`} className="block truncate text-sm font-semibold hover:text-primary">{c.name}</Link>
              <p className="truncate text-xs text-muted-foreground">{c.jobTitle}</p>
              <p className="text-xs text-muted-foreground">{c.stage} · moved {timeAgo(c.since)}</p>
            </div>
            {team ? <ScheduleInterview applicationId={c.id} team={team} round={c.round} label="Schedule" title={`Schedule ${ROUND_LABEL[c.round]} · ${c.name}`} /> : <Badge variant="warning" className="shrink-0">not scheduled</Badge>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function UpcomingPanel({ interviews, toSchedule, team, className }: { interviews: Data["upcoming"]; toSchedule: Data["toSchedule"]; team?: Team; className?: string }) {
  return (
    <Panel title="Upcoming Interviews" className={className} action={<MoreLink href="/company/interviews">View all</MoreLink>}>
      {toSchedule.total > 0 && <NeedsTime toSchedule={toSchedule} team={team} />}
      {interviews.length === 0 ? <Nothing>No interviews scheduled.</Nothing> : (
        <ul className="divide-y">
          {interviews.map((i) => {
            const w = when(i.scheduledAt, i.durationMinutes, i.timezone);
            return (
              <li key={i.id} className="py-1.5 first:pt-0 last:pb-0">
                <Link href={`/company/candidates/${i.applicationId}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-muted">
                  <IconTile icon={CalendarDays} />
                  <div className="grid min-w-0 flex-1 gap-x-4 sm:grid-cols-2">
                    <div className="min-w-0"><div className="text-sm font-semibold">{w.time}</div><div className="text-xs text-muted-foreground">{w.date}</div></div>
                    <div className="min-w-0 sm:border-l sm:pl-4"><div className="truncate text-sm font-semibold">{i.application.job.title}</div><div className="truncate text-xs text-muted-foreground">{i.application.student.user.name}</div></div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
