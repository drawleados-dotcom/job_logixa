import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { searchJobs } from "@/lib/services/jobs";
import { Button } from "@/components/ui/button";
import { StudentStageBadge } from "@/components/app/page";
import { pay } from "@/components/site/job-card";
import { toStudentStage } from "@/lib/constants";
import { SaveJobButton } from "../jobs/save-button";
import { WORK_MODE, closesIn, duration, names } from "./format";

type Internship = Awaited<ReturnType<typeof searchJobs>>["items"][number];

/** What the match rate comes from, in a sentence. */
function whyMatched(j: Internship) {
  const skills = j.skillsMatch?.matched ?? [];
  if (skills.length) return `Your ${names(skills.slice(0, 3))} ${skills.length === 1 ? "skill aligns" : "skills align"} with this role.`;
  const fits = j.match?.parts.filter((p) => p.percent === 100).map((p) => p.label.toLowerCase()) ?? [];
  return fits.length ? `It fits your ${names(fits)}.` : null;
}

/** Internships as full-width rows: what it is on the left, how it fits and View role on the right. `mine`: the student's applications. */
export function InternshipRows({ jobs, mine = false }: { jobs: Internship[]; mine?: boolean }) {
  return (
    <ul className="space-y-4">
      {jobs.map((j) => {
        const notEligible = !mine && !j.eligibility.eligible;
        const percent = j.skillsMatch?.percent ?? j.match?.percent;
        const why = whyMatched(j);
        const closes = closesIn(j.deadline);
        return (
          <li key={j.id} className="panel grid gap-x-6 gap-y-4 p-5 transition-shadow hover:shadow-lg sm:p-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0">
              <h3 className="break-words text-xl font-semibold leading-snug text-primary"><Link href={mine && j.application ? `/student/applications/${j.application.id}` : `/student/internships/${j.id}`} className="hover:underline">{j.title}</Link></h3>
              <p className="mt-0.5 text-muted-foreground">{j.org.name}</p>
              <p className="mt-3 text-sm">{[...new Set([j.location, WORK_MODE[j.workMode]])].join(" | ")}</p>
              <p className="mt-1.5 text-sm">{[duration(j.durationMonths), j.stipend ? pay(j) : "Stipend not shared"].filter(Boolean).join(" | ")}</p>
              {notEligible
                ? <p className="mt-4 max-w-xl rounded-xl bg-destructive/[0.07] px-4 py-2.5 text-sm text-destructive">Why not: {j.eligibility.brief.join(" · ")}</p>
                : !mine && why && <p className="mt-4 max-w-xl rounded-xl bg-brand-teal/10 px-4 py-2.5 text-sm text-brand-teal">Why matched: {why}</p>}
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
                {mine && j.application ? <StudentStageBadge stage={toStudentStage(j.application.stage, false)} />
                  : notEligible ? <span className="rounded-full bg-destructive/10 px-3.5 py-1.5 text-destructive">Not eligible</span>
                  : percent != null && <span className="rounded-full bg-brand-teal/[0.14] px-3.5 py-1.5 text-brand-teal">{percent}% match</span>}
                {!mine && closes && <span className="text-warning">{closes}</span>}
              </div>
              {j.skills.length > 0 && <p className="line-clamp-2 text-sm text-muted-foreground" title={j.skills.join(", ")}>Skills: {j.skills.join(", ")}</p>}
              <div className="mt-auto flex items-center gap-2 lg:justify-end">
                {!mine && <SaveJobButton jobId={j.id} saved={j.saved} iconOnly className="h-10 w-10 rounded-xl" />}
                <Button asChild className="rounded-xl max-lg:flex-1"><Link href={mine && j.application ? `/student/applications/${j.application.id}` : `/student/internships/${j.id}`}>{mine ? "View application" : "View role"} <ChevronRight /></Link></Button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
