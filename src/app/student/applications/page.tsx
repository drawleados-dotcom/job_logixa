import Link from "next/link";
import { Briefcase, CalendarClock, Gift, Send } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { listStudentApplications } from "@/lib/services/applications";
import { assetUrl } from "@/lib/storage";
import { PageHeader, EmptyState, KpiCard } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { ApplicationsTable, type AppRow } from "./applications-table";

/** ?type= from the dashboard's Applied boxes. Trainings and live projects aren't on the platform yet, so they match nothing. */
const TYPES = {
  job: { title: "Job applications", noun: "jobs", match: (t: string) => t !== "INTERNSHIP" },
  internship: { title: "Internship applications", noun: "internships", match: (t: string) => t === "INTERNSHIP" },
  training: { title: "Training applications", noun: "trainings", match: () => false },
  "live-project": { title: "Live project applications", noun: "live projects", match: () => false },
} as const;

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ stage?: string; type?: string }> }) {
  const sp = await searchParams;
  const { stage } = sp;
  const type = sp.type && sp.type in TYPES ? TYPES[sp.type as keyof typeof TYPES] : null;
  const all = await listStudentApplications(await requirePortal("STUDENT"));
  // Filtered by type, only what was applied to: saved jobs have no application yet.
  const apps = type ? all.apps.filter((a) => type.match(a.job.employmentType)) : all.apps;
  const saved = type ? [] : all.saved;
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
      <PageHeader title={type?.title ?? "My applications"} crumb="Tracker"
        description={type ? `The ${type.noun} you've applied to. When an employer moves you to a new stage, it moves here too.` : "Every application in one table. When an employer moves you to a new stage, it moves here too."}
        actions={type && <Button asChild variant="outline"><Link href="/student/applications">All applications</Link></Button>} />
      {rows.length === 0 ? (
        <EmptyState icon={Briefcase} title={type ? `You haven't applied to any ${type.noun} yet` : "No applications yet"} description="Browse jobs and apply. Your progress will appear here." action={<Button asChild><Link href="/student/jobs">Explore jobs</Link></Button>} />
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
