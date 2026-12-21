import Link from "next/link";
import { Check, Eye, EyeOff, Trash2, Users } from "lucide-react";
import { requireSuperAdminPage } from "@/lib/auth/current";
import { plansForAdmin } from "@/lib/services/plans";
import { templateCounts } from "@/lib/services/resume-templates";
import { PLAN_AUDIENCE_IDS, PLAN_AUDIENCES, toPlanAudience, yearlySaving } from "@/lib/plans";
import { PageHeader } from "@/components/app/page";
import { ActionButton } from "@/components/app/action-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { deletePlanAction, planActiveAction } from "@/server/actions/plans";
import { cn, formatMoney, plural } from "@/lib/utils";
import { PlanDialog } from "./editor";

/** Plans and prices for students, colleges and corporate, each with its own list. */
export default async function PlansAndPrices({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const actor = await requireSuperAdminPage();
  const audience = toPlanAudience((await searchParams).for);
  const { plans, requests } = await plansForAdmin(actor, audience);
  const templates = audience === "STUDENT" ? await templateCounts(plans.map((p) => p.id)) : null;
  const who = PLAN_AUDIENCES[audience];
  const hidden = plans.filter((p) => !p.active).length;
  return (
    <>
      <PageHeader title="Plans & prices" back={{ href: "/admin/billing", label: "Revenue & Billing" }} description="What students, colleges and corporate can choose, and what it costs. People already on a plan keep the price they agreed to."
        actions={<>
          <Button asChild variant="outline"><Link href="/admin/plans/requests">Requests{requests > 0 && ` (${requests})`}</Link></Button>
          <PlanDialog key={audience} audience={audience} />
        </>} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Plans for" className="inline-flex h-12 max-w-full items-center gap-1 overflow-x-auto rounded-full bg-primary p-1">
          {PLAN_AUDIENCE_IDS.map((a) => (
            <Link key={a} href={`/admin/plans?for=${a}`} scroll={false} aria-current={a === audience ? "page" : undefined}
              className={cn("flex h-10 items-center rounded-full px-5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white", a === audience ? "bg-white text-primary" : "text-primary-foreground/75 hover:text-primary-foreground")}>{PLAN_AUDIENCES[a].label}</Link>
          ))}
        </nav>
        {audience === "STUDENT" && <Link href="/admin/resume-templates" className="text-sm font-semibold text-brand-teal hover:underline">Choose the resume templates of each plan</Link>}
      </div>
      {hidden > 0 && <p className="mb-5 rounded-2xl bg-warning/[0.12] px-4 py-3 text-sm">{plural(hidden, "plan")} {hidden === 1 ? "is" : "are"} hidden from {who.label.toLowerCase()}. Check the price, then press Show to put a plan on sale.</p>}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => {
          const saving = yearlySaving(p);
          const points = [...(p.seats ? [plural(p.seats, "team seat")] : []), ...(templates ? [plural(templates[p.id] ?? 0, "resume template")] : []), ...p.features];
          return (
            <li key={p.id}>
              <Card className={cn("flex h-full flex-col p-6", !p.active && "bg-card/60")}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold tracking-tight">{p.name}</h2>
                  <span className="flex gap-1.5">{p.highlighted && <Badge>Most popular</Badge>}<Badge variant={p.active ? "success" : "warning"}>{p.active ? "On sale" : "Hidden"}</Badge></span>
                </div>
                {p.description && <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>}
                {p.free ? <p className="mt-4 font-display text-2xl font-semibold tracking-tight">Free</p> : (
                  <dl className="mt-4 grid grid-cols-2 gap-3">
                    <div><dt className="text-xs text-muted-foreground">Monthly</dt><dd className="mt-0.5 font-display text-2xl font-semibold tracking-tight">{p.monthlyPrice ? formatMoney(p.monthlyPrice) : "—"}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Yearly{saving > 0 && ` · saves ${saving}%`}</dt><dd className="mt-0.5 font-display text-2xl font-semibold tracking-tight">{p.yearlyPrice ? formatMoney(p.yearlyPrice) : "—"}</dd></div>
                  </dl>
                )}
                <ul className="mt-4 space-y-2 border-t pt-4 text-sm">{points.map((f) => <li key={f} className="flex gap-2.5"><Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" /><span className="min-w-0 break-words">{f}</span></li>)}</ul>
                <div className="mt-auto pt-5">
                  <p className="mb-3 flex items-center gap-2 text-xs text-muted-foreground"><Users aria-hidden="true" className="h-3.5 w-3.5" />{p.free ? `Every ${who.one} starts here` : `${plural(p.subscribers, who.one)} on this plan`}</p>
                  <div className="flex flex-wrap gap-2">
                    <PlanDialog audience={audience} plan={p} />
                    {!p.free && <ActionButton size="sm" variant="outline" action={planActiveAction.bind(null, p.id, !p.active)}>{p.active ? <><EyeOff /> Hide</> : <><Eye /> Show</>}</ActionButton>}
                    {!p.free && <ActionButton size="sm" variant="ghost" className="text-destructive" action={deletePlanAction.bind(null, p.id)} confirm={{ title: `Delete the ${p.name} plan?`, description: "This can't be undone. To stop selling it for now, hide it instead." }}><Trash2 /> Delete</ActionButton>}
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}
