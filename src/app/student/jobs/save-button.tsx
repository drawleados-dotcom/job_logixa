"use client";
import * as React from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toggleSaveJobAction } from "@/server/actions/student";
import { cn } from "@/lib/utils";

/** Save / unsave a job. `iconOnly`: a round bookmark button (job cards). `onDark`: on a navy or teal background. */
export function SaveJobButton({ jobId, saved: initial, iconOnly, onDark, className }: { jobId: string; saved: boolean; iconOnly?: boolean; onDark?: boolean; className?: string }) {
  const [saved, setSaved] = React.useState(initial);
  // Follow the server after a refresh, e.g. when the job is unsaved on the Saved Jobs page.
  React.useEffect(() => setSaved(initial), [initial]);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  const toggle = () => start(async () => {
    const r = await toggleSaveJobAction(jobId);
    if (r.ok) { setSaved(r.data.saved); toast.success(r.data.saved ? "Saved" : "Removed from saved"); router.refresh(); } else toast.error(r.error);
  });
  if (iconOnly)
    return (
      <Button variant="outline" size="icon" loading={pending} onClick={toggle} aria-pressed={saved} aria-label={saved ? "Remove from saved jobs" : "Save job"} title={saved ? "Saved" : "Save"}
        className={cn(
          onDark ? (saved ? "border-white bg-white text-brand-teal hover:bg-white/90 hover:text-brand-teal" : "border-white/40 bg-white/15 text-white hover:bg-white/25 hover:text-white")
            : saved && "border-brand-teal/40 bg-brand-teal/10 text-brand-teal hover:bg-brand-teal/15",
          className,
        )}>
        {!pending && (saved ? <BookmarkCheck /> : <Bookmark />)}
      </Button>
    );
  return (
    <Button variant={saved ? "secondary" : "outline"} loading={pending} onClick={toggle} className={className}>
      {saved ? <BookmarkCheck /> : <Bookmark />}{saved ? "Saved" : "Save"}
    </Button>
  );
}
