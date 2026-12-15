import Link from "next/link";
import { ArrowUpRight, MapPin, Clock } from "lucide-react";
import { formatDate, formatSalaryRange, humanize, timeAgo, initials } from "@/lib/utils";

type J = { id: string; title: string; location: string; workMode: string; employmentType: string; salaryMin: number | null; salaryMax: number | null; stipend: number | null; currency: string; experienceMin: number; deadline: Date | null; publishedAt: Date | null; createdAt: Date; skills: string[]; org: { name: string } };

const PERIOD: Record<string, string> = { YEAR: " / year", MONTH: " / month", HOUR: " / hour" };
export function pay(j: Pick<J, "employmentType" | "stipend" | "salaryMin" | "salaryMax" | "currency"> & { salaryPeriod?: string | null }) {
  if (j.employmentType === "INTERNSHIP") return j.stipend ? `${formatSalaryRange(j.stipend, null, j.currency)} / month` : "Stipend is not disclosed";
  const range = formatSalaryRange(j.salaryMin, j.salaryMax, j.currency);
  return j.salaryMin == null && j.salaryMax == null ? "Salary is not disclosed" : `${range}${PERIOD[j.salaryPeriod ?? "YEAR"] ?? ""}`;
}

/** Soft colour per company, so the initials tiles of different employers tell apart at a glance. */
const TILE = ["bg-primary/[0.08] text-primary", "bg-brand-teal/10 text-brand-teal", "bg-warning/10 text-warning", "bg-brand-blue/10 text-brand-blue"];
export function companyTile(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TILE[h % TILE.length]!;
}

/** Public job card (website). */
export function JobCard({ job: j }: { job: J }) {
  return (
    <Link href={`/jobs/${j.id}`} className="panel group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-xl">
      <div className="flex items-start gap-3">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${companyTile(j.org.name)}`}>{initials(j.org.name)}</div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-base font-semibold group-hover:text-primary">{j.title}</h3>
          <p className="truncate text-sm text-muted-foreground">{j.org.name}</p>
        </div>
        <span className="icon-btn h-9 w-9 transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"><ArrowUpRight /></span>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-full bg-brand-teal/10 px-2.5 py-1 font-medium text-brand-teal">{humanize(j.employmentType)}</span>
        <span className="rounded-full bg-muted px-2.5 py-1">{humanize(j.workMode)}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><MapPin className="h-3 w-3" />{j.location}</span>
        {j.experienceMin === 0 && <span className="rounded-full bg-primary/[0.07] px-2.5 py-1 font-medium text-primary">Freshers welcome</span>}
      </div>
      <div className="mb-5 mt-3 flex flex-wrap gap-1">{j.skills.slice(0, 4).map((s) => <span key={s} className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">{s}</span>)}</div>
      <div className="mt-auto flex items-end justify-between gap-3 border-t pt-4">
        <div>
          <div className="font-display text-sm font-semibold">{pay(j)}</div>
          <div className="text-xs text-muted-foreground">Posted {timeAgo(j.publishedAt ?? j.createdAt)}</div>
        </div>
        {j.deadline && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />Apply by {formatDate(j.deadline, "dd MMM")}</span>}
      </div>
    </Link>
  );
}
