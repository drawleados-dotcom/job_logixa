"use client";
import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Controller } from "react-hook-form";
import { useActionForm, Field, FInput, FSelect, FTextarea } from "@/components/app/form";
import { BranchSelect } from "@/components/app/branch-select";
import { PlaceInput, type PlaceOption } from "@/components/app/place-input";
import { personalSchema, academicSchema } from "@/lib/validation/student";
import { updatePersonalAction, updateAcademicAction } from "@/server/actions/student";
import { codingLink } from "@/lib/profile-links";
import { withCleared } from "@/lib/form-values";
import { formatDate } from "@/lib/utils";
import { useCloseDialog, useGuided } from "./edit-dialog";

export type College = { id: string; name: string; city: string | null; state: string | null; country: string | null; universityAffiliation: string | null };
const d10 = (v?: string | null) => (v ? v.slice(0, 10) : "");
const s = (v: unknown) => (v == null ? "" : String(v));

// Emptied fields are sent as "", so the server clears them.
const savePersonal = (values: object) => updatePersonalAction(withCleared(values));
const saveAcademic = (values: object) => updateAcademicAction(withCleared(values));

function Actions({ pending, label = "Save", className = "sm:col-span-2" }: { pending: boolean; label?: string; className?: string }) {
  const close = useCloseDialog();
  const guided = useGuided();
  return (
    <div className={`flex justify-end gap-2 ${className}`}>
      {!guided && <Button type="button" variant="outline" onClick={close}>Cancel</Button>}
      <Button type="submit" loading={pending}>{guided ? "Save & continue" : label}</Button>
    </div>
  );
}

/**
 * Which fields to show. In the "Complete your profile" popup only those empty when it opened (all of them
 * if none was), plus any with an error; everywhere else, every field. Hidden ones are still sent as saved.
 */
function useAsked(values: Record<string, unknown>, errors: Record<string, unknown>) {
  const guided = useGuided();
  const [empty] = React.useState(() => Object.keys(values).filter((k) => s(values[k]).trim() === ""));
  return (name: string) => !guided || !empty.length || empty.includes(name) || !!errors[name];
}

/** Name, headline, about, date of birth, gender and address. Mobile and email change in Settings. */
export function PersonalForm({ p }: { p: any }) {
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(personalSchema, savePersonal, {
    defaultValues: { name: s(p.name), headline: s(p.headline), bio: s(p.bio), dateOfBirth: d10(p.dateOfBirth), gender: s(p.gender), addressLine: s(p.addressLine), city: s(p.city), state: s(p.state), pincode: s(p.pincode), country: s(p.country) } as never,
    onSuccess: close,
  });
  const ask = useAsked({ name: p.name, headline: p.headline, bio: p.bio, dateOfBirth: p.dateOfBirth, gender: p.gender, addressLine: p.addressLine, city: p.city, state: p.state, pincode: p.pincode, country: p.country }, form.formState.errors);
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      {ask("name") && <FInput form={form} name="name" label="Full name" autoComplete="name" required />}
      {ask("headline") && <FInput form={form} name="headline" label="Headline" required className={ask("name") ? undefined : "sm:col-span-2"} placeholder="e.g. Final-year CSE student · Front-end developer" />}
      {ask("bio") && <FTextarea form={form} name="bio" label="About me" required rows={4} className="sm:col-span-2" placeholder="A few lines about what you do and what you're looking for" />}
      {ask("dateOfBirth") && <FInput form={form} name="dateOfBirth" label="Date of birth" type="date" required />}
      {ask("gender") && <FSelect form={form} name="gender" label="Gender" required placeholder="Select" options={["Female", "Male", "Non-binary", "Other", "Prefer not to say"].map((v) => ({ value: v, label: v }))} />}
      {ask("addressLine") && <FInput form={form} name="addressLine" label="Address" required className="sm:col-span-2" autoComplete="street-address" />}
      {ask("city") && <Field label="City" required>
        <Controller control={form.control} name={"city" as never} render={({ field }) => (
          <PlaceInput kind="city" value={(field.value as string) ?? ""} onChange={field.onChange} autoComplete="address-level2" aria-label="City" placeholder="Start typing your city"
            onPick={(c) => { field.onChange(c.name); if (c.state) form.setValue("state" as never, c.state as never); form.setValue("country" as never, c.country as never); }} />
        )} />
      </Field>}
      {ask("state") && <FInput form={form} name="state" label="State" required autoComplete="address-level1" />}
      {ask("pincode") && <FInput form={form} name="pincode" label="PIN code" required autoComplete="postal-code" inputMode="numeric" />}
      {ask("country") && <FInput form={form} name="country" label="Country" required autoComplete="country-name" />}
      <p className="text-xs text-muted-foreground sm:col-span-2">Fields marked * are needed for a complete profile. Your mobile number and email are changed and verified in <Link href="/student/settings" className="text-primary hover:underline">Settings</Link>.</p>
      <Actions pending={pending} />
    </form>
  );
}

