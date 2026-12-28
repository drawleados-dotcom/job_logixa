import Link from "next/link";
import { ArrowUpRight, Briefcase, CircleAlert, MapPin, Timer } from "lucide-react";
import { differenceInCalendarDays } from "date-fns";
import { db } from "@/lib/db";
import { assetUrl } from "@/lib/storage";
import type { searchJobs } from "@/lib/services/jobs";
import { Avatar } from "@/components/ui/misc";
import { pay } from "@/components/site/job-card";
import { STUDENT_STAGE_LABEL, toStudentStage } from "@/lib/constants";
import { cn, formatDate, humanize, timeAgo } from "@/lib/utils";
import { SaveJobButton } from "./save-button";
import { ApplyDialog } from "./[id]/apply-dialog";
import { getSetting } from "@/lib/services/settings";

/**
 * The folder in light tints of the brand colours: pale navy to pale blue to pale teal. The tab, over the left
 * 40%, is the pale navy the gradient holds until 45%, so the two join without a seam. The colours are solid
 * (not see-through), as the tab and the sleeve overlap. Your internships uses it for its cards' header band.
 */
export const SLEEVE = "bg-gradient-to-r from-[hsl(223_70%_93%)] from-45% via-[hsl(220_85%_90%)] via-80% to-[hsl(173_50%_86%)]";
const TAB = "bg-[hsl(223_70%_93%)]";
const WORK_MODE: Record<string, string> = { ONSITE: "In office", REMOTE: "Remote", HYBRID: "Hybrid" };

/** The folder tab's label: a campus drive's job, or an open job or internship. */
function folderLabel(j: { driveId: string | null; employmentType: string }) {
  return j.driveId ? "Campus drive" : j.employmentType === "INTERNSHIP" ? "Open internship" : "Open job";
}

