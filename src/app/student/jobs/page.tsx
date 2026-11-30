import Link from "next/link";
import { Briefcase, MapPin, Clock, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getActor } from "@/lib/auth/current";
import { searchJobs, JOB_PAGE_SIZE } from "@/lib/services/jobs";
import { PageHeader, FilterBar, FilterInput, FilterSelect, Pagination, EmptyState } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, humanize, timeAgo } from "@/lib/utils";
import { SaveJobButton } from "./save-button";
import { SavedSearches } from "./saved-searches";
import { listSavedSearches } from "@/lib/services/saved-searches";
import { getAllSettings } from "@/lib/services/settings";
import { pay } from "@/components/site/job-card";

export default async function JobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const actor = await getActor();
  const [res, saved, settings] = await Promise.all([searchJobs(actor, sp), listSavedSearches(actor), getAllSettings()]);
  const current = Object.fromEntries(Object.entries(sp).filter(([k, v]) => k !== "page" && typeof v === "string" && v)) as Record<string, string>;
  return (
    <>
      <PageHeader title="Find Jobs" description={`${res.total} open role${res.total === 1 ? "" : "s"} matching your filters`} />
      {/* Find Jobs is where the student portal opens, so the reminder lives here. */}
      {!actor!.phoneVerified && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <span className="flex items-center gap-2"><Smartphone className="h-4 w-4" /> Verify your mobile number so employers and your college can reach you.</span>
          <Button asChild size="sm" variant="outline"><Link href="/student/settings#mobile">Verify now</Link></Button>
        </div>
      )}
      <SavedSearches saved={saved.map((s) => ({ id: s.id, name: s.name, query: s.query as Record<string, string> }))} current={current} />
      <FilterBar action="/student/jobs">
        <FilterInput label="Keyword" name="q" defaultValue={sp.q} placeholder="Title, skill or company" className="min-w-[200px]" />
        <FilterInput label="Company" name="company" defaultValue={sp.company} />
        <FilterInput label="Location" name="location" defaultValue={sp.location} />
        <FilterInput label="Department" name="department" defaultValue={sp.department} />
        <FilterInput label="Skills" name="skills" defaultValue={sp.skills} placeholder="React, SQL" />
        <FilterInput label="Your experience (yrs)" name="experience" type="number" min={0} defaultValue={sp.experience} className="max-w-[150px]" />
        <FilterInput label="Min salary (₹/yr)" name="salaryMin" type="number" min={0} defaultValue={sp.salaryMin} className="max-w-[150px]" />
        <FilterInput label="Min stipend (₹/mo)" name="stipendMin" type="number" min={0} defaultValue={sp.stipendMin} className="max-w-[150px]" />
        <FilterSelect label="Deadline" name="closingWithin" defaultValue={sp.closingWithin} allLabel="Any" options={[{ value: "3", label: "Closing in 3 days" }, { value: "7", label: "Closing in a week" }, { value: "30", label: "Closing in a month" }]} />
        <FilterSelect label="Degree" name="degree" defaultValue={sp.degree} allLabel="Any degree" options={settings.masterDegrees.map((d) => ({ value: d, label: d }))} />
        <FilterSelect label="Type" name="type" defaultValue={sp.type} options={["FULL_TIME", "INTERNSHIP", "PART_TIME", "CONTRACT"].map((v) => ({ value: v, label: humanize(v) }))} />
        <FilterSelect label="Work mode" name="mode" defaultValue={sp.mode} options={["REMOTE", "HYBRID", "ONSITE"].map((v) => ({ value: v, label: humanize(v) }))} />
        <FilterSelect label="Sort" name="sort" defaultValue={sp.sort} options={[{ value: "recent", label: "Most recent" }, { value: "salary", label: "Highest salary" }, { value: "deadline", label: "Closing soon" }]} />
        <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="saved" value="1" defaultChecked={!!sp.saved} /> Saved only</label>
        <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="eligibleOnly" value="1" defaultChecked={!!sp.eligibleOnly} /> Eligible only</label>
      </FilterBar>
      {res.items.length === 0 ? <EmptyState icon={Briefcase} title="No jobs match your filters" description="Try removing some filters or broadening your search." /> : (
        <Card>
          <ul className="divide-y">
            {res.items.map((j) => (
              <li key={j.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <Link href={`/student/jobs/${j.id}`} className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold hover:text-primary">{j.title}</span>
                    <Badge variant="secondary">{humanize(j.employmentType)}</Badge>
                    <Badge variant="outline">{humanize(j.workMode)}</Badge>
                    {j.applied && <Badge variant="success">Applied</Badge>}
                    {!j.eligibility.eligible && <Badge variant="destructive" title={j.eligibility.reasons.join("; ")}>Not eligible</Badge>}
                  </div>
                  <div className="mt-1 text-sm text-muted-foreground">{j.org.name}</div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{j.location}</span>
                    <span>{pay(j)}</span>
                    <span>{j.experienceMin}+ yrs</span>
                    {j.deadline && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />Apply by {formatDate(j.deadline)}</span>}
                    <span>Posted {timeAgo(j.publishedAt ?? j.createdAt)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">{j.skills.slice(0, 6).map((s) => <Badge key={s} variant="outline" className="font-normal">{s}</Badge>)}</div>
                </Link>
                <SaveJobButton jobId={j.id} saved={j.saved} />
              </li>
            ))}
          </ul>
          <Pagination page={res.page} pageSize={JOB_PAGE_SIZE} total={res.total} searchParams={sp} basePath="/student/jobs" />
        </Card>
      )}
    </>
  );
}
