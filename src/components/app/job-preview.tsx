import { MapPin, Briefcase, Clock, Users } from "lucide-react";
import type { Job } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { pay } from "@/components/site/job-card";
import { JobSections } from "./job-sections";
import { formatDate, humanize, initials } from "@/lib/utils";

/** How a posting looks to candidates (company preview and admin review). */
export function JobPreview({ job, orgName }: { job: Job & { questions: { id: string; question: string; required: boolean }[] }; orgName: string }) {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-black/[0.05] bg-card p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-lg font-bold text-primary">{initials(orgName)}</div>
          <div className="min-w-0">
            <h2 className="text-2xl font-bold">{job.title}</h2>
            <p className="text-muted-foreground">{orgName}{job.department && ` · ${job.department}`}</p>
            <div className="mt-3 flex flex-wrap gap-1.5"><Badge variant="secondary">{humanize(job.employmentType)}</Badge><Badge variant="outline">{humanize(job.workMode)}</Badge>{job.experienceMin === 0 && <Badge variant="success">Freshers welcome</Badge>}</div>
          </div>
        </div>
        <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" />{job.location}</div>
          <div className="flex items-center gap-2"><Briefcase className="h-4 w-4 text-muted-foreground" />{pay(job)}</div>
          <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-foreground" />{job.vacancies} opening{job.vacancies > 1 ? "s" : ""} · {job.experienceMin}{job.experienceMax ? `–${job.experienceMax}` : "+"} yrs experience</div>
          <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-muted-foreground" />{job.deadline ? `Apply by ${formatDate(job.deadline)}` : "Open until filled"}</div>
        </div>
      </div>
      <section className="rounded-3xl border border-black/[0.05] bg-card p-6"><h3 className="mb-3 text-lg font-semibold">About the role</h3><p className="whitespace-pre-line text-sm leading-relaxed">{job.description}</p></section>
      {job.responsibilities && <section className="rounded-3xl border border-black/[0.05] bg-card p-6"><h3 className="mb-3 text-lg font-semibold">Responsibilities</h3><p className="whitespace-pre-line text-sm leading-relaxed">{job.responsibilities}</p></section>}
      <JobSections job={job} />
      {job.questions.length > 0 && <section className="rounded-3xl border border-black/[0.05] bg-card p-6"><h3 className="mb-3 text-lg font-semibold">Screening questions</h3><ol className="list-decimal space-y-1 pl-5 text-sm">{job.questions.map((q) => <li key={q.id}>{q.question}{q.required ? " *" : ""}</li>)}</ol></section>}
    </div>
  );
}
