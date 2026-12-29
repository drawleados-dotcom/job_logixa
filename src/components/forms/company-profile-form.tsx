"use client";
import { useRouter } from "next/navigation";
import type { UseFormReturn } from "react-hook-form";
import type { Organization } from "@prisma/client";
import { companyOnboardingSchema, companyProfileSchema } from "@/lib/validation/org";
import { saveCompanyProfileAction } from "@/server/actions/org";
import { useActionForm, FInput, FSelect, FTextarea, FCheckbox } from "@/components/app/form";
import { FPlace } from "@/components/app/place-field";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export const INDUSTRIES = ["Software", "IT Services", "Fintech", "Banking & Finance", "E-commerce", "Healthcare", "Pharma", "Manufacturing", "Engineering & Construction", "Consulting", "Education", "Telecom", "Automotive", "Media", "Other"];
export const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1001-5000", "5000+"];

export const HrContactFields = ({ form }: { form: UseFormReturn<any, any, any> }) => <>
  <FInput form={form} name="hrContactName" label="Name" required />
  <FInput form={form} name="hrContactDesignation" label="Designation" placeholder="Talent Acquisition Lead" required />
  <FInput form={form} name="hrContactEmail" label="Email" type="email" required />
  <FInput form={form} name="hrContactPhone" label="Phone" type="tel" required checkOnBlur />
</>;

export function CompanyProfileForm({ org, onboarding }: { org: Organization; onboarding?: boolean }) {
  const router = useRouter();
  const { form, onSubmit, pending } = useActionForm(onboarding ? companyOnboardingSchema : companyProfileSchema, (v) => saveCompanyProfileAction(v, onboarding), {
    defaultValues: {
      name: org.name, website: org.website ?? "", industry: org.industry ?? "", companySize: org.companySize ?? "", description: org.description ?? "",
      address: org.address ?? "", city: org.city ?? "", state: org.state ?? "", country: org.country ?? "India", phone: org.phone ?? "",
      officialEmail: org.officialEmail ?? "", hrContactName: org.hrContactName ?? "", hrContactEmail: org.hrContactEmail ?? "",
      hrContactDesignation: org.hrContactDesignation ?? "", hrContactPhone: org.hrContactPhone ?? "", registrationId: org.registrationId ?? "",
      declarationName: org.declarationName ?? "", acceptDeclaration: !!org.declarationAcceptedAt,
    },
    onSuccess: (d) => d?.redirectTo && router.push(d.redirectTo),
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="name" label="Registered company name" required />
      <FInput form={form} name="website" label="Website" placeholder="https://" />
      <FSelect form={form} name="industry" label="Industry" placeholder="Select" options={INDUSTRIES.map((v) => ({ value: v, label: v }))} required />
      <FSelect form={form} name="companySize" label="Company size" placeholder="Select" options={SIZES.map((v) => ({ value: v, label: `${v} employees` }))} required />
      <FTextarea form={form} name="description" label="About the company" rows={4} className="sm:col-span-2" required />
      <FInput form={form} name="address" label="Office address" className="sm:col-span-2" />
      <FInput form={form} name="registrationId" label="Registration identifier" placeholder="CIN / GSTIN" hint="Where applicable. Speeds up verification." />
      <FPlace form={form} name="city" label="Headquarters city" required fill={{ state: "state", country: "country" }} />
      <FInput form={form} name="state" label="State" />
      <FInput form={form} name="country" label="Country" required />
      <FInput form={form} name="phone" label="Phone" type="tel" placeholder="98765 43210 or 044 2257 8000" required={onboarding} checkOnBlur />
      <FInput form={form} name="officialEmail" label="Business email" type="email" required />
      {/* Onboarding leaves this out: it is asked for once the company is approved (components/app/contact-prompt.tsx). */}
      {!onboarding && <><div className="sm:col-span-2 mt-2 text-sm font-semibold">HR contact</div><HrContactFields form={form} /></>}
      <fieldset className="sm:col-span-2 space-y-3 rounded-2xl border p-4">
        <legend className="px-1 text-sm font-semibold">Authorized representative declaration</legend>
        <p className="text-sm text-muted-foreground">I confirm that I am authorized to represent this company, that the information provided is accurate, and that jobs posted will be genuine openings that comply with applicable law. Talentsphere may verify these details and suspend the account if they are false.</p>
        <FInput form={form} name="declarationName" label="Full name of authorized representative" required={!org.declarationAcceptedAt} />
        <FCheckbox form={form} name="acceptDeclaration" label="I accept this declaration" />
        {org.declarationAcceptedAt && <p className="text-xs text-muted-foreground">Accepted by {org.declarationName} on {formatDate(org.declarationAcceptedAt)}.</p>}
      </fieldset>
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>{onboarding ? (org.status === "PENDING" ? "Submit for approval" : "Complete setup") : "Save profile"}</Button></div>
    </form>
  );
}
