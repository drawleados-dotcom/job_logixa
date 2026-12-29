import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { listParams } from "@/lib/list-params";
import { requirePortal } from "@/lib/auth/current";
import { PageHeader } from "@/components/app/page";
import { RecruitmentAnalytics } from "@/components/app/recruitment-analytics";

export const metadata = { title: "Job Analytics" };

export default async function JobAnalytics({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requirePortal("COMPANY");
  const job = await db.job.findFirst({ where: { id: (await params).id, orgId: actor!.org!.id }, select: { id: true, title: true } });
  if (!job) notFound();
  return (
    <>
      <PageHeader title={`Analytics: ${job.title}`} back={{ href: `/company/jobs/${job.id}`, label: "Back to job" }} />
      <RecruitmentAnalytics jobId={job.id} sp={await listParams(searchParams)} basePath={`/company/jobs/${job.id}/analytics`} />
    </>
  );
}
