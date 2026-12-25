"use client";
import * as React from "react";
import { Pencil, Plus } from "lucide-react";
import type { PlanAudience } from "@prisma/client";
import { savePlanAction } from "@/server/actions/plans";
import { PLAN_AUDIENCES, planSchema, type PlanInfo } from "@/lib/plans";
import { useActionForm, FCheckbox, FInput, FTextarea } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** Adds a plan for an audience, or edits `plan`. */
export function PlanDialog({ audience, plan }: { audience: PlanAudience; plan?: PlanInfo }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{plan ? <Button size="sm"><Pencil /> Edit</Button> : <Button><Plus /> Add plan</Button>}</DialogTrigger>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>{plan ? `Edit the ${plan.name} plan` : `Add a plan for ${PLAN_AUDIENCES[audience].label.toLowerCase()}`}</DialogTitle>
          <DialogDescription>{plan?.free ? `What every ${PLAN_AUDIENCES[audience].one} gets without paying.` : "Prices are in rupees. Leave a price empty if the plan isn't sold for that period."}</DialogDescription>
        </DialogHeader>
        <PlanForm audience={audience} plan={plan} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PlanForm({ audience, plan, onDone }: { audience: PlanAudience; plan?: PlanInfo; onDone: () => void }) {
  const { form, onSubmit, pending } = useActionForm(planSchema, (v) => savePlanAction(plan?.id ?? null, v), {
    defaultValues: {
      audience, free: plan?.free ?? false, name: plan?.name ?? "", description: plan?.description ?? "", monthlyPrice: plan?.monthlyPrice ?? undefined, yearlyPrice: plan?.yearlyPrice ?? undefined,
      features: (plan?.features ?? []).join("\n"), seats: plan?.seats ?? undefined, highlighted: plan?.highlighted ?? false, active: plan?.active ?? false,
    },
    onSuccess: onDone,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="name" label="Plan name" placeholder="e.g. Plus" required className={PLAN_AUDIENCES[audience].seats ? undefined : "sm:col-span-2"} />
      {PLAN_AUDIENCES[audience].seats && <FInput form={form} name="seats" label="Team seats" type="number" min={1} hint={plan?.free ? "Shown on the plan. New accounts start with 3" : "Set on the account when the plan is activated"} />}
      {!plan?.free && <>
        <FInput form={form} name="monthlyPrice" label="Price per month (₹)" type="number" min={0} placeholder="Not sold monthly" />
        <FInput form={form} name="yearlyPrice" label="Price per year (₹)" type="number" min={0} placeholder="Not sold yearly" />
      </>}
      <FInput form={form} name="description" label="Short description" placeholder="Who the plan is for" className="sm:col-span-2" />
      <FTextarea form={form} name="features" label="What's included" rows={6} placeholder={"One point per line"} hint="One point per line, shown on the plan. Only team seats and resume templates are applied by Talentsphere itself; anything else written here is up to your team." className="sm:col-span-2" />
      {!plan?.free && <>
        <FCheckbox form={form} name="active" label={`Show to ${PLAN_AUDIENCES[audience].label.toLowerCase()}`} hint="Until then only you can see it" />
        <FCheckbox form={form} name="highlighted" label="Mark as Most popular" hint="One plan in this list" />
      </>}
      <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>{plan ? "Save plan" : "Add plan"}</Button></div>
    </form>
  );
}
