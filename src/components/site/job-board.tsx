import Link from "next/link";
import { Briefcase } from "lucide-react";
import { searchPublicJobs, PUBLIC_PAGE_SIZE } from "@/lib/services/public-jobs";
import { getAllSettings } from "@/lib/services/settings";
import { JobCard } from "@/components/site/job-card";
import { Pagination, FilterInput, FilterSelect, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { humanize } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

/** Public job board with the filters from requirement 4 (type, skills, location, eligibility, stipend, salary, deadline). */
export async function JobBoard({ sp, basePath, title, internshipsOnly }: { sp: Record<string, string | undefined>; basePath: string; title: string; internshipsOnly?: boolean }) {
  const query = internshipsOnly ? { ...sp, type: "INTERNSHIP" } : sp;
  const [res, settings] = await Promise.all([searchPublicJobs(query), getAllSettings()]);
  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-muted-foreground">{res.total} open {internshipsOnly ? "internship" : "role"}{res.total === 1 ? "" : "s"}{sp.q && <> matching “{sp.q}”</>}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[270px_1fr]">
        <form action={withBase(basePath)} className="h-fit space-y-3 rounded-xl border bg-card p-4 lg:sticky lg:top-20" aria-label="Filter jobs">
          <FilterInput label="Keyword" name="q" defaultValue={sp.q} placeholder="Title, skill, company" />
          <FilterInput label="Skills" name="skills" defaultValue={sp.skills} placeholder="React, SQL" />
          <FilterInput label="Location" name="location" defaultValue={sp.location} placeholder="City or Remote" />
          <FilterInput label="Company" name="company" defaultValue={sp.company} />
          {!internshipsOnly && <FilterSelect label="Job type" name="type" defaultValue={sp.type} options={["FULL_TIME", "INTERNSHIP", "PART_TIME", "CONTRACT"].map((v) => ({ value: v, label: humanize(v) }))} className="w-full" />}
          <FilterSelect label="Work mode" name="mode" defaultValue={sp.mode} options={["REMOTE", "HYBRID", "ONSITE"].map((v) => ({ value: v, label: humanize(v) }))} className="w-full" />
          <FilterSelect label="Eligible degree" name="degree" defaultValue={sp.degree} allLabel="Any degree" options={settings.masterDegrees.map((d) => ({ value: d, label: d }))} className="w-full" />
          {internshipsOnly
            ? <FilterInput label="Min stipend (₹ / month)" name="stipendMin" type="number" min={0} defaultValue={sp.stipendMin} />
            : <FilterInput label="Min salary (₹)" name="salaryMin" type="number" min={0} defaultValue={sp.salaryMin} />}
          <FilterInput label="Your experience (years)" name="experience" type="number" min={0} defaultValue={sp.experience} />
          <FilterSelect label="Application deadline" name="closingWithin" defaultValue={sp.closingWithin} allLabel="Any" options={[{ value: "3", label: "Closing in 3 days" }, { value: "7", label: "Closing in a week" }, { value: "30", label: "Closing in a month" }]} className="w-full" />
          <FilterSelect label="Sort by" name="sort" defaultValue={sp.sort} options={[{ value: "salary", label: "Highest salary" }, { value: "deadline", label: "Closing soon" }]} allLabel="Most recent" className="w-full" />
          <div className="flex gap-2"><Button type="submit" className="flex-1">Apply filters</Button><Button asChild variant="outline"><Link href={basePath}>Reset</Link></Button></div>
        </form>
        <div>
          {res.items.length === 0 ? <EmptyState icon={Briefcase} title="Nothing matches your search" description="Try a different keyword or clear the filters." action={<Link href={basePath} className="text-sm font-medium text-primary">Clear filters</Link>} /> : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{res.items.map((j) => <JobCard key={j.id} job={j} />)}</div>
              <div className="mt-6 rounded-xl border bg-card"><Pagination page={res.page} pageSize={PUBLIC_PAGE_SIZE} total={res.total} searchParams={sp} basePath={basePath} /></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
