"use client";
import { useRouter } from "next/navigation";
import { studentOnboardingSchema } from "@/lib/validation/student";
import { studentOnboardingAction } from "@/server/actions/student";
import { useActionForm, FInput, FSelect } from "@/components/app/form";
import { Button } from "@/components/ui/button";

type College = { id: string; name: string; city: string | null; departments: { id: string; name: string; code: string }[] };

export function StudentOnboarding({ colleges }: { colleges: College[] }) {
  const router = useRouter();
  const { form, onSubmit, pending } = useActionForm(studentOnboardingSchema, studentOnboardingAction, {
    defaultValues: { country: "India" } as never,
    onSuccess: (d) => router.push(d.redirectTo),
    refresh: false,
  });
  const collegeId = form.watch("collegeId");
  const departments = colleges.find((c) => c.id === collegeId)?.departments ?? [];
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="headline" label="Headline" placeholder="Final-year CSE student · Full-stack developer" className="sm:col-span-2" required />
      <FInput form={form} name="phone" label="Phone" />
      <FInput form={form} name="city" label="City" required />
      <FInput form={form} name="country" label="Country" required />
      <FSelect form={form} name="collegeId" label="College" placeholder="Not listed / not a student" options={colleges.map((c) => ({ value: c.id, label: `${c.name}${c.city ? `, ${c.city}` : ""}` }))} hint="Your college will verify you before you can access campus drives." />
      <FSelect form={form} name="departmentId" label="Department" placeholder={collegeId ? "Select department" : "Select a college first"} disabled={!collegeId} options={departments.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }))} />
      <FInput form={form} name="rollNumber" label="Roll number" />
      <FInput form={form} name="graduationYear" label="Graduation year" type="number" />
      <FInput form={form} name="cgpa" label="CGPA (0–10)" type="number" step="0.01" />
      <FInput form={form} name="skills" label="Skills (comma separated)" placeholder="React, Python, SQL" className="sm:col-span-2" />
      <FInput form={form} name="preferredRoles" label="Preferred roles (comma separated)" placeholder="Software Engineer, Data Analyst" className="sm:col-span-2" />
      <div className="sm:col-span-2"><Button type="submit" loading={pending} className="w-full sm:w-auto">Finish setup</Button></div>
    </form>
  );
}
