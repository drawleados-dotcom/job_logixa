import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader } from "@/components/app/page";
import { JobForm } from "@/components/forms/job-form";
import { jobFormOptions } from "../../options";

export const metadata = { title: "Edit Job" };

export default async function EditJob({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("COMPANY");
  const job = await db.job.findFirst({ where: { id: (await params).id, orgId: actor!.org!.id }, include: { questions: { orderBy: { sortOrder: "asc" } }, allowedColleges: true, _count: { select: { applications: true } } } });
  if (!job) notFound();
  const { colleges, drives, degrees } = await jobFormOptions(actor!.org!.id);
  return (
    <>
      <PageHeader title={`Edit: ${job.title}`} back={{ href: `/company/jobs/${job.id}`, label: "Back to job" }} />
      <JobForm job={JSON.parse(JSON.stringify(job))} colleges={colleges} drives={drives} degrees={degrees} questionsLocked={job._count.applications > 0} />
    </>
  );
}
