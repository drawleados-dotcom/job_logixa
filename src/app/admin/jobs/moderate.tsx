"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { ModerationStatus } from "@prisma/client";
import { moderateJobAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";

export function ModerationButtons({ id, status }: { id: string; status: ModerationStatus }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const go = (to: ModerationStatus) => {
    const note = to === "APPROVED" ? undefined : window.prompt("Moderation note (shared with the company):");
    if (to !== "APPROVED" && !note) return;
    start(async () => { const r = await moderateJobAction(id, to, note ?? undefined); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
  };
  return (
    <div className="flex gap-1">
      {status !== "APPROVED" && <Button size="sm" variant="outline" disabled={pending} onClick={() => go("APPROVED")}>Approve</Button>}
      {status !== "FLAGGED" && <Button size="sm" variant="outline" disabled={pending} onClick={() => go("FLAGGED")}>Flag</Button>}
      {status !== "REMOVED" && <Button size="sm" variant="ghost" className="text-destructive" disabled={pending} onClick={() => go("REMOVED")}>Remove</Button>}
    </div>
  );
}