/** GitHub, HackerRank, LeetCode, LinkedIn, Facebook and a portfolio. */
export function LinksForm({ p }: { p: any }) {
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(personalSchema, savePersonal, {
    defaultValues: {
      githubUrl: s(p.githubUrl), hackerrankUrl: s(codingLink(p.codingProfiles, "HackerRank")), leetcodeUrl: s(codingLink(p.codingProfiles, "LeetCode")),
      linkedinUrl: s(p.linkedinUrl), facebookUrl: s(p.facebookUrl), websiteUrl: s(p.websiteUrl),
    } as never,
    onSuccess: close,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="githubUrl" label="GitHub" type="url" placeholder="https://github.com/your-name" />
      <FInput form={form} name="hackerrankUrl" label="HackerRank" type="url" placeholder="https://www.hackerrank.com/profile/your-name" />
      <FInput form={form} name="leetcodeUrl" label="LeetCode" type="url" placeholder="https://leetcode.com/u/your-name" />
      <FInput form={form} name="linkedinUrl" label="LinkedIn" required type="url" placeholder="https://linkedin.com/in/your-name" />
      <FInput form={form} name="facebookUrl" label="Facebook" type="url" placeholder="https://facebook.com/your-name" />
      <FInput form={form} name="websiteUrl" label="Portfolio" type="url" placeholder="https://your-site.com" />
      <Actions pending={pending} />
    </form>
  );
}

/** Institution, degree, branch, CGPA, graduation year and backlogs; locked parts are managed by a verifying college. */
/**
 * Institution, degree, branch, CGPA, graduation year and backlogs, plus 10th / 12th scores (a
 * percentage or a CGPA). University, college city, department, course and roll number are not
 * asked here: they are kept as saved (the college manages department and course).
 */
export function AcademicForm({ p, colleges, degrees, branches }: { p: any; colleges: College[]; degrees: string[]; branches: Record<string, string[]> }) {
  const close = useCloseDialog();
  const { form, onSubmit, pending } = useActionForm(academicSchema, saveAcademic, {
    defaultValues: { collegeId: s(p.collegeId), collegeName: s(p.collegeName), collegeCity: s(p.collegeCity), university: s(p.university), degree: s(p.degree), branch: s(p.branch), departmentId: s(p.departmentId), courseId: s(p.courseId), rollNumber: s(p.rollNumber), enrollmentYear: s(p.enrollmentYear), graduationYear: s(p.graduationYear), cgpa: s(p.cgpa), percentage10: s(p.percentage10), percentage12: s(p.percentage12), activeBacklogs: s(p.activeBacklogs) } as never,
    onSuccess: close,
  });
  const collegeId = form.watch("collegeId");
  const locked = p.collegeLinkStatus === "VERIFIED" && collegeId === p.collegeId;
  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  const ask = useAsked({ institution: p.collegeId ?? p.collegeName, degree: p.degree, branch: p.branch, cgpa: p.cgpa, graduationYear: p.graduationYear, percentage10: p.percentage10, percentage12: p.percentage12 },
    { ...errors, institution: errors.collegeId ?? errors.collegeName });
  const guided = useGuided();

  // Logixa partner colleges first, then colleges worldwide, or a name typed by hand.
  const partners: PlaceOption[] = React.useMemo(
    () => colleges.map((c) => ({ id: c.id, name: c.name, city: c.city, state: c.state, country: c.country ?? "India", cc: "", label: c.name, badge: "On Logixa" })),
    [colleges],
  );
  const [institution, setInstitution] = React.useState(() => colleges.find((c) => c.id === p.collegeId)?.name ?? s(p.collegeName));
  const set = (name: string, value: string) => form.setValue(name as never, value as never, { shouldDirty: true });
  /** A different institution: its department, course, roll number, city and university no longer apply. */
  function chooseCollege(id: string, name: string, place = "", university = "") {
    set("collegeId", id);
    set("collegeName", id ? "" : name);
    const same = id ? id === s(p.collegeId) : !p.collegeId && name === s(p.collegeName);
    set("departmentId", same ? s(p.departmentId) : "");
    set("courseId", same ? s(p.courseId) : "");
    set("rollNumber", same ? s(p.rollNumber) : "");
    set("collegeCity", same ? s(p.collegeCity) : place);
    set("university", same ? s(p.university) : university);
  }
  function pick(o: PlaceOption) {
    setInstitution(o.name);
    const partner = o.id ? colleges.find((c) => c.id === o.id) : null;
    const university = partner?.universityAffiliation ?? (!o.id && /universit|vidyapeeth|vishwavidyalaya/i.test(o.name) ? o.name : "");
    chooseCollege(o.id ?? "", o.name, [o.city, o.state, o.country].filter(Boolean).join(", "), university);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-6" noValidate>
      {(!guided || locked) && <div className="flex flex-wrap items-center gap-2 text-sm sm:col-span-6">
        College link: <Badge variant={p.collegeLinkStatus === "VERIFIED" ? "success" : p.collegeLinkStatus === "PENDING" ? "warning" : "secondary"}>{p.collegeLinkStatus.toLowerCase()}</Badge>
        {locked && <span className="text-muted-foreground">Degree, branch, CGPA, graduation year and backlogs are managed by your college.</span>}
      </div>}
      {ask("institution") && <Field label="Institution" required className="sm:col-span-6" error={errors.collegeName?.message ?? errors.collegeId?.message} hint="Search colleges worldwide by name or city. Not listed? Type its full name.">
        <PlaceInput kind="college" value={institution} onChange={(text) => { setInstitution(text); chooseCollege("", text); }} onPick={pick} extra={partners}
          placeholder="e.g. PSG College of Technology" aria-label="Institution" invalid={!!(errors.collegeName || errors.collegeId)} />
      </Field>}
      {p.academicVerifiedAt && <div className="text-sm text-success sm:col-span-6">Academic record verified by your college on {formatDate(p.academicVerifiedAt)}.</div>}
      {(ask("degree") || ask("branch")) && <FSelect form={form} name="degree" label="Degree" required placeholder="Select" disabled={locked} className="sm:col-span-3" options={[...new Set([...degrees, ...(p.degree ? [p.degree] : [])])].map((d) => ({ value: d, label: d }))} />}
      {(ask("branch") || ask("degree")) && <BranchSelect form={form} branches={branches} saved={p} disabled={locked} className="sm:col-span-3" />}
      {ask("cgpa") && <FInput form={form} name="cgpa" label="CGPA (out of 10)" required type="number" step="0.01" min={0} max={10} disabled={locked} className="sm:col-span-2" />}
      {ask("graduationYear") && <FInput form={form} name="graduationYear" label="Graduation year" required type="number" disabled={locked} className="sm:col-span-2" />}
      <FInput form={form} name="activeBacklogs" label="Active backlogs" type="number" min={0} disabled={locked} className="sm:col-span-2" />
      {ask("percentage10") && <FInput form={form} name="percentage10" label="10th (% or CGPA)" required type="number" step="0.01" min={0} max={100} placeholder="e.g. 92 or 9.2" className="sm:col-span-3" />}
      {ask("percentage12") && <FInput form={form} name="percentage12" label="12th / diploma (% or CGPA)" required type="number" step="0.01" min={0} max={100} placeholder="e.g. 85 or 8.5" className="sm:col-span-3" />}
      <Actions pending={pending} className="sm:col-span-6" />
    </form>
  );
}
