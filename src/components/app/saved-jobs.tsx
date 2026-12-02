"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as P from "@radix-ui/react-popover";
import { Bookmark, BookmarkX, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn, formatDate, timeAgo } from "@/lib/utils";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { listSavedJobsAction, toggleSaveJobAction } from "@/server/actions/student";

/** Find Jobs filtered to the student's saved jobs. */
const ALL_SAVED_HREF = "/student/jobs?saved=1";

type Data = { total: number; items: { jobId: string; savedAt: Date; title: string; company: string; logoUrl: string | null; location: string; deadline: Date | null; open: boolean }[] };

/** Bookmark button in the student header; lists the saved jobs in a popup. `className` styles the button. */
export function SavedJobs({ className }: { className?: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [data, setData] = React.useState<Data | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [removing, setRemoving] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const res = await listSavedJobsAction();
    if (res.ok) { setData(res.data); setError(null); } else setError(res.error);
  }, []);

  async function remove(jobId: string) {
    setRemoving(jobId);
    const res = await toggleSaveJobAction(jobId);
    setRemoving(null);
    if (!res.ok) { toast.error(res.error); return; }
    // Drop it straight away; the reload and refresh bring the count and the job cards up to date.
    setData((d) => d && { total: d.total - 1, items: d.items.filter((i) => i.jobId !== jobId) });
    toast.success("Removed from saved");
    load();
    router.refresh();
  }

  const close = () => setOpen(false);
  return (
    <P.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) load(); }}>
      <P.Trigger asChild>
        <Button variant="ghost" size="icon" className={className} aria-label="Saved jobs" title="Saved jobs">
          <Bookmark />
        </Button>
      </P.Trigger>
      <P.Portal>
        <P.Content align="end" sideOffset={8} collisionPadding={8} className="z-50 w-[24rem] max-w-[calc(100vw-1rem)] overflow-hidden rounded-3xl border border-black/5 bg-popover shadow-2xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="text-sm font-semibold">Saved jobs{data && data.total > 0 && <span className="ml-1.5 font-normal text-muted-foreground">{data.total}</span>}</span>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {error ? (
              <p className="p-6 text-center text-sm text-destructive">{error}</p>
            ) : !data ? (
              <p className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
            ) : data.items.length === 0 ? (
              <div className="p-6 text-center">
                <Bookmark className="mx-auto h-8 w-8 text-muted-foreground/60" />
                <p className="mt-2 text-sm font-medium">No saved jobs yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Tap the bookmark on any job to keep it here for later.</p>
                <Button asChild size="sm" variant="outline" className="mt-3"><Link href="/student/jobs" onClick={close}>Find jobs</Link></Button>
              </div>
            ) : (
              <ul>
                {data.items.map((j) => (
                  <li key={j.jobId} className="flex items-center gap-1 border-b pr-2 last:border-0 hover:bg-muted/50">
                    <Link href={`/student/jobs/${j.jobId}`} onClick={close} className="flex min-w-0 flex-1 items-start gap-3 py-3 pl-4">
                      <Avatar name={j.company} src={j.logoUrl} className="h-9 w-9 rounded-lg" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{j.title}</div>
                        <div className="truncate text-xs text-muted-foreground">{j.company} · {j.location}</div>
                        <div className={cn("mt-0.5 text-[11px]", j.open ? "text-muted-foreground" : "font-medium text-destructive")}>
                          {!j.open ? "No longer accepting applications" : j.deadline ? `Apply by ${formatDate(j.deadline)}` : `Saved ${timeAgo(j.savedAt)}`}
                        </div>
                      </div>
                    </Link>
                    <Button
                      variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${j.title} from saved`} title="Remove from saved"
                      loading={removing === j.jobId} disabled={removing !== null}
                      onClick={() => remove(j.jobId)}
                    >
                      {removing !== j.jobId && <BookmarkX />}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {data && data.total > 0 && (
            <Link href={ALL_SAVED_HREF} onClick={close} className="block border-t px-4 py-2.5 text-center text-sm font-medium text-primary hover:bg-muted/50">
              {data.total > data.items.length ? `View all ${data.total} saved jobs` : "View saved jobs on Find Jobs"}
            </Link>
          )}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
