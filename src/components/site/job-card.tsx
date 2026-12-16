import type * as React from "react";
import Link from "next/link";
import { Briefcase, Clock, IndianRupee, MapPin } from "lucide-react";
import { JobSections } from "@/components/app/job-sections";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatDate, formatSalaryRange, humanize, timeAgo, initials } from "@/lib/utils";

type J = { id: string; title: string; location: string; workMode: string; employmentType: string; salaryMin: number | null; salaryMax: number | null; stipend: number | null; currency: string; experienceMin: number; deadline: Date | null; publishedAt: Date | null; createdAt: Date; skills: string[]; org: { name: string } };

const PERIOD: Record<string, string> = { YEAR: " / year", MONTH: " / month", HOUR: " / hour" };
export function pay(j: Pick<J, "employmentType" | "stipend" | "salaryMin" | "salaryMax" | "currency"> & { salaryPeriod?: string | null }) {
  if (j.employmentType === "INTERNSHIP") return j.stipend ? `${formatSalaryRange(j.stipend, null, j.currency)} / month` : "Stipend is not disclosed";
  const range = formatSalaryRange(j.salaryMin, j.salaryMax, j.currency);
  return !j.salaryMin && !j.salaryMax ? range : `${range}${PERIOD[j.salaryPeriod ?? "YEAR"] ?? ""}`;
}

/** Soft colour per company, so the initials tiles of different employers tell apart at a glance. */
const TILE = ["bg-primary/[0.08] text-primary", "bg-brand-teal/10 text-brand-teal", "bg-warning/10 text-warning", "bg-brand-blue/10 text-brand-blue"];
export function companyTile(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TILE[h % TILE.length]!;
}

function Tile({ name }: { name: string }) {
  return <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${companyTile(name)}`}>{initials(name)}</span>;
}

function Facts({ job: j }: { job: J }) {
  const icon = "h-4 w-4 shrink-0 text-muted-foreground";
  const mode = humanize(j.workMode);
  return (
    <>
      <span className="flex items-center gap-2"><MapPin aria-hidden="true" className={icon} />{j.location === mode ? mode : `${j.location} · ${mode}`}</span>
      <span className="flex items-center gap-2"><IndianRupee aria-hidden="true" className={icon} />{pay(j)}</span>
    </>
  );
}

type PublicJob = J & React.ComponentProps<typeof JobSections>["job"] & { description: string; responsibilities: string | null; vacancies: number };

/** Public job card: opens the full job in a popup. Applying continues in the student portal, which asks for sign-in first. */
export function JobCard({ job: j }: { job: PublicJob }) {
  const dates = j.deadline ? `Apply by ${formatDate(j.deadline, "dd MMM")}` : `Posted ${timeAgo(j.publishedAt ?? j.createdAt)}`;
  return (
    <Dialog>
      <DialogTrigger className="group flex min-w-0 flex-col rounded-2xl border bg-card p-5 text-left transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-lg">
        <span className="flex w-full items-start gap-3">
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-display text-lg font-semibold leading-snug group-hover:text-primary">{j.title}</span>
            <span className="mt-0.5 block truncate text-sm text-muted-foreground">{j.org.name}</span>
          </span>
          <Tile name={j.org.name} />
        </span>
        <span className="mb-5 mt-4 grid gap-2 text-sm"><Facts job={j} /></span>
        <span className="mt-auto flex w-full items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
          <span className="font-semibold text-brand-teal">{humanize(j.employmentType)}</span>
          <span>{dates}</span>
        </span>
      </DialogTrigger>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle className="text-2xl">{j.title}</DialogTitle>
          <DialogDescription className="text-base">{j.org.name}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <Facts job={j} />
          <span className="flex items-center gap-2"><Briefcase aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />{humanize(j.employmentType)} · {j.experienceMin === 0 ? "Freshers welcome" : `${j.experienceMin}+ yrs experience`}</span>
          <span className="flex items-center gap-2"><Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />{dates} · {j.vacancies} opening{j.vacancies === 1 ? "" : "s"}</span>
        </div>
        {/* The shared detail sections come as cards; here they are plain blocks separated by lines. */}
        <div className="[&>section]:rounded-none [&>section]:border-0 [&>section]:border-t [&>section]:px-0 [&>section]:py-5">
          <section><h3 className="mb-2 font-semibold">About the role</h3><p className="whitespace-pre-line leading-relaxed">{j.description}</p></section>
          {j.responsibilities && <section><h3 className="mb-2 font-semibold">Responsibilities</h3><p className="whitespace-pre-line leading-relaxed">{j.responsibilities}</p></section>}
          <JobSections job={j} />
        </div>
        <div className="sticky -bottom-5 -mx-5 -mb-5 flex flex-wrap items-center justify-between gap-3 border-t bg-card px-5 py-4 sm:-bottom-7 sm:-mx-7 sm:-mb-7 sm:px-7">
          <p className="text-sm text-muted-foreground">You&apos;ll sign in as a student first</p>
          <Button asChild size="lg" className="w-full sm:w-auto"><Link href={`/student/jobs/${j.id}?apply=1`}>Apply now</Link></Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
