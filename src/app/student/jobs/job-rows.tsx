import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { searchJobs } from "@/lib/services/jobs";
import { Button } from "@/components/ui/button";
import { pay } from "@/components/site/job-card";
import { StudentStageBadge } from "@/components/app/page";
import { toStudentStage } from "@/lib/constants";
import { cn, humanize, timeAgo } from "@/lib/utils";
import { WORK_MODE, closesIn, list, matchRate } from "./job-text";

type JobItem = Awaited<ReturnType<typeof searchJobs>>["items"][number];

/** Why a job is a match, in a sentence: the skills the student has for it, or else the preferences it meets. */
function whyMatched(j: JobItem) {
  const skills = j.skillsMatch?.matched ?? [];
  if (skills.length) return `Your ${list(skills.slice(0, 3))} skill${skills.length === 1 ? " aligns" : "s align"} with this role.`;
  // Experience is not a preference, so it isn't a reason on its own.
  const met = (j.match?.parts ?? []).filter((p) => p.percent === 100 && !["Experience", "Skills"].includes(p.label)).map((p) => p.label.toLowerCase());
  return met.length ? `It fits your preferred ${list(met)}.` : null;
}

/**
 * The Jobs page's list: a card per job, one below the other, with its match rate, when it closes and why it matches.
 * A job the student can't apply to says why instead. `mine`: their own applications, with where each one stands.
 */
export function JobRows({ jobs, mine = false }: { jobs: JobItem[]; mine?: boolean }) {
  return (
    <ul className="space-y-4">
      {jobs.map((j) => {
        const application = mine ? j.application : null;
        const notEligible = !mine && !j.eligibility.eligible;
        const rate = matchRate(j);
        const why = mine || notEligible ? null : whyMatched(j);
        const internship = j.employmentType === "INTERNSHIP";
        const undisclosed = internship ? !j.stipend : !j.salaryMin && !j.salaryMax;
        const mode = WORK_MODE[j.workMode] ?? humanize(j.workMode);
        return (
          <li key={j.id} className="panel grid gap-x-8 gap-y-4 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0">
              <h3 className="break-words text-xl font-semibold leading-snug text-primary">{j.title}</h3>
              <p className="mt-1 text-muted-foreground">{j.org.name}</p>
              <p className="mt-3 text-[15px]">{/^remote$/i.test(j.location) && j.workMode === "REMOTE" ? "Remote" : `${j.location} | ${mode}`}</p>
              <p className="mt-1.5 text-[15px]">{humanize(j.employmentType)} | {undisclosed ? (internship ? "Stipend not shared" : "Salary not shared") : pay(j)}</p>
              {why && <p className="mt-4 max-w-xl rounded-xl bg-brand-teal/10 px-4 py-2.5 text-sm text-brand-teal">Why matched: {why}</p>}
              {notEligible && <p className="mt-4 max-w-xl rounded-xl bg-destructive/[0.06] px-4 py-2.5 text-sm text-destructive">Not eligible: {j.eligibility.reasons.join("; ")}.</p>}
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
                {application ? <StudentStageBadge stage={toStudentStage(application.stage, false)} />
                  : rate != null && <span className={cn("rounded-full px-4 py-1.5", notEligible ? "bg-muted text-muted-foreground" : "bg-brand-teal/[0.12] text-brand-teal")}>{rate}% match</span>}
                {!mine && (closesIn(j.deadline) ? <span className="text-warning">{closesIn(j.deadline)}</span> : <span className="font-normal text-muted-foreground">Posted {timeAgo(j.publishedAt ?? j.createdAt)}</span>)}
              </div>
              {j.skills.length > 0 && <p className="line-clamp-2 text-sm text-muted-foreground" title={j.skills.join(", ")}>Skills: {j.skills.join(", ")}</p>}
              <Button asChild className="mt-auto w-fit rounded-xl lg:self-end">
                {application
                  ? <Link href={`/student/applications/${application.id}`} aria-label={`View application: ${j.title}`}>View Application <ChevronRight /></Link>
                  : <Link href={`/student/${internship && !j.driveId ? "internships" : "jobs"}/${j.id}`} aria-label={`View role: ${j.title}`}>View Role <ChevronRight /></Link>}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
