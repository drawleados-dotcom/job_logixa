"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { studentOnboardingSchema } from "@/lib/validation/student";
import { studentOnboardingAction } from "@/server/actions/student";
import { useActionForm, FInput, FSelect } from "@/components/app/form";
import { PhoneVerification } from "@/components/app/security-forms";
import { Button } from "@/components/ui/button";

type Props = {
  phone: string | null;
  phoneVerified: boolean;
  phoneRequired: boolean;
  college: { name: string; departments: { id: string; name: string; code: string }[] } | null;
  collegeName: string | null;
  summary: { degree: string | null; branch: string | null; graduationYear: number | null };
};

const AVAILABILITY = [
  { value: "IMMEDIATE", label: "Immediately" },
  { value: "AFTER_GRADUATION", label: "After graduation" },
  { value: "NOTICE_PERIOD", label: "After notice period" },
  { value: "FROM_DATE", label: "From a specific date" },
];

/** Student onboarding: 1) verify mobile by OTP, 2) complete the profile. */
export function StudentOnboarding({ phone, phoneVerified, phoneRequired, college, collegeName, summary }: Props) {
  const router = useRouter();
  const [verified, setVerified] = React.useState(phoneVerified || !phoneRequired);
  const { form, onSubmit, pending } = useActionForm(studentOnboardingSchema, studentOnboardingAction, {
    defaultValues: {} as never,
    onSuccess: (d) => router.push(d.redirectTo),
    refresh: false,
  });
  return (
    <div className="space-y-8">
      <section aria-labelledby="step-mobile">
        <h2 id="step-mobile" className="mb-3 flex items-center gap-2 font-semibold">
          {verified && phoneVerified ? <CheckCircle2 className="h-5 w-5 text-success" /> : <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-white">1</span>}
          Verify your mobile number
        </h2>
        <PhoneVerification phone={phone} verified={phoneVerified} onVerified={() => setVerified(true)} compact />
      </section>

      <section aria-labelledby="step-profile" className={verified ? "" : "opacity-50"} inert={!verified}>
        <h2 id="step-profile" className="mb-1 flex items-center gap-2 font-semibold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-white">2</span> Complete your profile</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          {[summary.degree, summary.branch, summary.graduationYear && `Class of ${summary.graduationYear}`].filter(Boolean).join(" · ")}
          {college ? ` · ${college.name} (verification pending)` : collegeName ? ` · ${collegeName}` : ""}
        </p>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <FInput form={form} name="headline" label="Headline" placeholder="Final-year CSE student · Full-stack developer" className="sm:col-span-2" required />
          {college && college.departments.length > 0 && (
            <FSelect form={form} name="departmentId" label={`Department at ${college.name}`} placeholder="Select department" options={college.departments.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }))} />
          )}
          <FInput form={form} name="cgpa" label="CGPA (0–10)" type="number" step="0.01" />
          <FInput form={form} name="activeBacklogs" label="Active backlogs" type="number" min={0} />
          <FSelect form={form} name="availability" label="Available to join" placeholder="Select" options={AVAILABILITY} />
          <FInput form={form} name="skills" label="Technical skills (comma separated)" placeholder="React, Python, SQL" className="sm:col-span-2" required hint="You can set proficiency levels later in your profile." />
          <FInput form={form} name="preferredRoles" label="Preferred roles" placeholder="Software Engineer, Data Analyst" />
          <FInput form={form} name="preferredLocations" label="Preferred locations" placeholder="Bengaluru, Remote" />
          <FInput form={form} name="linkedinUrl" label="LinkedIn URL" placeholder="https://linkedin.com/in/…" />
          <FInput form={form} name="githubUrl" label="GitHub URL" placeholder="https://github.com/…" />
          <div className="sm:col-span-2"><Button type="submit" loading={pending} disabled={!verified} className="w-full sm:w-auto">Finish setup</Button></div>
        </form>
      </section>
    </div>
  );
}
