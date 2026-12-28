"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { BookmarkX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toggleSaveJobAction } from "@/server/actions/student";

/** Removes one job from the student's saved jobs; the page then reloads without it. */
export function RemoveSavedJob({ jobId, title }: { jobId: string; title: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const remove = () => start(async () => {
    const r = await toggleSaveJobAction(jobId);
    if (!r.ok) { toast.error(r.error); return; }
    toast.success("Removed from saved");
    router.refresh();
  });
  return (
    <Button variant="ghost" size="icon" loading={pending} onClick={remove}
      className="relative z-10 h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
      aria-label={`Remove ${title} from saved jobs`} title="Remove from saved">
      {!pending && <BookmarkX />}
    </Button>
  );
}
