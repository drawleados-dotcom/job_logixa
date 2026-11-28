import type { Metadata } from "next";
import { searchPublicJobs, PUBLIC_PAGE_SIZE } from "@/lib/services/public-jobs";
import { JobCard } from "@/components/site/job-card";
import { Pagination, FilterInput, FilterSelect, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { humanize } from "@/lib/utils";
import { Briefcase } from "lucide-react";
import Link from "next/link";

export const metadata: Metadata = { title: "Find jobs" };

export default async function PublicJobs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const res = await searchPublicJobs(sp);
  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold">Find jobs</h1>
      <p className="mt-1 text-muted-foreground">{res.total} open role{res.total === 1 ? "" : "s"}{sp.q && <> matching “{sp.q}”</>}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
        <form action="/jobs" className="h-fit space-y-3 rounded-xl border bg-card p-4 lg:sticky lg:top-20">
          <FilterInput label="Keyword" name="q" defaultValue={sp.q} placeholder="Title, skill, company" />
          <FilterInput label="Location" name="location" defaultValue={sp.location} />
          <FilterInput label="Company" name="company" defaultValue={sp.company} />
          <FilterSelect label="Job type" name="type" defaultValue={sp.type} options={["FULL_TIME", "INTERNSHIP", "PART_TIME", "CONTRACT"].map((v) => ({ value: v, label: humanize(v) }))} className="w-full" />
          <FilterSelect label="Work mode" name="mode" defaultValue={sp.mode} options={["REMOTE", "HYBRID", "ONSITE"].map((v) => ({ value: v, label: humanize(v) }))} className="w-full" />
          <FilterInput label="Your experience (years)" name="experience" type="number" min={0} defaultValue={sp.experience} />
          <FilterSelect label="Sort by" name="sort" defaultValue={sp.sort} options={[{ value: "salary", label: "Highest salary" }, { value: "deadline", label: "Closing soon" }]} allLabel="Most recent" className="w-full" />
          <div className="flex gap-2"><Button type="submit" className="flex-1">Apply filters</Button><Button asChild variant="outline"><Link href="/jobs">Reset</Link></Button></div>
        </form>
        <div>
          {res.items.length === 0 ? <EmptyState icon={Briefcase} title="No jobs match your search" description="Try a different keyword or clear the filters." action={<Link href="/jobs" className="text-sm font-medium text-primary">Clear filters</Link>} /> : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{res.items.map((j) => <JobCard key={j.id} job={j} />)}</div>
              <div className="mt-6 rounded-xl border bg-card"><Pagination page={res.page} pageSize={PUBLIC_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/jobs" /></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
