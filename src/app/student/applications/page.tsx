import Link from "next/link";
import { Briefcase } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { listStudentApplications } from "@/lib/services/applications";
import { PageHeader, EmptyState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { ApplicationList, type AppRow } from "./application-list";

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { apps } = await listStudentApplications(await requirePortal("STUDENT"));
  const rows: AppRow[] = apps.map((a) => {
    const interview = a.interviews[0];
    return {
      id: a.id, title: a.job.title, company: a.job.org.name, internship: a.job.employmentType === "INTERNSHIP", stage: a.studentStage,
      appliedAt: a.appliedAt.toISOString(), updatedAt: a.stageChangedAt.toISOString(),
      date: interview ? { label: "Interview", text: formatDate(interview.scheduledAt) } : { label: a.studentStage === "APPLIED" ? "Applied" : "Updated", text: formatDate(a.stageChangedAt) },
    };
  });
  return (
    <>
      <PageHeader title="My Applications" bold compact description="Track every job and internship application in one place." />
      {rows.length === 0
        ? <EmptyState icon={Briefcase} title="No applications yet" description="Browse jobs and internships and apply. Your progress will appear here." action={<Button asChild><Link href="/student/opportunities">Explore opportunities</Link></Button>} />
        : <ApplicationList rows={rows} initial={{ stage: sp.stage, type: sp.type, q: sp.q, sort: sp.sort }} />}
    </>
  );
}
