import { CalendarCheck, FileCheck2, ListOrdered } from "lucide-react";
import type { Job } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { formatDate, humanize } from "@/lib/utils";

type J = Pick<Job, "minCgpa" | "graduationYears" | "eligibleDepartments" | "eligibleDegrees" | "maxBacklogs" | "eligibility" | "skills" | "preferredSkills" | "hiringStages" | "requiredDocuments" | "expectedJoiningDate" | "requisitionId">;

const card = "rounded-3xl border border-black/[0.05] bg-card p-6";

/**
 * Candidate-facing job details shared by the public page, student view, company preview and admin review.
 * Each section is a card of its own; `sectionClassName` styles them otherwise (the student view, inside one panel).
 */
export function JobSections({ job, sectionClassName = card }: { job: J; sectionClassName?: string }) {
  const hasEligibility = job.minCgpa != null || job.graduationYears.length > 0 || job.eligibleDepartments.length > 0 || job.eligibleDegrees.length > 0 || job.maxBacklogs != null || !!job.eligibility;
  return (
    <>
      {job.hiringStages.length > 0 && (
        <section className={sectionClassName}>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><ListOrdered className="h-5 w-5 text-primary" /> Hiring process</h2>
          <ol className="flex flex-wrap items-center gap-2 text-sm">
            {job.hiringStages.map((s, i) => <li key={s + i} className="flex items-center gap-2"><span className="rounded-full bg-primary/10 px-3 py-1 font-medium text-primary">{i + 1}. {s}</span>{i < job.hiringStages.length - 1 && <span aria-hidden className="text-muted-foreground">→</span>}</li>)}
          </ol>
          {job.expectedJoiningDate && <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><CalendarCheck className="h-4 w-4" /> Expected joining: {formatDate(job.expectedJoiningDate)}</p>}
        </section>
      )}
      {hasEligibility && (
        <section className={sectionClassName}><h2 className="mb-3 text-lg font-semibold">Eligibility</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {job.eligibleDegrees.length > 0 && <li>Degree: {job.eligibleDegrees.join(", ")}</li>}
            {job.eligibleDepartments.length > 0 && <li>Branches / departments: {job.eligibleDepartments.join(", ")}</li>}
            {job.graduationYears.length > 0 && <li>Graduation year: {job.graduationYears.join(", ")}</li>}
            {job.minCgpa != null && <li>Minimum CGPA {job.minCgpa}</li>}
            {job.maxBacklogs != null && <li>Max {job.maxBacklogs} active backlogs</li>}
            {job.eligibility && <li>{job.eligibility}</li>}
          </ul>
        </section>
      )}
      {(job.skills.length > 0 || job.preferredSkills.length > 0) && (
        <section className={sectionClassName}><h2 className="mb-3 text-lg font-semibold">Skills</h2>
          {job.skills.length > 0 && <div className="mb-2"><div className="mb-1 text-xs font-medium uppercase text-muted-foreground">Must have</div><div className="flex flex-wrap gap-1.5">{job.skills.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div></div>}
          {job.preferredSkills.length > 0 && <div><div className="mb-1 text-xs font-medium uppercase text-muted-foreground">Nice to have</div><div className="flex flex-wrap gap-1.5">{job.preferredSkills.map((s) => <Badge key={s} variant="outline">{s}</Badge>)}</div></div>}
        </section>
      )}
      {job.requiredDocuments.length > 0 && (
        <section className={sectionClassName}>
          <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold"><FileCheck2 className="h-5 w-5 text-primary" /> Documents to attach</h2>
          <p className="text-sm">Resume, plus: {job.requiredDocuments.map((d) => humanize(d).toLowerCase()).join(", ")}.</p>
        </section>
      )}
    </>
  );
}
