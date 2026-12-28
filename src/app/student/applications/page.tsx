import Link from "next/link";
import { Briefcase } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { listStudentApplications } from "@/lib/services/applications";
import { assetUrl } from "@/lib/storage";
import { PageHeader, EmptyState, sp } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { ApplicationsTable, type AppRow } from "./applications-table";

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const { apps, saved } = await listStudentApplications(await requirePortal("STUDENT"));
  const logos = new Map<string, string | null>();
  for (const key of new Set([...apps.map((a) => a.job.org.logoKey), ...saved.map((s) => s.job.org.logoKey)].filter(Boolean) as string[])) logos.set(key, await assetUrl(key));

  const rows: AppRow[] = [
    ...saved.map((s) => ({
      key: `saved-${s.jobId}`, href: `/student/jobs/${s.jobId}`, title: s.job.title, company: s.job.org.name, logo: s.job.org.logoKey ? logos.get(s.job.org.logoKey) ?? null : null,
      location: s.job.location, type: s.job.employmentType, stage: "SAVED" as const, appliedAt: null, updatedAt: s.createdAt.toISOString(), note: s.job.deadline ? `Apply by ${formatDate(s.job.deadline)}` : null, unread: false,
    })),
    ...apps.map((a) => ({
      key: a.id, href: `/student/applications/${a.id}${a.studentUnread ? "#messages" : ""}`, title: a.job.title, company: a.job.org.name, logo: a.job.org.logoKey ? logos.get(a.job.org.logoKey) ?? null : null,
      location: a.job.location, type: a.job.employmentType, stage: a.studentStage, appliedAt: a.appliedAt.toISOString(), updatedAt: a.stageChangedAt.toISOString(),
      note: a.interviews[0] ? `Interview ${formatDate(a.interviews[0].scheduledAt, "dd MMM, h:mm a")}` : null, unread: Boolean(a.studentUnread),
    })),
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <>
      <PageHeader title="My applications" compact crumb="Tracker" description="Track every job and internship application in one place." />
      {rows.length === 0 ? (
        <EmptyState icon={Briefcase} title="No applications yet" description="Browse jobs and apply. Your progress will appear here." action={<Button asChild><Link href="/student/jobs">Explore jobs</Link></Button>} />
      ) : (
        <ApplicationsTable rows={rows} initialStage={sp(params.stage)} initialFilters={{ q: sp(params.q) ?? "", location: sp(params.location) ?? "", type: sp(params.type) ?? "" }} />
      )}
    </>
  );
}
