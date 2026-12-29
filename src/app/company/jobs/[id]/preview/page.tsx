import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader, StatusBadge } from "@/components/app/page";
import { JobPreview } from "@/components/app/job-preview";

export const metadata = { title: "Candidate Preview" };

export default async function JobPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePortal("COMPANY");
  const job = await db.job.findFirst({ where: { id: (await params).id, orgId: actor!.org!.id }, include: { questions: { orderBy: { sortOrder: "asc" } } } });
  if (!job) notFound();
  return (
    <>
      <PageHeader title="Candidate preview" description={<span className="flex items-center gap-2">This is how candidates will see the posting. <StatusBadge status={job.status} /></span>} back={{ href: `/company/jobs/${job.id}`, label: "Back to job" }} />
      <div className="max-w-3xl"><JobPreview job={job} orgName={actor!.org!.name} /></div>
    </>
  );
}
