import Link from "next/link";
import { ArrowRight, Briefcase, Layers, Megaphone, type LucideIcon } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { searchJobs } from "@/lib/services/jobs";
import { listDrivesForStudent } from "@/lib/services/drives";
import { PageHeader, EmptyState } from "@/components/app/page";
import { JobTiles } from "../jobs/job-tiles";
import { DriveCard } from "../drives/drive-card";

const SHOWN = 3;

function Section({ title, href, link, children }: { title: string; href: string; link: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="mb-10">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-medium tracking-tight">{title}</h2>
        <Link href={href} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline">{link} <ArrowRight className="h-4 w-4" /></Link>
      </div>
      {children}
    </section>
  );
}

/** Everything on offer in one place: the first few jobs, internships and campus drives, each linking to its full list. */
export default async function OpportunitiesPage() {
  const actor = await requirePortal("STUDENT");
  // Recommended ones first; with none, the open ones.
  const pick = async (type?: "INTERNSHIP") => {
    const options = { withoutInternships: !type };
    const recommended = await searchJobs(actor, { type, view: "recommended" }, options);
    return recommended.items.length ? recommended : searchJobs(actor, { type, view: "all" }, options);
  };
  const [jobs, internships, { student, drives }] = await Promise.all([pick(), pick("INTERNSHIP"), listDrivesForStudent(actor)]);
  // Drives come latest first; show the nearest one first.
  const open = drives.filter((d) => d.status !== "COMPLETED").reverse().slice(0, SHOWN);
  const verified = student.collegeLinkStatus === "VERIFIED";
  const tiles = (res: typeof jobs, icon: LucideIcon, none: string) => res.items.length === 0
    ? <EmptyState icon={icon} title={none} description="Check back soon." />
    : <JobTiles jobs={res.items.slice(0, SHOWN)} bySkills={res.view === "recommended" && !!res.basis.from} studentId={actor.studentId!} />;
  return (
    <>
      <PageHeader title="Opportunities" compact description="Jobs, internships and campus drives in one place." />
      <Section title="Jobs" href="/student/jobs" link="See all jobs">{tiles(jobs, Briefcase, "No open jobs right now")}</Section>
      <Section title="Internships" href="/student/internships" link="See all internships">{tiles(internships, Layers, "No open internships right now")}</Section>
      <Section title="Campus drives" href="/student/drives" link="See all campus drives">
        {open.length === 0
          ? <EmptyState icon={Megaphone} title={verified ? "No open drives right now" : "Campus drives need a verified college"} description={verified ? "Drives your college publishes show up here." : "Once your college verifies you, its drives show up here."} />
          : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{open.map((d) => <DriveCard key={d.id} drive={d} />)}</div>}
      </Section>
    </>
  );
}
