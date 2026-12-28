import Link from "next/link";
import type { Job } from "@prisma/client";
import { ArrowRight } from "lucide-react";
import { Progress } from "@/components/ui/misc";
import type { SkillScore } from "@/lib/services/career";
import { cn } from "@/lib/utils";
import { MatchRing } from "../job-tiles";

const STATUS = { strong: { label: "Strong match", tone: "text-success" }, improve: { label: "Improvement needed", tone: "text-warning" }, missing: { label: "Not on your profile", tone: "text-destructive" } };

/** Who can apply, in one line. */
function rules(job: Pick<Job, "eligibleDegrees" | "eligibleDepartments" | "graduationYears" | "minCgpa" | "maxBacklogs" | "experienceMin" | "experienceMax">) {
  const all = [
    job.eligibleDegrees.join(" / "),
    job.eligibleDepartments.join(", "),
    job.graduationYears.length ? `${job.graduationYears.join(" / ")} batch` : "",
    job.minCgpa != null ? `CGPA ${job.minCgpa} or above` : "",
    job.maxBacklogs === 0 ? "no active backlogs" : job.maxBacklogs != null ? `at most ${job.maxBacklogs} active backlog${job.maxBacklogs === 1 ? "" : "s"}` : "",
    job.experienceMin > 0 ? `${job.experienceMin}${job.experienceMax ? `–${job.experienceMax}` : "+"} years of experience` : "",
  ].filter(Boolean);
  return all.length ? all.join("; ") : "Open to all degrees and batches";
}

/** The job's skills against the student's profile: the same percentage as on the job's tile, the skills behind it, and who can apply. `score`: null when the job lists no skills. */
export function SkillsCard({ job, score }: { job: Parameters<typeof rules>[0]; score: SkillScore | null }) {
  return (
    <section className="panel p-5 sm:p-7">
      <div className="flex items-center gap-5">
        {score && <MatchRing percent={score.percent} label="Skills match" />}
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-primary">Skills and eligibility</h2>
          <p className="mt-1 text-sm text-muted-foreground">{score ? "Based on skills in your profile" : "This job lists no skills to compare with your profile."}</p>
        </div>
      </div>
      {score && (
        <ul className="mt-5 divide-y border-t">
          {score.skills.map((s) => (
            <li key={s.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_10rem_minmax(0,1fr)_4.25rem]">
              <span className="min-w-0 break-words font-medium">{s.name}</span>
              <span className={cn("font-medium max-sm:text-right", STATUS[s.status].tone)}>{STATUS[s.status].label}</span>
              <Progress value={s.points} tone="teal" aria-hidden="true" />
              <span className="text-right tabular-nums"><span className="sr-only">Your level: </span>{s.points} / {s.target}</span>
            </li>
          ))}
        </ul>
      )}
      <p className={cn("text-sm text-muted-foreground", score ? "border-t pt-4" : "mt-4")}>Eligibility: {rules(job)}.</p>
      {score?.skills.some((s) => s.status !== "strong") && <Link href="/student/profile#skills" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal hover:underline">Update my skills <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>}
    </section>
  );
}
