"use client";
import * as React from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toggleSaveJobAction } from "@/server/actions/student";

export function SaveJobButton({ jobId, saved: initial }: { jobId: string; saved: boolean }) {
  const [saved, setSaved] = React.useState(initial);
  // Follow the server after a refresh, e.g. when the job is unsaved from the header's saved-jobs popup.
  React.useEffect(() => setSaved(initial), [initial]);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <Button variant={saved ? "secondary" : "outline"} size="sm" loading={pending} onClick={() => start(async () => {
      const r = await toggleSaveJobAction(jobId);
      if (r.ok) { setSaved(r.data.saved); toast.success(r.data.saved ? "Saved" : "Removed from saved"); router.refresh(); } else toast.error(r.error);
    })}>
      {saved ? <BookmarkCheck /> : <Bookmark />}{saved ? "Saved" : "Save"}
    </Button>
  );
}
