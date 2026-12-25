"use client";
import * as React from "react";
import { Check } from "lucide-react";
import type { BillingCycle } from "@prisma/client";
import { cancelPlanRequestAction, requestPlanAction } from "@/server/actions/plans";
import { priceLabel, priceOf, yearlySaving, type PlanInfo } from "@/lib/plans";
import { ActionButton } from "@/components/app/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn, formatMoney, plural } from "@/lib/utils";

const PERIODS: { value: BillingCycle; label: string }[] = [{ value: "MONTHLY", label: "Monthly" }, { value: "YEARLY", label: "Yearly" }];

/** The plans side by side, priced by the month or the year, each with a button to ask for it. */
export function PlanCards({ plans, currentId, currentCycle, requested, canRequest, templates }: {
  plans: PlanInfo[];
  /** The plan they are on; null for an older one that isn't in the list. */
  currentId: string | null; currentCycle: BillingCycle | null;
  requested: { planId: string; cycle: BillingCycle } | null;
  canRequest: boolean;
  /** Students: how many resume templates each plan comes with. */
  templates?: Record<string, number>;
}) {
  const paid = plans.filter((p) => !p.free);
  const both = paid.some((p) => p.monthlyPrice) && paid.some((p) => p.yearlyPrice);
  const [cycle, setCycle] = React.useState<BillingCycle>(currentCycle ?? (paid.some((p) => p.monthlyPrice) ? "MONTHLY" : "YEARLY"));
  const savings = paid.map(yearlySaving), saving = Math.max(0, ...savings);
  const upTo = savings.some((x) => x !== saving);
  return (
    <>
      {both && (
        <div role="group" aria-label="Pay monthly or yearly" className="mb-5 inline-flex h-12 items-center gap-1 rounded-full bg-primary p-1">
          {PERIODS.map((p) => (
            <button key={p.value} type="button" aria-pressed={cycle === p.value} onClick={() => setCycle(p.value)}
              className={cn("flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white", cycle === p.value ? "bg-white text-primary" : "text-primary-foreground/75 hover:text-primary-foreground")}>
              {p.label}{p.value === "YEARLY" && saving > 0 && <span className="rounded-full bg-brand-teal px-2 py-0.5 text-[11px] font-semibold text-white">{upTo ? "Save up to" : "Save"} {saving}%</span>}
            </button>
          ))}
        </div>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => {
          // A plan sold for one period only shows that one, whichever is picked.
          const period: BillingCycle = priceOf(p, cycle) ? cycle : p.monthlyPrice ? "MONTHLY" : "YEARLY";
          const price = priceOf(p, period);
          const current = p.id === currentId;
          const waiting = requested?.planId === p.id && requested?.cycle === period;
          const points = [...(p.seats ? [plural(p.seats, "team seat")] : []), ...(templates ? [plural(templates[p.id] ?? 0, "resume template")] : []), ...p.features];
          return (
            <li key={p.id}>
              <Card className={cn("relative flex h-full flex-col p-6", p.highlighted && "ring-2 ring-primary")}>
                <div className="flex min-h-7 items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold tracking-tight">{p.name}</h2>
                  {current ? <Badge variant="success">Your plan</Badge> : p.highlighted ? <Badge>Most popular</Badge> : null}
                </div>
                {p.description && <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>}
                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-semibold tracking-tight">{price ? formatMoney(price) : "Free"}</span>
                  {price && <span className="text-sm text-muted-foreground">/ {period === "MONTHLY" ? "month" : "year"}</span>}
                </div>
                <p className="mt-1 min-h-4 text-xs text-muted-foreground">{price && period === "YEARLY" ? `About ${formatMoney(Math.round(price / 12))} a month` : ""}</p>
                <ul className="mb-6 mt-5 space-y-2.5 border-t pt-5 text-sm">
                  {points.map((f) => <li key={f} className="flex gap-2.5"><Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" /><span className="min-w-0 break-words">{f}</span></li>)}
                </ul>
                <div className="mt-auto">
                  {p.free ? (current && <Button variant="outline" className="w-full" disabled>Your current plan</Button>)
                    : waiting ? <Button variant="outline" className="w-full" disabled>Request sent</Button>
                    : canRequest && p.active && (
                      <ActionButton className="w-full" variant={p.highlighted || current ? "default" : "outline"} action={requestPlanAction.bind(null, { planId: p.id, cycle: period })}
                        confirm={{ title: `${current ? "Renew" : "Request"} the ${p.name} plan?`, description: `${priceLabel(price!, period)}. You don't pay now: Talentsphere contacts you about the payment, then activates the plan.${requested ? " This replaces the request you already sent." : ""}`, confirmLabel: "Send request" }}>
                        {current ? "Renew or change period" : "Request this plan"}
                      </ActionButton>
                    )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export const CancelPlanRequest = () => (
  <ActionButton size="sm" variant="outline" action={cancelPlanRequestAction} confirm={{ title: "Cancel your plan request?", description: "You can ask for a plan again at any time.", confirmLabel: "Cancel request", cancelLabel: "Keep it" }}>Cancel request</ActionButton>
);
