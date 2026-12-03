"use client";
import { useRouter } from "next/navigation";
import type { Organization } from "@prisma/client";
import { collegeProfileSchema } from "@/lib/validation/org";
import { saveCollegeProfileAction } from "@/server/actions/org";
import { useActionForm, FInput, FTextarea } from "@/components/app/form";
import { FPlace } from "@/components/app/place-field";
import { Button } from "@/components/ui/button";

export function CollegeProfileForm({ org, onboarding }: { org: Organization; onboarding?: boolean }) {
  const router = useRouter();
  const { form, onSubmit, pending } = useActionForm(collegeProfileSchema, (v) => saveCollegeProfileAction(v, onboarding), {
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
      <FInput form={form} name="phone" label="Phone" />
      <FInput form={form} name="officialEmail" label="Official email" type="email" required />
      <FInput form={form} name="universityAffiliation" label="University affiliation" placeholder="Anna University" />
      <FInput form={form} name="accreditation" label="Accreditation" placeholder="NAAC A++, NBA" />
      <FInput form={form} name="establishedYear" label="Established year" type="number" />
      <FInput form={form} name="placementOfficer" label="Placement officer" required />
      <FInput form={form} name="placementEmail" label="Placement officer email" type="email" required />
      <FInput form={form} name="placementPhone" label="Placement officer phone" type="tel" />
      {onboarding && <FInput form={form} name="departments" label="Departments" placeholder="Computer Science:CSE, Mechanical:ME" hint="Name:CODE pairs, comma separated. You can manage these later." className="sm:col-span-2" />}
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>{onboarding ? "Complete setup" : "Save profile"}</Button></div>
    </form>
  );
}
