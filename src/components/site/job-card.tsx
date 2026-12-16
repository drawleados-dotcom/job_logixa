import Link from "next/link";
import { Briefcase, Clock, IndianRupee, MapPin } from "lucide-react";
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
  return <div aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${companyTile(name)}`}>{initials(name)}</div>;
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

/** Public job card (home page grid). */
export function JobCard({ job: j }: { job: J }) {
  return (
    <Link href={`/jobs/${j.id}`} className="group flex min-w-0 flex-col rounded-2xl border bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-lg">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-lg font-semibold leading-snug group-hover:text-primary">{j.title}</h3>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">{j.org.name}</p>
        </div>
        <Tile name={j.org.name} />
      </div>
      <div className="mb-5 mt-4 grid gap-2 text-sm"><Facts job={j} /></div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
        <span className="font-semibold text-brand-teal">{humanize(j.employmentType)}</span>
        <span>{j.deadline ? `Apply by ${formatDate(j.deadline, "dd MMM")}` : `Posted ${timeAgo(j.publishedAt ?? j.createdAt)}`}</span>
      </div>
    </Link>
  );
}

/** One job per line, for the job lists: easy to compare down the page. */
export function JobRow({ job: j }: { job: J }) {
  return (
    <Link href={`/jobs/${j.id}`} className="group flex gap-5 rounded-2xl border bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-lg sm:p-6">
      <div className="hidden sm:block"><Tile name={j.org.name} /></div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-snug group-hover:text-primary">{j.title}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{j.org.name}</p>
          </div>
          <span className="shrink-0 rounded-md bg-brand-teal/10 px-2.5 py-1 text-xs font-semibold text-brand-teal">{humanize(j.employmentType)}</span>
        </div>
        <div className="mt-4 flex flex-col gap-x-6 gap-y-2 text-sm sm:flex-row sm:flex-wrap">
          <Facts job={j} />
          {j.experienceMin === 0 && <span className="flex items-center gap-2"><Briefcase aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />Freshers welcome</span>}
        </div>
        {j.skills.length > 0 && <p className="mt-3 text-sm text-muted-foreground">{j.skills.slice(0, 4).join(" · ")}</p>}
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <span>Posted {timeAgo(j.publishedAt ?? j.createdAt)}</span>
          {j.deadline && <span className="flex items-center gap-1"><Clock aria-hidden="true" className="h-3.5 w-3.5" />Apply by {formatDate(j.deadline, "dd MMM")}</span>}
        </div>
      </div>
    </Link>
  );
}
