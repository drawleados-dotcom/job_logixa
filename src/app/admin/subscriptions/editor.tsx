"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { subscriptionAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";

export function SubscriptionEditor({ orgId, value }: { orgId: string; value: { plan: string; status: string; seats: number; renewsAt?: string | null } }) {
  const [v, setV] = React.useState({ plan: value.plan, status: value.status, seats: value.seats, renewsAt: value.renewsAt?.slice(0, 10) ?? "" });
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-1">
      <NativeSelect className="h-8 w-32" value={v.plan} onChange={(e) => setV({ ...v, plan: e.target.value })}>{["FREE", "STARTER", "PROFESSIONAL", "ENTERPRISE"].map((p) => <option key={p}>{p}</option>)}</NativeSelect>
      <NativeSelect className="h-8 w-28" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>{["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"].map((p) => <option key={p}>{p}</option>)}</NativeSelect>
      <Input className="h-8 w-20" type="number" min={1} value={v.seats} onChange={(e) => setV({ ...v, seats: Number(e.target.value) })} aria-label="Seats" />
      <Input className="h-8 w-36" type="date" value={v.renewsAt} onChange={(e) => setV({ ...v, renewsAt: e.target.value })} aria-label="Renews" />
      <Button size="sm" loading={pending} onClick={() => start(async () => { const r = await subscriptionAction(orgId, { ...v, renewsAt: v.renewsAt || null }); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); })}>Save</Button>
    </div>
  );
}