/** "Closes tomorrow · 18 Dec 2026" when applications close within 2 days, otherwise null. Deadlines are dates, so no time is shown. */
function closingSoon(deadline: Date | null) {
  if (!deadline) return null;
  const left = deadline.getTime() - Date.now();
  if (left < 0 || left > 2 * 86400_000) return null;
  const days = differenceInCalendarDays(deadline, new Date());
  return `Closes ${days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`} · ${formatDate(deadline)}`;
}

/**
 * Search results as tiles (Find Jobs, and Find internships), each in a light folder. An eligible job shows its match rate and
 * an Apply button; one the student can't apply to says why, and shows 0% when its role or skills don't
 * match (its own rate when only an employer's rule, like the CGPA, is in the way). `mine`: the student's own
 * applications, which show where they stand. `bySkills`: Recommended for You, which shows the skills match
 * rate it is ranked by, in place of the match with the job preferences (the skills themselves are on the
 * job's page). A job closing within 2 days says so.
 */
export async function JobTiles({ jobs, mine = false, bySkills = false, studentId }: { jobs: Awaited<ReturnType<typeof searchJobs>>["items"]; mine?: boolean; bySkills?: boolean; studentId: string }) {
  const canApply = !mine && jobs.some((j) => j.eligibility.eligible);
  const [logos, resumes, documents, readiness] = await Promise.all([
    Promise.all(jobs.map((j) => assetUrl(j.org.logoKey))),
    canApply ? db.resume.findMany({ where: { studentId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, name: true, isDefault: true } }) : [],
    canApply ? db.studentDocument.findMany({ where: { studentId }, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, name: true } }) : [],
    getSetting("aiReadiness"),
  ]);
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
      {jobs.map((j, i) => {
        const stage = j.application ? toStudentStage(j.application.stage, false) : null;
        // Applied and withdrawn jobs show where the application stands instead.
        const notEligible = !mine && !j.eligibility.eligible;
        const score = bySkills && j.skillsMatch ? { percent: j.skillsMatch.percent, label: "skills match" } : j.match && { percent: notEligible && j.mismatch ? 0 : j.match.percent, label: "match" };
        const closing = !mine && !notEligible ? closingSoon(j.deadline) : null;
        const undisclosed = j.employmentType === "INTERNSHIP" ? !j.stipend : !j.salaryMin && !j.salaryMax;
        return (
          <li key={j.id} className="group relative flex animate-rise flex-col pt-2.5" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            {/* A folder: a plain pale navy tab above a pale navy-to-teal sleeve, the job on a white card in it. (A teal top
                border on the tab was drawn as a tapering arc round its rounded corners, so the tab has none.) */}
            <div aria-hidden="true" className={cn("absolute left-0 top-0 h-9 w-2/5 rounded-t-2xl", TAB)} />
            <div className={cn("relative flex flex-1 flex-col rounded-3xl rounded-tl-none shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-18px_rgba(15,23,42,0.18)] transition-shadow group-hover:shadow-xl", SLEEVE)}>
              <div className="flex items-center justify-between gap-2 py-1.5 pl-4 pr-2">
                <span className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-primary"><Briefcase aria-hidden="true" className="h-4 w-4 shrink-0" /><span className="truncate">{folderLabel(j)}</span></span>
                <SaveJobButton jobId={j.id} saved={j.saved} iconOnly className="relative z-10 h-8 w-8 rounded-lg border-white bg-white hover:bg-white/80" />
              </div>
              <div className="flex flex-1 flex-col rounded-3xl bg-card p-5">
                <div className="flex items-start gap-3.5">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary/10 bg-tint text-base font-bold text-primary">
                    {logos[i] ? <Avatar name={j.org.name} src={logos[i]} className="h-14 w-14 rounded-2xl" /> : j.org.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    {/* The title link covers the whole card; the save and apply buttons sit above it. */}
                    <Link href={mine && j.application ? `/student/applications/${j.application.id}` : `/student/jobs/${j.id}`} className="line-clamp-2 font-display text-lg font-semibold leading-snug underline-offset-4 after:absolute after:inset-0 after:rounded-3xl group-hover:text-primary">{j.title}</Link>
                    <div className="mt-0.5 truncate text-sm text-muted-foreground">{j.org.name}</div>
                  </div>
                </div>
                {/* Where the student stands: their application, why they can't apply, or how soon it closes. */}
                <div className="mt-4 space-y-1.5">
                  {stage ? <span className={cn("inline-flex rounded-full px-3 py-1 text-xs font-medium", stage === "WITHDRAWN" || stage === "REJECTED" ? "bg-destructive/10 text-destructive" : "bg-success/[0.12] text-success")}>{STUDENT_STAGE_LABEL[stage]}</span>
                    : notEligible ? <>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1 text-xs font-medium text-destructive"><CircleAlert aria-hidden="true" className="h-3.5 w-3.5" />Not eligible</span>
                        <p className="line-clamp-2 text-xs text-muted-foreground" title={j.eligibility.reasons.join("; ")}>{j.eligibility.brief.join(" · ")}</p>
                      </>
                    : closing ? <>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/[0.14] px-3 py-1 text-xs font-semibold text-warning"><Timer aria-hidden="true" className="h-3.5 w-3.5" />Closing soon</span>
                        <p className="text-xs text-muted-foreground">{closing}</p>
                      </>
                    : j.deadline ? <p className="text-xs text-muted-foreground">Apply by {formatDate(j.deadline)}</p>
                    : <p className="text-xs text-muted-foreground">Posted {timeAgo(j.publishedAt ?? j.createdAt)}</p>}
                </div>
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                  {undisclosed ? <span className="text-muted-foreground">{j.employmentType === "INTERNSHIP" ? "Stipend not shared" : "CTC not shared"}</span> : <span className="font-medium">{pay(j)}</span>}
                  <span className="inline-flex items-center gap-1.5"><Briefcase aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />{humanize(j.employmentType)} · {WORK_MODE[j.workMode] ?? humanize(j.workMode)}</span>
                  {!(j.workMode === "REMOTE" && /^remote$/i.test(j.location)) && <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{j.location}</span></span>}
                </p>
                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between gap-3 border-t pt-4">
                    {score ? <FitRing percent={score.percent} label={score.label} /> : <span />}
                    {mine || notEligible
                      ? <span aria-hidden="true" className="icon-btn transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"><ArrowUpRight /></span>
                      // Above the title link that covers the card, so it opens the application form right here.
                      : <div className="relative z-10 shrink-0"><ApplyDialog job={{ id: j.id, title: j.title, questions: j.questions.map((q) => ({ id: q.id, question: q.question, required: q.required })), requiredDocuments: j.requiredDocuments }} resumes={resumes} documents={documents} atsCheck={readiness} triggerLabel="Apply now" triggerClassName="rounded-xl bg-primary/[0.08] px-5 text-primary shadow-none hover:bg-primary/[0.14]" /></div>}
                  </div>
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

/** How well a job fits, on a tile: a small ring and the rate beside it, with a word for it. */
function FitRing({ percent, label }: { percent: number; label: string }) {
  const p = Math.max(0, Math.min(100, percent));
  const fit = p >= 70 ? "Strong fit" : p >= 40 ? "Good fit" : "Low fit";
  const tone = p >= 70 ? "stroke-brand-teal" : p >= 40 ? "stroke-primary" : "stroke-warning";
  return (
    <div className="flex min-w-0 items-center gap-3" role="img" aria-label={`${p}% ${label}, ${fit.toLowerCase()}`}>
      <svg viewBox="0 0 44 44" aria-hidden="true" className="h-11 w-11 shrink-0 -rotate-90">
        <circle cx="22" cy="22" r="18.5" fill="none" strokeWidth="4" className="stroke-primary/10" />
        {p > 0 && <circle cx="22" cy="22" r="18.5" fill="none" strokeWidth="4" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" style={{ strokeDashoffset: 100 - p }} className={cn("animate-ring", tone)} />}
      </svg>
      <div className="min-w-0 leading-tight">
        <div className="font-semibold tabular-nums">{p}% {label}</div>
        <div className="text-xs text-muted-foreground">{fit}</div>
      </div>
    </div>
  );
}
