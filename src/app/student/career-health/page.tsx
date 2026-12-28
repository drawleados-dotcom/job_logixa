import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { SKILL_TARGET } from "@/lib/services/career";
import { careerHealthPage } from "@/lib/services/career-health";
import { PageHeader } from "@/components/app/page";
import { Progress } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { TargetRole } from "../target-role";

const TITLE = "text-xl font-semibold text-primary";
const CARD = "panel min-w-0 p-5 sm:p-6";
const LINK = "inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal hover:underline";
const points = (n: number) => `${n > 0 ? "+" : ""}${n} point${Math.abs(n) === 1 ? "" : "s"}`;
const status = (score: number) => (score >= 80 ? "Career ready" : score >= 40 ? "Progressing toward career readiness" : "Just getting started");

/** A student's readiness and skill gaps. The score is the one on the dashboard. */
export default async function CareerHealthPage({ searchParams }: { searchParams: Promise<{ skills?: string }> }) {
  const all = (await searchParams).skills === "all";
  const { career: { health, role, roles, keySkills, allSkills } } = await careerHealthPage(await requirePortal("STUDENT"));
  const skills = all ? allSkills : keySkills;

  return (
    <>
      <PageHeader title="Career Health" compact description="Understand your readiness and skill gaps." />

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

      <section id="skills" aria-labelledby="skills-title" className={cn(CARD, "mb-10 scroll-mt-24")}>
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
    </>
  );
}
