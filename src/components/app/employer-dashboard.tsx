import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, Check, FileText, Handshake, Minus, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { HEALTH_BANDS, healthBand } from "@/lib/recruitment-health";
import type { companyDashboard } from "@/lib/services/analytics";
import { cn } from "@/lib/utils";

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

export function StatTile({ label, value, icon, href }: { label: string; value: number; icon: LucideIcon; href: string }) {
  return (
    <Link href={href} className="block h-full rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="flex h-full items-start gap-3 p-4 transition-shadow hover:shadow-lg">
        <IconTile icon={icon} />
        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          <div className="text-[13px] font-medium leading-tight text-muted-foreground">{label}</div>
          <div className="mt-auto pt-1.5 font-display text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums">{value.toLocaleString("en-IN")}</div>
        </div>
      </Card>
    </Link>
  );
}

const RING = { success: "stroke-success", warning: "stroke-warning", destructive: "stroke-destructive" } as const;
const HEALTH_COLOR = { success: "text-success", warning: "text-warning", destructive: "text-destructive" } as const;

export function HealthPanel({ health, period }: { health: Data["health"]; period: string }) {
  const { score, previous, parts } = health;
  const band = score == null ? null : healthBand(score);
  const change = score == null || previous == null ? null : score - previous;
  const ChangeIcon = !change ? Minus : change > 0 ? ArrowUp : ArrowDown;
  return (
    <Panel title="Recruitment Health">
      <div className="flex flex-1 flex-col items-center gap-6 sm:flex-row">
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
          {band ? <Badge variant={band.tone} className="px-3 py-1 text-sm">{band.label}</Badge> : <p className="max-w-[15rem] text-center text-sm text-muted-foreground sm:text-left">Nothing to score for this period yet. The score builds as recruitment activity is recorded.</p>}
          {change != null && (
            <div>
              <div className={cn("flex items-center justify-center gap-1 font-semibold sm:justify-start", change > 0 ? "text-primary" : change < 0 ? "text-destructive" : "text-muted-foreground")}>
                <ChangeIcon aria-hidden="true" className="h-4 w-4" />{change ? `${change > 0 ? "+" : "−"}${plural(Math.abs(change), "point")}` : "No change"}
              </div>
              <div className="text-xs text-muted-foreground">vs. previous {period} ({previous})</div>
            </div>
          )}
          <Dialog>
            <DialogTrigger className={linkClass}>View health report<ArrowRight aria-hidden="true" className="h-4 w-4" /></DialogTrigger>
            <DialogContent>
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
                    <div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-medium">{p.label}</span><span className="font-semibold tabular-nums">{p.percent == null ? "No data" : `${p.percent}%`} · Weight: {Math.round(p.weight * 100)}%</span></div>
                    <div className="my-1.5 h-2 overflow-hidden rounded-full bg-foreground/[0.07]"><div className="h-full rounded-full bg-primary" style={{ width: `${p.percent ?? 0}%` }} /></div>
                    <p className="text-xs text-muted-foreground">{p.hint}{p.total > 0 && ` · ${p.met} of ${p.total}`}</p>
                  </li>
                ))}
                <li className="flex justify-between border-t pt-3 text-sm font-semibold"><span>Total</span><span>100%</span></li>
              </ul>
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
    </Panel>
  );
}

export function BottlenecksPanel({ rows }: { rows: Data["bottlenecks"] }) {
  return (
    <Panel title="Hiring Bottlenecks" note="Candidates waiting longer than the stage allows">
      {rows.length === 0 ? <Nothing>No one is waiting too long. Every candidate is within the time limit.</Nothing> : (
        <>
          <ul className="divide-y rounded-2xl border">
            {rows.slice(0, 3).map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="grid grid-cols-[minmax(0,1fr)_auto_5rem] items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-muted/60">
                  <span className="min-w-0"><span className="block truncate font-medium">{r.name}</span><span className="block truncate text-xs text-muted-foreground">Limit {plural(r.limitDays, "day")}</span></span>
                  <span className={cn("font-medium tabular-nums", r.severity === "Critical" ? "text-destructive" : "text-warning")}>{r.overdue} overdue</span>
                  <Badge variant={r.severity === "Critical" ? "destructive" : "warning"} className="justify-self-end">{r.severity}</Badge>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-4"><MoreLink href="/company/candidates?delayed=1">View delayed applications</MoreLink></div>
        </>
      )}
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

export function ActionPanel({ actions: a }: { actions: Data["actions"] }) {
  const rows = [
    { n: a.review, icon: FileText, title: `Review ${plural(a.review, "application")}`, text: `Waiting for a first look in ${plural(a.reviewJobs, "job")}`, button: "Review", href: "/company/candidates?stage=NEW" },
    { n: a.scorecards, icon: CalendarDays, title: `Collect ${plural(a.scorecards, "interview scorecard")}`, text: "Interviews held, feedback pending", button: "Collect", href: "/company/interviews?when=feedback" },
    { n: a.draftOffers, icon: Handshake, title: `Approve ${plural(a.draftOffers, "offer")}`, text: "Drafts ready for a final check and release", button: "Approve", href: "/company/offers?status=DRAFT" },
  ].filter((r) => r.n > 0);
  return (
    <Panel title="Action Center">
      {rows.length === 0 ? <Nothing><Check aria-hidden="true" className="mr-1.5 h-4 w-4 text-primary" />Nothing is waiting for you.</Nothing> : (
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.button} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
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

export function UpcomingPanel({ interviews, className }: { interviews: Data["upcoming"]; className?: string }) {
  return (
    <Panel title="Upcoming Interviews" className={className} action={<MoreLink href="/company/interviews">View all</MoreLink>}>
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
