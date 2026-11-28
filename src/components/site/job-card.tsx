import Link from "next/link";
import { MapPin, Clock, Briefcase } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatSalaryRange, humanize, timeAgo, initials } from "@/lib/utils";

type J = { id: string; title: string; location: string; workMode: string; employmentType: string; salaryMin: number | null; salaryMax: number | null; stipend: number | null; currency: string; experienceMin: number; deadline: Date | null; publishedAt: Date | null; createdAt: Date; skills: string[]; org: { name: string } };

const PERIOD: Record<string, string> = { YEAR: " / year", MONTH: " / month", HOUR: " / hour" };
export function pay(j: Pick<J, "employmentType" | "stipend" | "salaryMin" | "salaryMax" | "currency"> & { salaryPeriod?: string | null }) {
  if (j.employmentType === "INTERNSHIP") return j.stipend ? `${formatSalaryRange(j.stipend, null, j.currency)} / month` : "Stipend not disclosed";
  const range = formatSalaryRange(j.salaryMin, j.salaryMax, j.currency);
  return j.salaryMin == null && j.salaryMax == null ? range : `${range}${PERIOD[j.salaryPeriod ?? "YEAR"] ?? ""}`;
}

export function JobCard({ job: j }: { job: J }) {
  return (
    <Link href={`/jobs/${j.id}`} className="group flex flex-col rounded-xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">{initials(j.org.name)}</div>
        <div className="min-w-0">
          <h3 className="truncate font-semibold group-hover:text-primary">{j.title}</h3>
          <p className="truncate text-sm text-muted-foreground">{j.org.name}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        <Badge variant="secondary">{humanize(j.employmentType)}</Badge>
        <Badge variant="outline">{humanize(j.workMode)}</Badge>
        {j.experienceMin === 0 && <Badge variant="success">Freshers welcome</Badge>}
      </div>
      <div className="mt-3 space-y-1 text-sm text-muted-foreground">
        <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{j.location}</div>
        <div className="flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5" />{pay(j)}</div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1">{j.skills.slice(0, 4).map((s) => <span key={s} className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{s}</span>)}</div>
      <div className="mt-auto flex items-center justify-between pt-4 text-xs text-muted-foreground">
        <span>Posted {timeAgo(j.publishedAt ?? j.createdAt)}</span>
        {j.deadline && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />Apply by {formatDate(j.deadline, "dd MMM")}</span>}
      </div>
    </Link>
  );
}
