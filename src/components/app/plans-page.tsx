import { Clock } from "lucide-react";
import type { Actor } from "@/lib/auth/actor";
import { plansPage } from "@/lib/services/plans";
import { templateCounts } from "@/lib/services/resume-templates";
import { PLAN_AUDIENCES, priceLabel } from "@/lib/plans";
import { formatDate, humanize } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { DL, PageHeader, StatusBadge } from "./page";
import { CancelPlanRequest, PlanCards } from "./plan-cards";

/** Plans and prices for the signed-in student, college or company, the plan they are on, and any request waiting. */
export async function PlansPage({ actor }: { actor: Actor }) {
  const d = await plansPage(actor);
  const { current: c, request: r } = d;
  const student = d.audience === "STUDENT";
  const templates = student ? await templateCounts(d.plans.map((p) => p.id)) : undefined;
  const name = c ? c.name ?? humanize(c.legacy ?? "FREE") : null;
  return (
    <>
      <PageHeader title={student ? "Plans" : "Plans & Billing"} compact={student} description={student ? "Choose the plan that suits your job search." : `Choose the plan that suits your ${PLAN_AUDIENCES[d.audience].one === "college" ? "institution" : "company"}.`} />
      {r && (
        <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-warning/40 bg-warning/[0.07] p-5">
          <div className="flex min-w-0 items-start gap-3">
            <Clock aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="min-w-0 text-sm"><p className="font-semibold">You asked for the {r.planName} plan at {priceLabel(r.price, r.cycle)}</p><p className="text-muted-foreground">Sent on {formatDate(r.createdAt)}. Talentsphere contacts you about the payment, then activates the plan.</p></div>
          </div>
          {d.canRequest && <CancelPlanRequest />}
        </Card>
      )}
      {c && (
        <Card className="mb-5 p-5">
          <DL className="sm:grid-cols-4" items={[["Your plan", name], ["Price", c.price && c.cycle ? priceLabel(c.price, c.cycle) : null], [student ? "Runs until" : "Renews on", c.renewsAt ? formatDate(c.renewsAt, undefined, "UTC") : "No end date"], ["Status", <StatusBadge key="s" status={c.status} />]]} />
        </Card>
      )}
      <PlanCards plans={d.plans} currentId={d.currentId} currentCycle={c?.cycle ?? null} requested={r ? { planId: r.planId, cycle: r.cycle } : null} canRequest={d.canRequest} templates={templates} />
      {d.plans.every((p) => p.free) && <p className="mt-5 text-sm text-muted-foreground">There are no paid plans yet. Everything on Talentsphere is included in your free plan.</p>}
      {!d.canRequest && d.plans.some((p) => !p.free) && <p className="mt-5 text-sm text-muted-foreground">Only an owner or admin of your team can request a plan.</p>}
    </>
  );
}
