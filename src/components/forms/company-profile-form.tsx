"use client";
import { useRouter } from "next/navigation";
import type { Organization } from "@prisma/client";
import { companyProfileSchema } from "@/lib/validation/org";
import { saveCompanyProfileAction } from "@/server/actions/org";
import { useActionForm, FInput, FSelect, FTextarea } from "@/components/app/form";
import { Button } from "@/components/ui/button";

export const INDUSTRIES = ["Software", "IT Services", "Fintech", "E-commerce", "Healthcare", "Manufacturing", "Consulting", "Education", "Telecom", "Automotive", "Media", "Other"];
export const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1001-5000", "5000+"];

export function CompanyProfileForm({ org, onboarding }: { org: Organization; onboarding?: boolean }) {
  const router = useRouter();
  const { form, onSubmit, pending } = useActionForm(companyProfileSchema, (v) => saveCompanyProfileAction(v, onboarding), {
    defaultValues: {
      name: org.name, website: org.website ?? "", industry: org.industry ?? "", companySize: org.companySize ?? "", description: org.description ?? "",
      address: org.address ?? "", city: org.city ?? "", state: org.state ?? "", country: org.country ?? "India", phone: org.phone ?? "",
      officialEmail: org.officialEmail ?? "", hrContactName: org.hrContactName ?? "", hrContactEmail: org.hrContactEmail ?? "",
    },
    onSuccess: (d) => d?.redirectTo && router.push(d.redirectTo),
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="name" label="Company name" required />
      <FInput form={form} name="website" label="Website" placeholder="https://" />
      <FSelect form={form} name="industry" label="Industry" placeholder="Select" options={INDUSTRIES.map((v) => ({ value: v, label: v }))} required />
      <FSelect form={form} name="companySize" label="Company size" placeholder="Select" options={SIZES.map((v) => ({ value: v, label: `${v} employees` }))} required />
      <FTextarea form={form} name="description" label="About the company" rows={4} className="sm:col-span-2" required />
      <FInput form={form} name="address" label="Office address" className="sm:col-span-2" />
      <FInput form={form} name="city" label="City" required />
      <FInput form={form} name="state" label="State" />
      <FInput form={form} name="country" label="Country" required />
      <FInput form={form} name="phone" label="Phone" />
      <FInput form={form} name="officialEmail" label="Official email" type="email" required />
      <FInput form={form} name="hrContactName" label="HR contact name" required />
      <FInput form={form} name="hrContactEmail" label="HR contact email" type="email" required />
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>{onboarding ? "Complete setup" : "Save profile"}</Button></div>
    </form>
  );
}
