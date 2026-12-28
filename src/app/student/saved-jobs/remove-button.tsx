"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toggleSaveJobAction } from "@/server/actions/student";

/** Removes one job from the student's saved opportunities; the page then reloads without it. */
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
    <Button variant="ghost" size="sm" loading={pending} onClick={remove} className="rounded-xl font-normal text-muted-foreground hover:text-destructive" aria-label={`Remove saved: ${title}`}>
      Remove saved {!pending && <X aria-hidden="true" />}
    </Button>
  );
}
