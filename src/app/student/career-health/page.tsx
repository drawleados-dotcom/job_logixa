import Link from "next/link";
import { ArrowRight, Check, RefreshCw } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { SKILL_TARGET } from "@/lib/services/career";
import { careerHealthPage, PLAN_DAYS } from "@/lib/services/career-plan";
import { renewPlanAction } from "@/server/actions/student";
import { PageHeader } from "@/components/app/page";
import { ActionButton } from "@/components/app/action-button";
import { Progress } from "@/components/ui/misc";
import { cn, formatDate } from "@/lib/utils";
import { daysUntil } from "../jobs/closes-in";
import { TargetRole } from "../target-role";
import { PlanStatus } from "./plan-status";

const TITLE = "text-xl font-semibold text-primary";
const CARD = "panel min-w-0 p-5 sm:p-6";
const LINK = "inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal hover:underline";
const points = (n: number) => `${n > 0 ? "+" : ""}${n} point${Math.abs(n) === 1 ? "" : "s"}`;
const status = (score: number) => (score >= 80 ? "Career ready" : score >= 40 ? "Progressing toward career readiness" : "Just getting started");

/** A student's readiness, skill gaps and 30-day plan. The score is the one on the dashboard. */
export default async function CareerHealthPage({ searchParams }: { searchParams: Promise<{ skills?: string }> }) {
  const all = (await searchParams).skills === "all";
  const { career: { health, role, roles, keySkills, allSkills }, plan } = await careerHealthPage(await requirePortal("STUDENT"));
  const skills = all ? allSkills : keySkills;
  const day = (n: number) => new Date(+plan.startedOn + n * 86400_000);
  // Four weeks; the last one takes the two days left of the 30.
  const weeks = plan.steps.map((s, i) => ({ ...s, from: day(i * 7), to: day(i === plan.steps.length - 1 ? PLAN_DAYS - 1 : i * 7 + 6) }));
  const done = weeks.filter((w) => w.status === "DONE").length;

  return (
    <>
      <PageHeader title="Career Health" compact description="Understand your readiness, skill gaps and the next steps to improve." />

      {/* No score while Career Readiness is switched off (AI Control Center). */}
      {health && (
        <div className="mb-5 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <section aria-labelledby="score-title" className={CARD}>
            <h2 id="score-title" className={TITLE}>Your Career Health score</h2>
            <p className="mt-4"><span className="font-display text-6xl font-semibold leading-none tabular-nums text-primary">{health.score}</span> <span className="ml-2 text-2xl text-muted-foreground">/ 100</span></p>
            <Progress value={health.score} tone="teal" className="mt-5 h-3" />
            <p className={cn("mt-4 font-semibold", health.change === null ? "text-sm font-normal text-muted-foreground" : health.change < 0 ? "text-warning" : "text-brand-teal")}>
              {health.change === null ? "Visit again another day to see how your score changes." : health.change ? `${points(health.change)} this month` : "Steady this month"}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">Status: {status(health.score)}</p>
          </section>

          <section aria-labelledby="parts-title" className={CARD}>
            <h2 id="parts-title" className={TITLE}>Readiness breakdown</h2>
            <ul className="mt-5 space-y-5">
              {health.parts.map((p) => (
                <li key={p.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 text-sm sm:grid-cols-[11rem_minmax(0,1fr)_3rem]">
                  <Link href={p.href} className="font-medium hover:text-primary hover:underline">{p.label}</Link>
                  {p.percent === null ? <span className="text-right text-muted-foreground sm:col-span-2 sm:text-left">{p.none}</span> : <>
                    <Progress value={p.percent} tone="teal" className="max-sm:order-last max-sm:col-span-2" />
                    <span className="text-right font-semibold tabular-nums text-primary">{p.percent}%</span>
                  </>}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-muted-foreground">Your score is the average of these. A part without a percentage doesn&apos;t count yet.</p>
          </section>
        </div>
      )}

      <section id="skills" aria-labelledby="skills-title" className={cn(CARD, "mb-5 scroll-mt-24")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="skills-title" className={TITLE}>Skill gap analysis</h2>
            <p className="mt-1 text-sm text-muted-foreground">{role ? `Target career: ${role}` : "Choose the role you want to see which skills its jobs ask for, and how close you are."}</p>
          </div>
          <TargetRole roles={roles} />
        </div>
        {skills.length > 0 ? (
          <ul className="mt-5 space-y-5">
            {skills.map((s) => {
              const gap = Math.max(0, SKILL_TARGET - s.points);
              return (
                <li key={s.name} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-5 gap-y-2 text-sm sm:grid-cols-[11rem_minmax(0,1fr)_4.5rem_4rem]">
                  <span className="min-w-0 break-words font-semibold text-primary" title={`${s.demand}% of open ${role} jobs ask for it`}>{s.name}</span>
                  <Progress value={s.points} tone="teal" className="h-2.5 max-sm:order-last max-sm:col-span-3" />
                  <span className="text-right tabular-nums text-muted-foreground">{s.points} / {SKILL_TARGET}</span>
                  <span className={cn("text-right font-medium tabular-nums", gap ? "text-warning" : "text-success")}>Gap: {gap}</span>
                </li>
              );
            })}
          </ul>
        ) : role && <p className="mt-5 text-sm text-muted-foreground">There are no open {role} jobs to compare your skills with right now.</p>}
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          {allSkills.length > keySkills.length && <Link href={all ? "/student/career-health" : "/student/career-health?skills=all"} scroll={false} className={LINK}>{all ? "Show key skills only" : "View complete skill assessment"} <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>}
          {role && <Link href="/student/profile#skills" className={LINK}>Update my skill levels <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>}
        </div>
      </section>

      <section aria-labelledby="plan-title" className={cn(CARD, "mb-10")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="plan-title" className={TITLE}>Your 30-day improvement plan</h2>
            <p className="mt-1 text-sm text-muted-foreground">{done} of {weeks.length} done · Ends {formatDate(day(PLAN_DAYS - 1), "dd MMM yyyy")}</p>
          </div>
          <ActionButton variant="outline" size="sm" action={renewPlanAction} confirm={{ title: "Make a new plan?", description: "It starts today, from your current gaps. The progress marked on this one is cleared.", confirmLabel: "Make a new plan" }}><RefreshCw /> New plan</ActionButton>
        </div>
        <ol className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {weeks.map((w, i) => {
            const now = daysUntil(w.from) <= 0 && daysUntil(w.to) >= 0;
            return (
              <li key={i} aria-current={now ? "step" : undefined} className={cn("flex min-w-0 flex-col rounded-2xl bg-muted p-4", now && "ring-2 ring-brand-teal/60")}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-1.5 font-semibold text-brand-teal">Week {i + 1}{w.status === "DONE" && <Check aria-label="Done" className="h-4 w-4" />}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(w.from, "dd MMM")} – {formatDate(w.to, "dd MMM")}</span>
                </div>
                <h3 className="mt-2 break-words font-semibold text-primary"><Link href={w.href} className="hover:underline">{w.title}</Link></h3>
                <p className="mb-4 mt-1 text-sm text-muted-foreground">{w.note}</p>
                <div className="mt-auto"><PlanStatus week={i} status={w.status} title={w.title} /></div>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
