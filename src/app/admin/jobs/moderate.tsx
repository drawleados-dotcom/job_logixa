"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { ModerationStatus } from "@prisma/client";
import { moderateJobAction, reviewJobAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { ask } from "@/components/app/confirm";

export function ModerationButtons({ id, status }: { id: string; status: ModerationStatus }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const go = async (to: ModerationStatus) => {
    const note = to === "APPROVED" ? undefined : await ask({ title: to === "REMOVED" ? "Remove this job?" : "Flag this job?", input: { label: "Moderation note (shared with the company)", required: true, multiline: true }, confirmLabel: to === "REMOVED" ? "Remove" : "Flag", destructive: to === "REMOVED" });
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

/** Approve a submitted job, or send it back to the employer with a note. */
export function ReviewButtons({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const go = async (approve: boolean) => {
    const note = approve ? undefined : await ask({ title: "Send this job back?", input: { label: "What should the employer change? (shared with the company)", required: true, multiline: true }, confirmLabel: "Send back" });
    if (!approve && !note) return;
    start(async () => { const r = await reviewJobAction(id, approve, note ?? undefined); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
  };
  return (
    <div className="flex gap-1">
      <Button size="sm" disabled={pending} onClick={() => go(true)}>Approve &amp; publish</Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => go(false)}>Send back</Button>
    </div>
  );
}
