"use client";
import { useRouter } from "next/navigation";
import type { UseFormReturn } from "react-hook-form";
import type { Organization } from "@prisma/client";
import { collegeOnboardingSchema, collegeProfileSchema } from "@/lib/validation/org";
import { saveCollegeProfileAction } from "@/server/actions/org";
import { useActionForm, FInput, FTextarea } from "@/components/app/form";
import { FPlace } from "@/components/app/place-field";
import { Button } from "@/components/ui/button";

export const PlacementContactFields = ({ form, phoneRequired }: { form: UseFormReturn<any, any, any>; phoneRequired?: boolean }) => <>
  <FInput form={form} name="placementOfficer" label="Placement officer" required />
  <FInput form={form} name="placementEmail" label="Placement officer email" type="email" required />
  <FInput form={form} name="placementPhone" label="Placement officer phone" type="tel" required={phoneRequired} checkOnBlur />
</>;

export function CollegeProfileForm({ org, onboarding }: { org: Organization; onboarding?: boolean }) {
  const router = useRouter();
  const { form, onSubmit, pending } = useActionForm(onboarding ? collegeOnboardingSchema : collegeProfileSchema, (v) => saveCollegeProfileAction(v, onboarding), {
    defaultValues: {
      name: org.name, website: org.website ?? "", description: org.description ?? "", address: org.address ?? "", city: org.city ?? "", state: org.state ?? "",
      country: org.country ?? "India", phone: org.phone ?? "", officialEmail: org.officialEmail ?? "", accreditation: org.accreditation ?? "",
      establishedYear: (org.establishedYear ?? "") as never, placementOfficer: org.placementOfficer ?? "", placementEmail: org.placementEmail ?? "", departments: "",
      universityAffiliation: org.universityAffiliation ?? "", placementPhone: org.placementPhone ?? "",
    },
    onSuccess: (d) => d?.redirectTo && router.push(d.redirectTo),
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="name" label="Institution name" required />
      <FInput form={form} name="website" label="Website" placeholder="https://" />
      <FTextarea form={form} name="description" label="About" rows={3} className="sm:col-span-2" />
      <FInput form={form} name="address" label="Address" className="sm:col-span-2" />
      <FPlace form={form} name="city" label="City" required fill={{ state: "state", country: "country" }} />
      <FInput form={form} name="state" label="State" />
      <FInput form={form} name="country" label="Country" required />
      <FInput form={form} name="phone" label="Phone" type="tel" placeholder="044 2257 8000 or 98765 43210" required={onboarding} checkOnBlur />
      <FInput form={form} name="officialEmail" label="Official email" type="email" required />
      <FInput form={form} name="universityAffiliation" label="University affiliation" placeholder="Anna University" />
      <FInput form={form} name="accreditation" label="Accreditation" placeholder="NAAC A++, NBA" />
      <FInput form={form} name="establishedYear" label="Established year" type="number" />
      {/* Onboarding leaves these out: they are asked for once the college is approved (components/app/contact-prompt.tsx). */}
      {!onboarding && <PlacementContactFields form={form} />}
      {onboarding && <FInput form={form} name="departments" label="Departments" placeholder="Computer Science:CSE, Mechanical:ME" hint="Name:CODE pairs, comma separated. You can manage these later." className="sm:col-span-2" />}
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>{onboarding ? (org.status === "PENDING" ? "Submit for approval" : "Complete setup") : "Save profile"}</Button></div>
    </form>
  );
}
