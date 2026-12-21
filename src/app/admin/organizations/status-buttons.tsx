"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { OrgStatus } from "@prisma/client";
import { orgStatusAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { ask } from "@/components/app/confirm";

/** `onboarding`: not sent for approval yet. `approvals`: with the four-eyes rule on, 1 once a first admin has approved it. */
export function OrgStatusButtons({ id, status, approvals = 0, onboarding }: { id: string; status: OrgStatus; approvals?: number; onboarding?: boolean }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const go = async (to: OrgStatus, needReason: boolean) => {
    const verb = to === "SUSPENDED" ? "Suspend" : "Reject";
    const reason = needReason ? await ask({ title: `${verb} this organization?`, input: { label: "Reason (shared with the organization)", required: true, multiline: true }, confirmLabel: verb, destructive: true }) : undefined;
    if (needReason && !reason) return;
    start(async () => { const r = await orgStatusAction(id, to, reason ?? undefined); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
  };
  if (onboarding) return <span className="mr-1 whitespace-nowrap text-xs text-muted-foreground">Onboarding not finished</span>;
  return (
    <div className="flex items-center gap-1">
      {status === "PENDING" && approvals > 0 && <span className="mr-1 whitespace-nowrap text-xs text-muted-foreground">1 of 2 approvals</span>}
      {status === "PENDING" && <><Button size="sm" loading={pending} onClick={() => go("VERIFIED", false)}>Approve</Button><Button size="sm" variant="outline" disabled={pending} onClick={() => go("REJECTED", true)}>Reject</Button></>}
      {status === "VERIFIED" && <Button size="sm" variant="outline" className="text-destructive" disabled={pending} onClick={() => go("SUSPENDED", true)}>Suspend</Button>}
      {(status === "SUSPENDED" || status === "REJECTED") && <Button size="sm" variant="outline" loading={pending} onClick={() => go("VERIFIED", false)}>Reactivate</Button>}
    </div>
  );
}
