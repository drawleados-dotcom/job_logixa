import Link from "next/link";
import { Briefcase, X } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { searchPublicJobs, PUBLIC_PAGE_SIZE } from "@/lib/services/public-jobs";
import { getAllSettings } from "@/lib/services/settings";
import { FilterPanel } from "@/components/site/filter-panel";
import { JobRow } from "@/components/site/job-card";
import { JobSearchFields, QuickFilters, jobListHref } from "@/components/site/job-search";
import { WRAP } from "@/components/site/marketing";
import { Pagination, FilterInput, FilterSelect, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { cn, humanize } from "@/lib/utils";

/** Signed-out visitors see this many listings, then a prompt to sign up or log in. */
const GUEST_PREVIEW = 5;

const CLOSING: Record<string, string> = { "3": "Closing in 3 days", "7": "Closing in a week", "30": "Closing in a month" };

/** The sidebar filters, and how an active one reads above the list. */
const FILTERS: Record<string, (v: string) => string> = {
  skills: (v) => v, company: (v) => v, degree: (v) => v, type: humanize, mode: humanize,
  salaryMin: (v) => `Min salary ₹${v}`, stipendMin: (v) => `Min stipend ₹${v}`,
  experience: (v) => (v === "0" ? "Freshers welcome" : `Your experience: ${v}`), closingWithin: (v) => CLOSING[v] ?? v,
};

/** Public job board with the filters from requirement 4 (type, skills, location, eligibility, stipend, salary, deadline). */
export async function JobBoard({ sp: raw, basePath, title, internshipsOnly }: { sp: Record<string, string | undefined>; basePath: string; title: string; internshipsOnly?: boolean }) {
  // A field left empty is no filter (an empty "experience" would otherwise be read as 0 years).
  const sp: Record<string, string | undefined> = Object.fromEntries(Object.entries(raw).filter(([, v]) => v));
  const actor = await getActor();
  const guest = !actor;
  // Guests always get the first page only: no paging past the preview.
  const query = { ...sp, ...(internshipsOnly ? { type: "INTERNSHIP" } : {}), ...(guest ? { page: undefined } : {}) };
  const [res, settings] = await Promise.all([searchPublicJobs(query), getAllSettings()]);
  const items = guest ? res.items.slice(0, GUEST_PREVIEW) : res.items;
  const hidden = res.total - items.length;
  const portalPath = internshipsOnly ? "/student/internships" : "/student/jobs";
  const active = Object.entries(sp).filter((e): e is [string, string] => !!e[1] && e[0] in FILTERS && !(internshipsOnly && e[0] === "type"));
  return (
    // The search bar and the sidebar are one form, so either button applies everything. The key refills the fields when a link changes the filters.
    <form key={JSON.stringify(sp)} action={basePath} aria-label="Filter jobs" className="pb-20">
      <div className="-mt-[4.75rem] bg-tint pt-[7.25rem] md:pt-[8.25rem]">
        <div className={WRAP}>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
          <div className="mt-6"><JobSearchFields q={sp.q} location={sp.location} /></div>
          <QuickFilters basePath={basePath} sp={sp} className="mt-4" />
          <nav aria-label="Jobs or internships" className="mt-8 flex gap-8">
            {([["/jobs", "Jobs"], ["/internships", "Internships"]] as const).map(([href, label]) => (
              <Link key={href} href={jobListHref(href, { q: sp.q, location: sp.location })} aria-current={href === basePath ? "page" : undefined}
                className={cn("border-b-[3px] px-1 pb-3 pt-1 font-semibold transition-colors", href === basePath ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>{label}</Link>
            ))}
          </nav>
        </div>
      </div>
      <div className={cn(WRAP, "grid gap-6 pt-8 lg:grid-cols-[270px_1fr] lg:gap-12")}>
        <FilterPanel count={active.length}>
          <FilterInput label="Skills" name="skills" defaultValue={sp.skills} placeholder="React, SQL" />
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
          <div className="flex gap-2 pt-1"><Button type="submit" className="flex-1">Apply filters</Button><Button asChild variant="outline"><Link href={basePath}>Clear filters</Link></Button></div>
        </FilterPanel>
        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p role="status" className="mr-2 font-semibold">{res.total} open {internshipsOnly ? "internship" : "role"}{res.total === 1 ? "" : "s"}{sp.q && <> matching “{sp.q}”</>}</p>
            {active.map(([k, v]) => {
              const label = FILTERS[k]!(v);
              return <Link key={k} href={jobListHref(basePath, sp, { [k]: undefined })} aria-label={`Remove filter: ${label}`} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-tint px-3 text-sm font-medium text-primary hover:bg-secondary">{label}<X aria-hidden="true" className="h-3.5 w-3.5" /></Link>;
            })}
          </div>
          {items.length === 0 ? <EmptyState icon={Briefcase} title="Nothing matches your search" description="Try a different keyword or clear the filters." action={<Button asChild variant="outline"><Link href={basePath}>Clear filters</Link></Button>} /> : (
            <>
              <div className="grid gap-4">{items.map((j) => <JobRow key={j.id} job={j} />)}</div>
              {guest && (
                <div className="mt-6 flex flex-col gap-6 rounded-2xl bg-tint p-6 md:flex-row md:items-center md:justify-between md:p-8">
                  <div>
                    <h2 className="text-xl font-semibold md:text-2xl">
                      {hidden > 0 ? <>{hidden} more {internshipsOnly ? "internship" : "role"}{hidden === 1 ? "" : "s"} waiting for you</> : <>Want to explore more?</>}
                    </h2>
                    <p className="mt-2 max-w-lg text-muted-foreground">Sign up or log in to Grad2Prof to see every {internshipsOnly ? "internship" : "job"}, filter by what matters to you and apply in one click.</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button asChild size="lg"><Link href="/register?type=STUDENT">Sign up free</Link></Button>
                    <Button asChild size="lg" variant="outline"><Link href={`/login?as=student&next=${encodeURIComponent(portalPath)}`}>Log in</Link></Button>
                  </div>
                </div>
              )}
              {!guest && res.total > PUBLIC_PAGE_SIZE && <div className="mt-4"><Pagination page={res.page} pageSize={PUBLIC_PAGE_SIZE} total={res.total} searchParams={sp} basePath={basePath} /></div>}
            </>
          )}
        </div>
      </div>
    </form>
  );
}
