import Link from "next/link";
import { BadgeCheck, Bookmark, CalendarCheck, GraduationCap, MapPin, Search, ShieldAlert, UserPlus } from "lucide-react";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { RECRUITER_ROLES } from "@/lib/permissions";
import { searchTalent, TALENT_PAGE_SIZE } from "@/lib/services/talent";
import { AVAILABILITY_LABEL } from "@/lib/talent-match";
import { skillKey } from "@/lib/services/job-match";
import { assetUrl } from "@/lib/storage";
import { EmptyState, FilterBar, FilterInput, FilterSelect, PageHeader, pageParam, Pagination } from "@/components/app/page";
import { StatTile } from "@/components/app/employer-dashboard";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { SaveCandidate } from "./save-button";
import { listParams, wholeNumber } from "@/lib/list-params";

export const metadata = { title: "Talent Discovery" };

const MAX_SKILLS = 6;

/** Talent Discovery: students open to recruiters (and this company's applicants), the best match first. */
export default async function TalentPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await listParams(searchParams, { saved: ["1"], joined: ["1"], graduationYear: wholeNumber, availability: AVAILABILITY_LABEL });
  const actor = await requirePortal("COMPANY");
  if (!RECRUITER_ROLES.includes(actor.memberRole!)) {
    return <><PageHeader title="Talent Discovery" /><EmptyState icon={ShieldAlert} title="Not available for your role" description="Recruiters, HR managers and company administrators can search for candidates." /></>;
  }
  const r = await searchTalent(actor, { ...sp, page: pageParam(sp.page) });
  const college = sp.collegeId ? await db.organization.findFirst({ where: { id: sp.collegeId, type: "COLLEGE" }, select: { name: true } }) : null;
  const items = await Promise.all(r.items.map(async (c) => ({ ...c, avatar: await assetUrl(c.avatarKey) })));
  const tab = (saved: boolean) => cn("inline-flex h-10 items-center rounded-full px-4 text-sm font-medium", !!sp.saved === saved ? "bg-primary text-primary-foreground" : "border bg-card hover:bg-muted");
  const matchNote = !r.jobs.length ? "Publish a job to see how candidates match it." : `Match compares skills and eligibility with ${r.job ? r.job.title : "the open job each candidate fits best"}.`;
  return (
    <>
      <PageHeader title="Talent Discovery" description={`Students who are open to recruiters, and everyone who applied to you. ${matchNote}`}
        actions={
          <nav aria-label="Candidates" className="flex gap-2">
            <Link href="/company/talent" scroll={false} aria-current={!sp.saved ? "page" : undefined} className={tab(false)}>Discover</Link>
            <Link href="/company/talent?saved=1" scroll={false} aria-current={sp.saved ? "page" : undefined} className={tab(true)}>Saved ({r.savedCount})</Link>
          </nav>
        } />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Saved Candidates" value={r.savedCount} icon={Bookmark} href="/company/talent?saved=1" active={!!sp.saved} />
        <StatTile label="New This Month" value={r.newCount} icon={UserPlus} href="/company/talent?joined=1" active={!!sp.joined} />
        <StatTile label="Available Now" value={r.availableCount} icon={CalendarCheck} href="/company/talent?availability=IMMEDIATE" active={sp.availability === "IMMEDIATE"} />
      </div>
      <FilterBar action="/company/talent">
        {sp.joined && <input type="hidden" name="joined" value="1" />}
        {sp.saved && <input type="hidden" name="saved" value="1" />}
        {college && <input type="hidden" name="collegeId" value={sp.collegeId} />}
        <FilterInput label="Search" name="q" defaultValue={sp.q} placeholder="Name, skill or headline" />
        <FilterSelect label="Match to job" name="jobId" defaultValue={sp.jobId} allLabel="Best open job" className="col-span-2 flex-1" options={r.jobs.map((j) => ({ value: j.id, label: j.title }))} />
        <FilterInput label="Location" name="location" defaultValue={sp.location} placeholder="City or state" />
        <FilterInput label="Verified skill" name="skill" defaultValue={sp.skill} placeholder="e.g. React" />
        <FilterSelect label="Degree" name="degree" defaultValue={sp.degree} options={[...new Set([...r.degrees, ...(sp.degree ? [sp.degree] : [])])].map((d) => ({ value: d, label: d }))} />
        <FilterSelect label="Graduation year" name="graduationYear" defaultValue={sp.graduationYear} options={[...new Set([...r.graduationYears.map(String), ...(sp.graduationYear ? [sp.graduationYear] : [])])].map((y) => ({ value: y, label: y }))} />
        <FilterSelect label="Availability" name="availability" defaultValue={sp.availability} options={Object.entries(AVAILABILITY_LABEL).map(([value, label]) => ({ value, label }))} />
      </FilterBar>
      {college && <p className="mb-4 text-sm text-muted-foreground">Verified students of <b className="text-foreground">{college.name}</b>. <Link href="/company/talent" className="text-primary hover:underline">Show all colleges</Link></p>}
      {r.total === 0 ? (
        <EmptyState icon={Search} title={sp.saved ? "No saved candidates" : "No candidates found"} description={sp.saved ? "Save a candidate from Discover to keep them here." : "Try fewer filters. Only students who are open to recruiters, or applied to you, are listed."} />
      ) : (
        <>
          <h2 className="mb-3 text-base font-semibold">{sp.saved ? "Saved candidates" : sp.joined ? "New this month" : "Recommended candidates"} ({r.total})</h2>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((c) => {
              const verified = new Set(c.verified.map(skillKey));
              const isVerified = (s: string) => verified.has(skillKey(s));
              const skills = [...c.skills].sort((a, b) => Number(isVerified(b)) - Number(isVerified(a)));
              const study = [c.degree, c.graduationYear, c.college].filter(Boolean).join(" · ");
              const where = [c.location, c.availability && AVAILABILITY_LABEL[c.availability] && `Available ${AVAILABILITY_LABEL[c.availability]!.toLowerCase()}`].filter(Boolean).join(" · ");
              return (
                <li key={c.id} className="min-w-0">
                  <Card className="flex h-full flex-col p-5">
                    <div className="flex items-start gap-3">
                      <Avatar name={c.name} src={c.avatar} className="h-11 w-11" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/company/talent/${c.id}`} className="block truncate font-semibold hover:text-primary">{c.name}</Link>
                        {c.headline && <p className="truncate text-xs text-muted-foreground">{c.headline}</p>}
                      </div>
                      {c.match && (
                        <div className="shrink-0 text-right">
                          <div className={cn("text-lg font-semibold leading-none tabular-nums", c.match.percent >= 70 ? "text-success" : c.match.percent >= 50 ? "text-warning" : "text-muted-foreground")}>{c.match.percent}%</div>
                          <div className="mt-1 text-[11px] text-muted-foreground">match</div>
                        </div>
                      )}
                    </div>
                    <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                      {study && <li className="flex items-start gap-1.5"><GraduationCap aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span>{study}</span></li>}
                      {where && <li className="flex items-start gap-1.5"><MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span>{where}</span></li>}
                    </ul>
                    {skills.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {skills.slice(0, MAX_SKILLS).map((s) => (
                          <li key={s} title={isVerified(s) ? "Verified: backed by a resume, project or certificate" : undefined} className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium", isVerified(s) ? "bg-success/[0.12] text-success" : "bg-muted text-muted-foreground")}>
                            {isVerified(s) && <BadgeCheck aria-label="Verified" className="h-3 w-3" />}{s}
                          </li>
                        ))}
                        {skills.length > MAX_SKILLS && <li className="px-1 py-0.5 text-xs text-muted-foreground">+{skills.length - MAX_SKILLS}</li>}
                      </ul>
                    )}
                    {c.match && <p className="mt-3 text-xs text-muted-foreground">{c.match.jobTitle}{c.match.missing.length > 0 && ` · missing ${c.match.missing.slice(0, 3).join(", ")}`}</p>}
                    <div className="mt-auto flex gap-2 pt-4">
                      <Button asChild size="sm"><Link href={`/company/talent/${c.id}`} aria-label={`View ${c.name}'s profile`}>View profile</Link></Button>
                      <SaveCandidate studentId={c.id} saved={c.saved} name={c.name} />
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
          {r.total > TALENT_PAGE_SIZE && <Card className="mt-4"><Pagination page={r.page} pageSize={TALENT_PAGE_SIZE} total={r.total} searchParams={sp} basePath="/company/talent" /></Card>}
        </>
      )}
    </>
  );
}
