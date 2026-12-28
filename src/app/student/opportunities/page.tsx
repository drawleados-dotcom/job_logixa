import Link from "next/link";
import { ArrowRight, Briefcase, Layers, Megaphone } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { searchJobs } from "@/lib/services/jobs";
import { listDrivesForStudent } from "@/lib/services/drives";
import { PageHeader, EmptyState } from "@/components/app/page";
import { PageTabs } from "@/components/app/page-tabs";
import { JobTiles } from "../jobs/job-tiles";
import { DriveCard } from "../drives/drive-card";

type Actor = Awaited<ReturnType<typeof requirePortal>>;

const SHOWN = 6;
const PATH = "/student/opportunities";
const TABS = {
  jobs: { label: "Jobs", tab: PATH, all: "/student/jobs", link: "See all jobs" },
  internships: { label: "Internships", tab: `${PATH}?tab=internships`, all: "/student/internships", link: "See all internships" },
  drives: { label: "Campus drives", tab: `${PATH}?tab=drives`, all: "/student/drives", link: "See all campus drives" },
};

async function Jobs({ actor, internships }: { actor: Actor; internships?: boolean }) {
  // Recommended ones first; with none, the open ones.
  const type = internships ? "INTERNSHIP" as const : undefined;
  const options = { withoutInternships: !internships };
  let res = await searchJobs(actor, { type, view: "recommended" }, options);
  if (!res.items.length) res = await searchJobs(actor, { type, view: "all" }, options);
  if (!res.items.length) return <EmptyState icon={internships ? Layers : Briefcase} title={internships ? "No open internships right now" : "No open jobs right now"} description="Check back soon." />;
  return <JobTiles jobs={res.items.slice(0, SHOWN)} bySkills={res.view === "recommended" && !!res.basis.from} studentId={actor.studentId!} />;
}

async function Drives({ actor }: { actor: Actor }) {
  const { student, drives } = await listDrivesForStudent(actor);
  // Drives come latest first; show the nearest one first.
  const open = drives.filter((d) => d.status !== "COMPLETED").reverse().slice(0, SHOWN);
  const verified = student.collegeLinkStatus === "VERIFIED";
  if (!open.length) return <EmptyState icon={Megaphone} title={verified ? "No open drives right now" : "Campus drives need a verified college"} description={verified ? "Drives your college publishes show up here." : "Once your college verifies you, its drives show up here."} />;
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{open.map((d) => <DriveCard key={d.id} drive={d} />)}</div>;
}

/** Everything on offer in one place: a tab each for jobs, internships and campus drives, linking to its full list. */
export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const actor = await requirePortal("STUDENT");
  const { tab } = await searchParams;
  const active = tab === "internships" || tab === "drives" ? tab : "jobs";
  const { label, tab: current, all, link } = TABS[active];
  return (
    <>
      <PageHeader title="Opportunities" compact description="Jobs, internships and campus drives in one place." />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 [&>nav]:mb-0">
        <PageTabs label="Opportunities" tabs={Object.values(TABS).map((t) => ({ href: t.tab, label: t.label }))} current={current} />
        <Link href={all} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline">{link} <ArrowRight className="h-4 w-4" /></Link>
      </div>
      <section aria-label={label}>
        {active === "drives" ? <Drives actor={actor} /> : <Jobs actor={actor} internships={active === "internships"} />}
      </section>
    </>
  );
}
