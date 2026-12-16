import Link from "next/link";
import { Briefcase, Lock, RotateCcw, SlidersHorizontal } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { searchPublicJobs, PUBLIC_PAGE_SIZE } from "@/lib/services/public-jobs";
import { getAllSettings } from "@/lib/services/settings";
import { JobCard } from "@/components/site/job-card";
import { Eyebrow } from "@/components/site/marketing";
import { Pagination, FilterInput, FilterSelect, EmptyState } from "@/components/app/page";
import { LocationFilter } from "@/components/app/place-field";
import { Button } from "@/components/ui/button";
import { humanize } from "@/lib/utils";

/** Signed-out visitors see this many listings, then a prompt to sign up or log in. */
const GUEST_PREVIEW = 5;

/** Public job board with the filters from requirement 4 (type, skills, location, eligibility, stipend, salary, deadline). */
export async function JobBoard({ sp, basePath, title, internshipsOnly }: { sp: Record<string, string | undefined>; basePath: string; title: string; internshipsOnly?: boolean }) {
  const actor = await getActor();
  const guest = !actor;
  // Guests always get the first page only: no paging past the preview.
  const query = { ...sp, ...(internshipsOnly ? { type: "INTERNSHIP" } : {}), ...(guest ? { page: undefined } : {}) };
  const [res, settings] = await Promise.all([searchPublicJobs(query), getAllSettings()]);
  const items = guest ? res.items.slice(0, GUEST_PREVIEW) : res.items;
  const hidden = res.total - items.length;
  const portalPath = internshipsOnly ? "/student/internships" : "/student/jobs";
  return (
    <div className="mx-auto max-w-[1320px] px-3 pt-6 sm:px-4">
      <div className="dot-grid flex flex-wrap items-end justify-between gap-4 rounded-[2.5rem] bg-card px-7 py-10 shadow-sm ring-1 ring-black/[0.04] md:px-12">
        <div>
          <Eyebrow>{internshipsOnly ? "Internships" : "Jobs"}</Eyebrow>
          <h1 className="mt-4 font-display text-4xl font-medium tracking-tight md:text-6xl">{title}</h1>
          <p className="mt-2 text-muted-foreground">{res.total} open {internshipsOnly ? "internship" : "role"}{res.total === 1 ? "" : "s"}{sp.q && <> matching “{sp.q}”</>}</p>
        </div>
        <Link href={internshipsOnly ? "/jobs" : "/internships"} className="inline-flex h-11 items-center rounded-full bg-muted px-5 text-sm font-medium hover:bg-secondary">{internshipsOnly ? "See all jobs" : "Internships only"}</Link>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-[290px_1fr]">
        <form action={basePath} className="panel h-fit space-y-3.5 p-5 lg:sticky lg:top-24" aria-label="Filter jobs">
          <div className="flex items-center gap-2 pb-1 font-semibold"><SlidersHorizontal className="h-4 w-4 text-brand-teal" /> Filters</div>
          <FilterInput label="Keyword" name="q" defaultValue={sp.q} placeholder="Title, skill, company" />
          <FilterInput label="Skills" name="skills" defaultValue={sp.skills} placeholder="React, SQL" />
          <LocationFilter defaultValue={sp.location} />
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
          <div className="flex gap-2 pt-1"><Button type="submit" className="flex-1">Apply filters</Button><Button asChild variant="outline" size="icon" aria-label="Reset filters"><Link href={basePath}><RotateCcw /></Link></Button></div>
        </form>
        <div>
          {items.length === 0 ? <EmptyState icon={Briefcase} title="Nothing matches your search" description="Try a different keyword or clear the filters." action={<Button asChild variant="outline"><Link href={basePath}>Clear filters</Link></Button>} /> : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{items.map((j) => <JobCard key={j.id} job={j} />)}</div>
              {guest && (
                <div className="dot-grid mt-3 flex flex-col items-center gap-4 rounded-[2rem] bg-card px-6 py-10 text-center shadow-sm ring-1 ring-black/[0.04]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal"><Lock className="h-5 w-5" /></span>
                  <div>
                    <h2 className="font-display text-2xl font-medium tracking-tight md:text-3xl">
                      {hidden > 0 ? <>{hidden} more {internshipsOnly ? "internship" : "role"}{hidden === 1 ? "" : "s"} waiting for you</> : <>Want to explore more?</>}
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-muted-foreground">Sign up or log in to Grad2Prof to see every {internshipsOnly ? "internship" : "job"}, filter by what matters to you and apply in one click.</p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button asChild size="lg"><Link href="/register?type=STUDENT">Sign up free</Link></Button>
                    <Button asChild size="lg" variant="outline"><Link href={`/login?as=student&next=${encodeURIComponent(portalPath)}`}>Log in</Link></Button>
                  </div>
                </div>
              )}
              {!guest && res.total > PUBLIC_PAGE_SIZE && <div className="panel mt-3 overflow-hidden"><Pagination page={res.page} pageSize={PUBLIC_PAGE_SIZE} total={res.total} searchParams={sp} basePath={basePath} /></div>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
