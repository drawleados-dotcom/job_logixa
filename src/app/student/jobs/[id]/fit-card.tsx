import Link from "next/link";
import { ArrowRight, Banknote, Briefcase, Clock, Code2, Laptop, MapPin, Target, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/misc";
import { matchPoints, skillKey, type JobPreferences, type MatchJob, type MatchPart } from "@/lib/services/job-match";
import { cn, formatMoney, humanize } from "@/lib/utils";
import { MatchRing } from "../job-tiles";

const ICON: Record<string, LucideIcon> = { Role: Target, Skills: Code2, Location: MapPin, "Job type": Clock, "Work mode": Laptop, Salary: Banknote, Experience: Briefcase };
const PREFERENCES = "/student/profile#preferences";

const list = (items: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(items);
const either = (items: string[]) => new Intl.ListFormat("en", { type: "disjunction" }).format(items);

type Gap = { title: string; body: string; chips?: string[]; note?: string; action: string; href: string };

/** Why a criterion costs points, and where in the profile to change it. */
function gapFor(label: string, job: MatchJob & { currency: string }, s: JobPreferences): Gap {
  switch (label) {
    case "Skills": {
      const mine = new Set(s.skills.map(skillKey));
      const missing = [...new Set(job.skills.filter((k) => !mine.has(skillKey(k))))];
      return {
        title: `${missing.length} ${missing.length === 1 ? "skill" : "skills"} missing from your profile`, body: "This job asks for skills that aren't on your profile yet.", chips: missing,
        note: "If you have worked with any of these, add them. Only list what you have really used.", action: "Add skills", href: "/student/profile#skills",
      };
    }
    case "Role":
      return { title: "Not one of your preferred roles", body: `You're looking for ${either(s.preferredRoles)}.`, note: "If you would take this role too, add it to your preferred roles.", action: "Edit preferred roles", href: PREFERENCES };
    case "Location":
      return { title: "Not one of your preferred locations", body: `This job is in ${job.location}. You prefer ${either(s.preferredLocations)}.`, action: "Edit locations", href: PREFERENCES };
    case "Job type":
      return { title: "A different job type", body: `This job is ${humanize(job.employmentType).toLowerCase()}. You prefer ${either(s.preferredJobTypes.map((t) => humanize(t).toLowerCase()))}.`, action: "Edit job types", href: PREFERENCES };
    case "Work mode":
      return { title: "A different work mode", body: `This job is ${humanize(job.workMode).toLowerCase()}. You prefer ${either(s.preferredWorkModes.map((m) => humanize(m).toLowerCase()))}.`, action: "Edit work modes", href: PREFERENCES };
    case "Salary":
      return { title: "Pays less than you expect", body: `This job pays up to ${formatMoney(job.salaryMax ?? job.salaryMin, job.currency)} a year. You expect at least ${formatMoney(s.expectedSalaryMin, job.currency)}.`, action: "Edit expected salary", href: PREFERENCES };
    default: {
      const years = Number(s.totalExperienceYears ?? 0);
      return {
        title: "Years of experience don't match", body: `This job asks for ${job.experienceMin}${job.experienceMax != null ? `–${job.experienceMax}` : "+"} years. Your profile says ${years} ${years === 1 ? "year" : "years"}.`,
        note: "If that is out of date, update it. Only include what actually applies.", action: "Update experience", href: PREFERENCES,
      };
    }
  }
}

const SHELL = "panel bg-gradient-to-br from-brand-teal/[0.14] via-brand-teal/[0.04] to-transparent p-4 sm:p-5";
const INNER = "rounded-2xl bg-card/80 p-5 ring-1 ring-black/[0.04]";

/**
 * How well a job fits the student: the match rate, the points behind it, and what would raise it.
 * `mismatch`: the role or skills rule the job out, so it is a 0% match, as on its tile. There are no points to
 * count then, only what matches and what doesn't.
 */
export function FitCard({ job, student, match, mismatch = false }: { job: MatchJob & { currency: string }; student: JobPreferences; match: { percent: number; parts: MatchPart[] } | null; mismatch?: boolean }) {
  if (!match)
    return (
      <section className={SHELL}>
        <div className={INNER}>
          <h2 className="text-lg font-semibold">How well does this job fit you?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add your skills and the roles, locations and pay you want, and we&apos;ll show your match rate here.</p>
          <Button asChild className="mt-4"><Link href={PREFERENCES}>Set job preferences</Link></Button>
        </div>
      </section>
    );

  const points = matchPoints(match);
  const gaps = points.filter((p) => p.percent < 100).sort((a, b) => b.lost - a.lost);
  const names = (ps: MatchPart[]) => list(ps.map((p) => p.label.toLowerCase()));
  const full = points.filter((p) => p.percent === 100), none = gaps.filter((p) => p.percent === 0), partial = gaps.filter((p) => p.percent > 0);
  // The same rate and words as on the job's tile.
  const percent = mismatch ? 0 : match.percent;
  const fit = percent >= 70 ? "Strong fit" : percent >= 40 ? "Good fit" : "Low fit";
  const summary = none.length ? `No match yet on ${names(none)}.` : partial.length ? `Only a partial match on ${names(partial)}.` : "It matches everything on your profile.";

  return (
    <section className={SHELL}>
      <div className={`${INNER} flex items-center gap-5`}>
        <MatchRing percent={percent} label="Match rate" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">Based on your profile</p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight">{fit}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{summary}</p>
        </div>
      </div>

      {/* As many criteria as the student's preferences give: rows of 3 or 4, whichever leaves no tile alone, each row filled. */}
      <ul className="mt-4 flex flex-wrap gap-3">
        {points.map((p) => {
          const Icon = ICON[p.label] ?? Target;
          return (
            <li key={p.label} className={cn("min-w-[9.5rem] grow rounded-2xl bg-card/80 p-4 ring-1 ring-black/[0.04]", points.length % 4 === 1 || points.length === 6 ? "basis-[30%]" : "basis-[22%]")}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-sm font-medium"><Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground max-sm:hidden" />{p.label}</span>
                <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-muted-foreground"><b className="text-sm font-semibold text-foreground">{mismatch ? `${p.percent}%` : p.earned}</b>{!mismatch && ` / ${p.max}`}</span>
              </div>
              <div aria-hidden="true"><Progress value={p.percent} tone="teal" className="mt-3 h-1.5" /></div>
            </li>
          );
        })}
      </ul>

      {gaps.length > 0 && (
        <div className={`${INNER} mt-4`}>
          <h3 className="font-semibold">{mismatch ? "Why this job isn't a match" : `Close ${gaps.length} ${gaps.length === 1 ? "gap" : "gaps"} to strengthen your ${percent}% match`}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {full.length > 0 && `Full match on ${names(full)}. `}What&apos;s holding this back: {names(gaps)}.
          </p>
          <ul className="mt-4 space-y-3">
            {gaps.map((p) => {
              const g = gapFor(p.label, job, student), Icon = ICON[p.label] ?? Target;
              return (
                <li key={p.label} className="rounded-2xl bg-muted/70 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="flex min-w-0 items-start gap-2 text-sm font-semibold"><Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />{g.title}</h4>
                    {!mismatch && <span className="shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums text-primary">−{p.lost} {p.lost === 1 ? "pt" : "pts"}</span>}
                  </div>
                  <p className="mt-1.5 text-sm text-foreground/80">{g.body}</p>
                  {g.chips && <ul className="mt-3 flex flex-wrap gap-1.5">{g.chips.map((c) => <li key={c} className="rounded-full bg-card px-2.5 py-1 text-xs font-medium shadow-sm">{c}</li>)}</ul>}
                  {g.note && <p className="mt-2.5 text-xs text-muted-foreground">{g.note}</p>}
                  <Link href={g.href} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal hover:underline">{g.action}<ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">Prefer to do it all in one go? <Link href="/student/profile" className="font-semibold text-brand-teal hover:underline">Open your profile</Link>, where every section is.</p>
        </div>
      )}
    </section>
  );
}
