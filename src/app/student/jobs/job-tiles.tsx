import Link from "next/link";
import { ArrowUpRight, CircleAlert, Clock, MapPin, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { assetUrl } from "@/lib/storage";
import type { searchJobs } from "@/lib/services/jobs";
import { Avatar } from "@/components/ui/misc";
import { pay } from "@/components/site/job-card";
import { STUDENT_STAGE_LABEL, toStudentStage } from "@/lib/constants";
import { cn, formatDate, humanize, timeAgo } from "@/lib/utils";
import { SaveJobButton } from "./save-button";
import { ApplyDialog } from "./[id]/apply-dialog";

/**
 * Search results as tiles (Find Jobs, and Find internships). An eligible job shows its match rate and
 * an Apply button; one the student can't apply to says why instead. `mine`: the student's own
 * applications, which show where they stand. `bySkills`: Recommended for You, which shows the skills match
 * it is ranked by, in place of the match with the job preferences.
 */
export async function JobTiles({ jobs, mine = false, bySkills = false, studentId }: { jobs: Awaited<ReturnType<typeof searchJobs>>["items"]; mine?: boolean; bySkills?: boolean; studentId: string }) {
  const canApply = !mine && jobs.some((j) => j.eligibility.eligible);
  const [logos, resumes, documents] = await Promise.all([
    Promise.all(jobs.map((j) => assetUrl(j.org.logoKey))),
    canApply ? db.resume.findMany({ where: { studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, isDefault: true } }) : [],
    canApply ? db.studentDocument.findMany({ where: { studentId }, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, name: true } }) : [],
  ]);
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
      {jobs.map((j, i) => {
        const stage = j.application ? toStudentStage(j.application.stage, false) : null;
        // Applied and withdrawn jobs show where the application stands instead.
        const notEligible = !mine && !j.eligibility.eligible;
        const score = bySkills && j.skillsMatch ? { percent: j.skillsMatch.percent, label: "Skills match" } : j.match && { percent: j.match.percent, label: "Match rate" };
        return (
          <li key={j.id} className="panel group relative flex animate-rise flex-col overflow-hidden transition-shadow hover:shadow-xl" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            {/* A navy header band with a light brand gradient (navy → blue → a touch of teal): logo, title and company, and the save button. */}
            <div className="flex items-start gap-3 bg-gradient-to-r from-primary from-45% via-brand-blue via-80% to-brand-teal px-5 py-4 text-primary-foreground">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-sm font-bold text-primary">
                {logos[i] ? <Avatar name={j.org.name} src={logos[i]} className="h-12 w-12 rounded-2xl" /> : j.org.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                {/* The title link covers the whole card; the save and apply buttons sit above it. */}
                <Link href={mine && j.application ? `/student/applications/${j.application.id}` : `/student/jobs/${j.id}`} className="line-clamp-2 font-display text-lg font-semibold leading-snug decoration-white/50 underline-offset-4 after:absolute after:inset-0 after:rounded-3xl group-hover:underline">{j.title}</Link>
                <div className="mt-0.5 truncate text-sm text-primary-foreground/70">{j.org.name} · Posted {timeAgo(j.publishedAt ?? j.createdAt)}</div>
              </div>
              <SaveJobButton jobId={j.id} saved={j.saved} iconOnly onDark className="relative z-10 rounded-xl" />
            </div>
            <div className="flex flex-1 flex-col px-5 pb-5 pt-4">
              <div className="flex items-start gap-4">
                <div className="flex min-w-0 flex-1 flex-wrap gap-1.5 text-xs">
                  {!mine && <span className={cn("rounded-full px-2.5 py-1 font-medium", notEligible ? "bg-destructive/10 text-destructive" : "bg-success/[0.12] text-success")}>{notEligible ? "Not eligible" : "Eligible"}</span>}
                  <span className="rounded-full bg-brand-teal/10 px-2.5 py-1 font-medium text-brand-teal">{humanize(j.employmentType)}</span>
                  <span className="rounded-full bg-muted px-2.5 py-1">{humanize(j.workMode)}</span>
                  {!(j.workMode === "REMOTE" && /^remote$/i.test(j.location)) && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><MapPin className="h-3 w-3" />{j.location}</span>}
                  <span className="rounded-full bg-muted px-2.5 py-1">{j.experienceMin === 0 ? "Freshers welcome" : `${j.experienceMin}+ yrs`}</span>
                  {stage && <span className={cn("rounded-full px-2.5 py-1 font-medium", stage === "WITHDRAWN" || stage === "REJECTED" ? "bg-destructive/10 text-destructive" : "bg-success/[0.12] text-success")}>{STUDENT_STAGE_LABEL[stage]}</span>}
                </div>
                {/* A job the student can't apply to says why below, in place of how well it matches. */}
                {!notEligible && score && <MatchRing percent={score.percent} label={score.label} />}
              </div>
              {notEligible && (
                <div className="mt-4 flex items-start gap-1.5 text-xs text-destructive" title={j.eligibility.reasons.join("; ")}>
                  <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" /><span className="line-clamp-2">{j.eligibility.brief.join(" · ")}</span>
                </div>
              )}
              {bySkills && !!j.skillsMatch?.matched.length && <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">You have {j.skillsMatch.matched.join(", ")}</p>}
              <div className="mt-auto pt-5">
                <div className="flex items-center justify-between gap-3 border-t pt-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 font-display text-base font-semibold"><Wallet className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{pay(j)}</span></div>
                    {j.deadline && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Clock className="h-4 w-4 shrink-0" />Apply by {formatDate(j.deadline)}</div>}
                  </div>
                  {mine || notEligible
                    ? <span aria-hidden="true" className="icon-btn transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"><ArrowUpRight /></span>
                    // Above the title link that covers the card, so it opens the application form right here.
                    : <div className="relative z-10 shrink-0"><ApplyDialog job={{ id: j.id, title: j.title, questions: j.questions.map((q) => ({ id: q.id, question: q.question, required: q.required })), requiredDocuments: j.requiredDocuments }} resumes={resumes} documents={documents} triggerLabel="Apply" triggerClassName="px-6" /></div>}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A percentage as a ring, with its label below. By default it reads as a match: teal for a good one, navy
 * for a fair one, red for a poor one; `tone` picks the colour instead (an internship's progress).
 */
export function MatchRing({ percent, label, tone: fixed }: { percent: number; label: string; tone?: "teal" | "navy" }) {
  const p = Math.max(0, Math.min(100, percent));
  const tone = fixed ? (fixed === "teal" ? "stroke-brand-teal" : "stroke-primary") : p >= 70 ? "stroke-brand-teal" : p >= 40 ? "stroke-primary" : "stroke-destructive";
  return (
    <div className="flex shrink-0 flex-col items-center gap-1" role="img" aria-label={`${label} ${percent}%`}>
      <div className="relative h-16 w-16">
        <svg viewBox="0 0 64 64" aria-hidden="true" className="h-full w-full -rotate-90">
          <circle cx="32" cy="32" r="28" fill="none" strokeWidth="5" className="stroke-muted" />
          {p > 0 && <circle cx="32" cy="32" r="28" fill="none" strokeWidth="5" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" style={{ strokeDashoffset: 100 - p }} className={cn("animate-ring", tone)} />}
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-display text-base font-semibold tabular-nums">{percent}%</span>
      </div>
      <span className="whitespace-nowrap text-[11px] text-muted-foreground">{label}</span>
    </div>
  );
}
