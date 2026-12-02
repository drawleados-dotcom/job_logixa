"use client";
import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Controller } from "react-hook-form";
import { useActionForm, Field, FInput, FSelect, FTextarea } from "@/components/app/form";
import { PlaceInput } from "@/components/app/place-input";
import { personalSchema, academicSchema } from "@/lib/validation/student";
import { updatePersonalAction, updateAcademicAction } from "@/server/actions/student";
import { formatDate } from "@/lib/utils";
import { useCloseDialog } from "./edit-dialog";

export type College = { id: string; name: string; departments: { id: string; name: string; code: string; courses: { id: string; name: string }[] }[] };
const d10 = (v?: string | null) => (v ? v.slice(0, 10) : "");
const s = (v: unknown) => (v == null ? "" : String(v));

function Actions({ pending, label = "Save" }: { pending: boolean; label?: string }) {
  const close = useCloseDialog();
  return (
    <div className="flex justify-end gap-2 sm:col-span-2">
      <Button type="button" variant="outline" onClick={close}>Cancel</Button>
      <Button type="submit" loading={pending}>{label}</Button>
    </div>
  );
}

/** Name, headline, about, date of birth, gender and address. Mobile and email change in Settings. */
export function PersonalForm({ p }: { p: any }) {
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(personalSchema, updatePersonalAction, {
    defaultValues: { name: s(p.name), headline: s(p.headline), bio: s(p.bio), dateOfBirth: d10(p.dateOfBirth), gender: s(p.gender), addressLine: s(p.addressLine), city: s(p.city), state: s(p.state), pincode: s(p.pincode), country: s(p.country) } as never,
    onSuccess: close,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="name" label="Full name" autoComplete="name" />
      <FInput form={form} name="headline" label="Headline" placeholder="e.g. Final-year CSE student · Front-end developer" />
      <FTextarea form={form} name="bio" label="About me" rows={4} className="sm:col-span-2" placeholder="A few lines about what you do and what you're looking for" />
      <FInput form={form} name="dateOfBirth" label="Date of birth" type="date" />
      <FSelect form={form} name="gender" label="Gender" placeholder="Prefer not to say" options={["Female", "Male", "Non-binary", "Other"].map((v) => ({ value: v, label: v }))} />
      <FInput form={form} name="addressLine" label="Address" className="sm:col-span-2" autoComplete="street-address" />
      <Field label="City">
        <Controller control={form.control} name={"city" as never} render={({ field }) => (
          <PlaceInput kind="city" value={(field.value as string) ?? ""} onChange={field.onChange} autoComplete="address-level2" aria-label="City" placeholder="Start typing your city"
            onPick={(c) => { field.onChange(c.name); if (c.state) form.setValue("state" as never, c.state as never); form.setValue("country" as never, c.country as never); }} />
        )} />
      </Field>
      <FInput form={form} name="state" label="State" autoComplete="address-level1" />
      <FInput form={form} name="pincode" label="PIN code" autoComplete="postal-code" inputMode="numeric" />
      <FInput form={form} name="country" label="Country" autoComplete="country-name" />
      <p className="text-xs text-muted-foreground sm:col-span-2">Your mobile number and email are changed and verified in <Link href="/student/settings" className="text-primary hover:underline">Settings</Link>.</p>
      <Actions pending={pending} />
    </form>
  );
}

/** LinkedIn, GitHub and a personal website or portfolio. */
export function LinksForm({ p }: { p: any }) {
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(personalSchema, updatePersonalAction, {
    defaultValues: { linkedinUrl: s(p.linkedinUrl), githubUrl: s(p.githubUrl), websiteUrl: s(p.websiteUrl) } as never,
    onSuccess: close,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FInput form={form} name="linkedinUrl" label="LinkedIn" type="url" placeholder="https://linkedin.com/in/your-name" />
      <FInput form={form} name="githubUrl" label="GitHub" type="url" placeholder="https://github.com/your-name" />
      <FInput form={form} name="websiteUrl" label="Website or portfolio" type="url" placeholder="https://" />
      <Actions pending={pending} />
    </form>
  );
}

/** Institution, degree, branch, CGPA, graduation year and backlogs; locked parts are managed by a verifying college. */
export function AcademicForm({ p, colleges, degrees, branches }: { p: any; colleges: College[]; degrees: string[]; branches: string[] }) {
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(academicSchema, updateAcademicAction, {
    defaultValues: { collegeId: s(p.collegeId), collegeName: s(p.collegeName), collegeCity: s(p.collegeCity), university: s(p.university), degree: s(p.degree), branch: s(p.branch), departmentId: s(p.departmentId), courseId: s(p.courseId), rollNumber: s(p.rollNumber), enrollmentYear: s(p.enrollmentYear), graduationYear: s(p.graduationYear), cgpa: s(p.cgpa), percentage10: s(p.percentage10), percentage12: s(p.percentage12), activeBacklogs: s(p.activeBacklogs) } as never,
    onSuccess: close,
  });
  const collegeId = form.watch("collegeId");
  const deptId = form.watch("departmentId");
  const depts = colleges.find((c) => c.id === collegeId)?.departments ?? [];
  const courses = depts.find((d) => d.id === deptId)?.courses ?? [];
  const locked = p.collegeLinkStatus === "VERIFIED" && collegeId === p.collegeId;
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="flex flex-wrap items-center gap-2 text-sm sm:col-span-2">
        College link: <Badge variant={p.collegeLinkStatus === "VERIFIED" ? "success" : p.collegeLinkStatus === "PENDING" ? "warning" : "secondary"}>{p.collegeLinkStatus.toLowerCase()}</Badge>
        {locked && <span className="text-muted-foreground">Department, roll number, CGPA and backlogs are managed by your college.</span>}
      </div>
      <FSelect form={form} name="collegeId" label="College / university" placeholder="Not on Logixa / none" options={colleges.map((c) => ({ value: c.id, label: c.name }))} />
      {!collegeId && (
        <Field label="College / institution name" hint="Search colleges worldwide, or type the full name">
          <Controller control={form.control} name={"collegeName" as never} render={({ field }) => (
            <PlaceInput kind="college" value={(field.value as string) ?? ""} onChange={field.onChange} aria-label="College or institution name" placeholder="e.g. PSG College of Technology"
              onPick={(c) => { field.onChange(c.name); const place = [c.city, c.state, c.country].filter(Boolean).join(", "); if (place) form.setValue("collegeCity" as never, place as never); }} />
          )} />
        </Field>
      )}
      <Field label="University" hint="The university your college is affiliated to">
        <Controller control={form.control} name={"university" as never} render={({ field }) => (
          <PlaceInput kind="university" value={(field.value as string) ?? ""} onChange={field.onChange} aria-label="University" placeholder="e.g. Anna University" />
        )} />
      </Field>
      <Field label="College location">
        <Controller control={form.control} name={"collegeCity" as never} render={({ field }) => (
          <PlaceInput kind="city" value={(field.value as string) ?? ""} onChange={field.onChange} onPick={(c) => field.onChange(c.label)} aria-label="College location" placeholder="e.g. Coimbatore" />
        )} />
      </Field>
      {p.academicVerifiedAt && <div className="text-sm text-success sm:col-span-2">Academic record verified by your college on {formatDate(p.academicVerifiedAt)}.</div>}
      <FSelect form={form} name="degree" label="Degree / course" placeholder="Select" disabled={locked} options={[...new Set([...degrees, ...(p.degree ? [p.degree] : [])])].map((d) => ({ value: d, label: d }))} />
      <FSelect form={form} name="branch" label="Branch / specialization" placeholder="Select" disabled={locked} options={[...new Set([...branches, ...(p.branch ? [p.branch] : [])])].map((b) => ({ value: b, label: b }))} />
      <FSelect form={form} name="departmentId" label="Department" placeholder="Select" disabled={!collegeId || locked} options={depts.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }))} />
      <FSelect form={form} name="courseId" label="Course" placeholder="Select" disabled={!deptId || locked} options={courses.map((c) => ({ value: c.id, label: c.name }))} />
      <FInput form={form} name="rollNumber" label="Roll number" disabled={locked} />
      <FInput form={form} name="enrollmentYear" label="Year joined" type="number" />
      <FInput form={form} name="graduationYear" label="Graduation year" type="number" disabled={locked} />
      <FInput form={form} name="cgpa" label="CGPA (out of 10)" type="number" step="0.01" disabled={locked} />
      <FInput form={form} name="activeBacklogs" label="Active backlogs" type="number" disabled={locked} />
      <FInput form={form} name="percentage10" label="10th %" type="number" step="0.01" />
      <FInput form={form} name="percentage12" label="12th % (or diploma)" type="number" step="0.01" />
      <Actions pending={pending} />
    </form>
  );
}
