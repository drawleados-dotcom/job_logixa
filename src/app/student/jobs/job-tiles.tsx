import Link from "next/link";
import { ArrowUpRight, CircleAlert, Clock, MapPin } from "lucide-react";
import { db } from "@/lib/db";
import { assetUrl } from "@/lib/storage";
import type { searchJobs } from "@/lib/services/jobs";
import { Avatar, HatchBar } from "@/components/ui/misc";
import { companyTile, pay } from "@/components/site/job-card";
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
          <li key={j.id} className="panel group relative flex animate-rise flex-col p-5 transition-shadow hover:shadow-xl" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <div className="flex items-start gap-3">
              {logos[i] ? <Avatar name={j.org.name} src={logos[i]} className="h-12 w-12 rounded-2xl" /> : <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold", companyTile(j.org.name))}>{j.org.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>}
              <div className="min-w-0 flex-1">
                {/* The title link covers the whole card; the save button sits above it. */}
                <Link href={mine && j.application ? `/student/applications/${j.application.id}` : `/student/jobs/${j.id}`} className="font-display text-lg font-semibold leading-snug after:absolute after:inset-0 after:rounded-3xl group-hover:text-primary">{j.title}</Link>
                <div className="mt-0.5 text-sm text-muted-foreground">{j.org.name} · Posted {timeAgo(j.publishedAt ?? j.createdAt)}</div>
              </div>
              <SaveJobButton jobId={j.id} saved={j.saved} iconOnly className="relative z-10" />
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
              {!mine && <span className={cn("rounded-full px-2.5 py-1 font-medium", notEligible ? "bg-destructive/10 text-destructive" : "bg-success/[0.12] text-success")}>{notEligible ? "Not eligible" : "Eligible"}</span>}
              <span className="rounded-full bg-brand-teal/10 px-2.5 py-1 font-medium text-brand-teal">{humanize(j.employmentType)}</span>
              <span className="rounded-full bg-muted px-2.5 py-1">{humanize(j.workMode)}</span>
              {!(j.workMode === "REMOTE" && /^remote$/i.test(j.location)) && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><MapPin className="h-3 w-3" />{j.location}</span>}
              <span className="rounded-full bg-muted px-2.5 py-1">{j.experienceMin === 0 ? "Freshers welcome" : `${j.experienceMin}+ yrs`}</span>
              {stage && <span className={cn("rounded-full px-2.5 py-1 font-medium", stage === "WITHDRAWN" || stage === "REJECTED" ? "bg-destructive/10 text-destructive" : "bg-success/[0.12] text-success")}>{STUDENT_STAGE_LABEL[stage]}</span>}
            </div>
            {/* A job the student can't apply to says why, in place of how well it matches. */}
            {notEligible && (
              <div className="mt-4 flex items-start gap-1.5 text-xs text-destructive" title={j.eligibility.reasons.join("; ")}>
                <CircleAlert className="mt-px h-3.5 w-3.5 shrink-0" /><span className="line-clamp-2">{j.eligibility.brief.join(" · ")}</span>
              </div>
            )}
            {!notEligible && score && (
              <div className="mt-4 flex items-center gap-3">
                <HatchBar value={score.percent} tone={score.percent >= 70 ? "teal" : score.percent >= 40 ? "navy" : "rose"} className="flex-1" label={`${score.label} ${score.percent}%`} />
                <div className="w-20 text-right leading-tight"><div className="font-display text-xl font-semibold tabular-nums">{score.percent}%</div><div className="text-[11px] text-muted-foreground">{score.label}</div></div>
              </div>
            )}
            {bySkills && !!j.skillsMatch?.matched.length && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">You have {j.skillsMatch.matched.join(", ")}</p>}
            <div className="mt-auto pt-5">
              <div className="flex items-end justify-between gap-3 border-t pt-4">
                <div className="min-w-0">
                  <div className="font-display text-base font-semibold">{pay(j)}</div>
                  {j.deadline && <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />Apply by {formatDate(j.deadline)}</div>}
                </div>
                {mine || notEligible
                  ? <span aria-hidden="true" className="icon-btn transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"><ArrowUpRight /></span>
                  // Above the title link that covers the card, so it opens the application form right here.
                  : <div className="relative z-10 shrink-0"><ApplyDialog job={{ id: j.id, title: j.title, questions: j.questions.map((q) => ({ id: q.id, question: q.question, required: q.required })), requiredDocuments: j.requiredDocuments }} resumes={resumes} documents={documents} triggerLabel="Apply" /></div>}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
