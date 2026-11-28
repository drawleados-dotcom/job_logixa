"use client";
import { placementPolicySchema } from "@/lib/validation/placement";
import { placementPolicyAction } from "@/server/actions/college";
import { useActionForm, FInput, FCheckbox } from "@/components/app/form";
import { Button } from "@/components/ui/button";

type Policy = { maxOffersPerStudent?: number | null; blockAfterPlacement?: boolean; dreamOfferMinSalary?: number | null; maxActiveApplications?: number | null; minCgpa?: number | null; maxBacklogs?: number | null };
const v = (n?: number | null) => (n == null ? "" : n);

export function PolicyForm({ policy, disabled }: { policy: Policy; disabled?: boolean }) {
  const { form, onSubmit, pending } = useActionForm(placementPolicySchema, placementPolicyAction, {
    defaultValues: {
      maxOffersPerStudent: v(policy.maxOffersPerStudent), blockAfterPlacement: !!policy.blockAfterPlacement, dreamOfferMinSalary: v(policy.dreamOfferMinSalary),
      maxActiveApplications: v(policy.maxActiveApplications), minCgpa: v(policy.minCgpa), maxBacklogs: v(policy.maxBacklogs),
    } as never,
  });
  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <fieldset disabled={disabled} className="space-y-6">
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Offers & applications</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FInput form={form} name="maxOffersPerStudent" label="Max offers a student may accept" type="number" min={1} hint="Empty = no limit" />
            <FInput form={form} name="maxActiveApplications" label="Max active applications per student" type="number" min={1} hint="Empty = platform default" />
          </div>
          <FCheckbox form={form} name="blockAfterPlacement" label="Placed students can't apply to further jobs (except dream offers)" />
          <FInput form={form} name="dreamOfferMinSalary" label="Dream-offer threshold (annual CTC, ₹)" type="number" min={0} className="max-w-xs" />
        </section>
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Drive eligibility</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FInput form={form} name="minCgpa" label="Minimum CGPA" type="number" step="0.1" min={0} max={10} />
            <FInput form={form} name="maxBacklogs" label="Maximum active backlogs" type="number" min={0} />
          </div>
        </section>
        {!disabled && <Button type="submit" loading={pending}>Save policy</Button>}
      </fieldset>
      {disabled && <p className="text-sm text-muted-foreground">Only college admins and placement officers can change the policy.</p>}
    </form>
  );
}
