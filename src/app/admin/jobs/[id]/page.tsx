import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JobPreview } from "@/components/app/job-preview";
import { ModerationButtons, ReviewButtons } from "../moderate";
import { formatDate, humanize } from "@/lib/utils";

export default async function AdminJobReview({ params }: { params: Promise<{ id: string }> }) {
  await requirePortal("SUPER_ADMIN");
  const job = await db.job.findUnique({ where: { id: (await params).id }, include: { questions: { orderBy: { sortOrder: "asc" } }, org: { select: { name: true, status: true, website: true } }, createdBy: { select: { name: true, email: true } }, _count: { select: { applications: true } } } });
  if (!job) notFound();
  return (
    <>
      <PageHeader title={job.title} back={{ href: "/admin/jobs/all", label: "All jobs" }} description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={job.status} /><StatusBadge status={job.moderationStatus} /> {job.org.name}</span>}
        actions={job.status === "PENDING_APPROVAL" ? <ReviewButtons id={job.id} /> : <ModerationButtons id={job.id} status={job.moderationStatus} />} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <JobPreview job={job} orgName={job.org.name} />
        <Card className="h-fit"><CardHeader><CardTitle>Review details</CardTitle></CardHeader><CardContent>
          <DL className="sm:grid-cols-1" items={[
            ["Employer", <span key="e">{job.org.name} <StatusBadge status={job.org.status} /></span>], ["Website", job.org.website], ["Posted by", job.createdBy ? `${job.createdBy.name} (${job.createdBy.email})` : "—"],
            ["Submitted", formatDate(job.submittedAt)], ["Audience", humanize(job.collegeRestriction)], ["Applications", job._count.applications],
            ["Approval note", job.approvalNote], ["Moderation note", job.moderationNote],
          ]} />
        </CardContent></Card>
      </div>
    </>
  );
}
