import Link from "next/link";
import { Briefcase, CalendarClock, Gift, Send } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { listStudentApplications } from "@/lib/services/applications";
import { assetUrl } from "@/lib/storage";
import { PageHeader, EmptyState, KpiCard } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { ApplicationsTable, type AppRow } from "./applications-table";

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { stage } = await searchParams;
  const { apps, saved } = await listStudentApplications(await requirePortal("STUDENT"));
  const logos = new Map<string, string | null>();
  for (const key of new Set([...apps.map((a) => a.job.org.logoKey), ...saved.map((s) => s.job.org.logoKey)].filter(Boolean) as string[])) logos.set(key, await assetUrl(key));

  const rows: AppRow[] = [
    ...saved.map((s) => ({
      key: `saved-${s.jobId}`, href: `/student/jobs/${s.jobId}`, title: s.job.title, company: s.job.org.name, logo: s.job.org.logoKey ? logos.get(s.job.org.logoKey) ?? null : null,
      location: s.job.location, stage: "SAVED" as const, appliedAt: null, updatedAt: s.createdAt.toISOString(), note: s.job.deadline ? `Apply by ${formatDate(s.job.deadline)}` : null,
    })),
    ...apps.map((a) => ({
      key: a.id, href: `/student/applications/${a.id}`, title: a.job.title, company: a.job.org.name, logo: a.job.org.logoKey ? logos.get(a.job.org.logoKey) ?? null : null,
      location: a.job.location, stage: a.studentStage, appliedAt: a.appliedAt.toISOString(), updatedAt: a.stageChangedAt.toISOString(),
      note: a.interviews[0] ? `Interview ${formatDate(a.interviews[0].scheduledAt, "dd MMM, h:mm a")}` : null,
    })),
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const active = apps.filter((a) => !["REJECTED", "WITHDRAWN", "HIRED"].includes(a.studentStage)).length;
  const interviews = apps.filter((a) => a.interviews.length > 0).length;
  const offers = apps.filter((a) => a.studentStage === "OFFER_RECEIVED" || a.studentStage === "HIRED").length;

  return (
    <>
      <PageHeader title="My applications" crumb="Tracker" description="Every application in one table. When an employer moves you to a new stage, it moves here too." />
      {rows.length === 0 ? (
        <EmptyState icon={Briefcase} title="No applications yet" description="Browse jobs and apply. Your progress will appear here." action={<Button asChild><Link href="/student/jobs">Explore jobs</Link></Button>} />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <KpiCard label="Active applications" value={active} icon={Send} hint={`${apps.length} sent in total`} />
            <KpiCard label="Upcoming interviews" value={interviews} icon={CalendarClock} tone="warning" href="/student/interviews" />
            <KpiCard label="Offers" value={offers} icon={Gift} tone="success" href="/student/offers" />
          </div>
          <ApplicationsTable rows={rows} initialStage={stage} />
        </>
      )}
    </>
  );
}
