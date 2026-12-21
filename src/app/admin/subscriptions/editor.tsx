"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import type { BillingCycle, PlanAudience, SubscriptionPlan, SubscriptionStatus } from "@prisma/client";
import { subscriptionAction } from "@/server/actions/admin";
import { studentPlanAction } from "@/server/actions/plans";
import { priceLabel, priceOf, BILLING_CYCLES, type PlanInfo } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { humanize } from "@/lib/utils";

export type SubscriptionValue = { plan: SubscriptionPlan | null; planId: string | null; planName: string | null; cycle: BillingCycle | null; price: number | null; status: SubscriptionStatus; seats: number | null; renewsAt: string | null };

/** One account's plan, set by hand. Organizations also have seats. */
export function SubscriptionEditor({ audience, id, value, plans }: { audience: PlanAudience; id: string; value: SubscriptionValue; plans: PlanInfo[] }) {
  const free = plans.find((p) => p.free)!;
  const key = (planId: string, cycle: BillingCycle | null) => (cycle ? `${planId}:${cycle}` : planId);
  // An older fixed plan keeps its own choice until another is picked. A free one is the free plan of the list.
  const legacy = value.plan && value.plan !== "FREE" && !value.planId ? value.plan : null;
  const start = legacy ?? (value.planId && value.planId !== free.id ? key(value.planId, value.cycle) : free.id);
  const options = [
    ...(legacy ? [{ value: legacy as string, label: humanize(legacy) }] : []),
    ...plans.flatMap((p) => (p.free ? [{ value: p.id, label: p.name }] : BILLING_CYCLES.flatMap((c) => { const price = priceOf(p, c); return price ? [{ value: key(p.id, c), label: `${p.name} · ${priceLabel(price, c)}` }] : []; }))),
  ];
  // Their own plan stays in the list at the price they agreed to, also once it has been changed or deleted.
  const mine = options.find((o) => o.value === start);
  const own = value.planName && value.price && value.cycle ? `${value.planName} · ${priceLabel(value.price, value.cycle)}` : value.planName;
  if (!mine) options.unshift({ value: start, label: own ?? "Current plan" });
  else if (own && value.price) mine.label = own;

  const [v, setV] = React.useState({ choice: start, status: value.status, seats: value.seats ?? 3, renewsAt: value.renewsAt?.slice(0, 10) ?? "" });
  const [pending, startSave] = React.useTransition();
  const router = useRouter();
  const choose = (choice: string) => {
    const plan = plans.find((p) => p.id === choice.split(":")[0]);
    setV({ ...v, choice, seats: plan?.seats ?? v.seats });
  };
  const save = () => startSave(async () => {
    const [planId, cycle] = v.choice.split(":") as [string, BillingCycle | undefined];
    const common = { status: v.status, renewsAt: v.renewsAt || null };
    const plan = v.choice === legacy ? { plan: legacy } : { planId, cycle };
    const r = audience === "STUDENT" ? await studentPlanAction(id, { planId, cycle, ...common }) : await subscriptionAction(id, { ...plan, seats: v.seats, ...common });
    if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error);
  });
  return (
    <div className="flex flex-wrap items-center gap-1">
      <NativeSelect className="h-8 w-52" aria-label="Plan" value={v.choice} onChange={(e) => choose(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</NativeSelect>
      <NativeSelect className="h-8 w-28" aria-label="Status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as SubscriptionStatus })}>{(["TRIALING", "ACTIVE", "PAST_DUE", "CANCELLED"] as const).map((p) => <option key={p} value={p}>{humanize(p)}</option>)}</NativeSelect>
      {audience !== "STUDENT" && <Input className="h-8 w-20" type="number" min={1} value={v.seats} onChange={(e) => setV({ ...v, seats: Number(e.target.value) })} aria-label="Seats" />}
      <Input className="h-8 w-36" type="date" value={v.renewsAt} onChange={(e) => setV({ ...v, renewsAt: e.target.value })} aria-label={audience === "STUDENT" ? "Last day" : "Renews"} />
      <Button size="sm" loading={pending} onClick={save}>Save</Button>
    </div>
  );
}
