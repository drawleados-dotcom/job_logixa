import Link from "next/link";
import { Bookmark } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { listSavedJobs, SAVED_JOBS_PAGE_SIZE } from "@/lib/services/saved-jobs";
import { PageHeader, Pagination, EmptyState } from "@/components/app/page";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { cn, formatDate, timeAgo } from "@/lib/utils";
import { RemoveSavedJob } from "./remove-button";

export default async function SavedJobsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { total, page, items } = await listSavedJobs(await requirePortal("STUDENT"), { page: Number(sp.page) || 1 });
  return (
    <>
      <PageHeader title="Saved opportunities" compact description={total ? `${total} saved job${total === 1 ? "" : "s"}, most recently saved first` : "Jobs and internships you bookmark show up here."} />
      {items.length === 0 ? (
        <EmptyState icon={Bookmark} title="No saved jobs yet" description="Save jobs that interest you and revisit them whenever you're ready to apply."
          action={<Button asChild><Link href="/student/jobs">Explore jobs</Link></Button>} />
      ) : (
        <div className="panel overflow-hidden">
          <ul className="divide-y">
            {items.map((j) => (
              <li key={j.jobId} className="relative flex items-center gap-3 px-4 py-4 transition-colors hover:bg-muted/50 sm:px-6">
                <Avatar name={j.company} src={j.logoUrl} className="h-11 w-11 rounded-xl" />
                <div className="min-w-0 flex-1">
                  {/* The title link covers the whole row; the remove button sits above it. */}
                  <Link href={`/student/jobs/${j.jobId}`} className="block truncate font-medium after:absolute after:inset-0 hover:text-primary">{j.title}</Link>
                  <div className="truncate text-sm text-muted-foreground">{j.company} · {j.location}</div>
                  <div className={cn("mt-0.5 text-xs", j.open ? "text-muted-foreground" : "font-medium text-destructive")}>
                    {!j.open ? "No longer accepting applications" : j.deadline ? `Apply by ${formatDate(j.deadline)}` : `Saved ${timeAgo(j.savedAt)}`}
                  </div>
                </div>
                <RemoveSavedJob jobId={j.jobId} title={j.title} />
              </li>
            ))}
          </ul>
          {total > SAVED_JOBS_PAGE_SIZE && <div className="border-t"><Pagination page={page} pageSize={SAVED_JOBS_PAGE_SIZE} total={total} searchParams={sp} basePath="/student/saved-jobs" /></div>}
        </div>
      )}
    </>
  );
}
