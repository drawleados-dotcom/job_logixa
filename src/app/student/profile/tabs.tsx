"use client";
import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useActionForm, FInput, FSelect, FTextarea, Field } from "@/components/app/form";
import { SectionEditor } from "@/components/forms/section-editor";
import { personalSchema, academicSchema, preferencesSchema, educationSchema, experienceSchema, certificationSchema, achievementSchema } from "@/lib/validation/student";
import { updatePersonalAction, updateAcademicAction, updatePreferencesAction } from "@/server/actions/student";
import { formatDate } from "@/lib/utils";
import { SkillsEditor, CodingProfilesEditor } from "./skills";
import { DocumentsPanel } from "./documents";

type College = { id: string; name: string; departments: { id: string; name: string; code: string; courses: { id: string; name: string }[] }[] };
const d10 = (v?: string | null) => (v ? v.slice(0, 10) : "");
const s = (v: unknown) => (v == null ? "" : String(v));

function Personal({ p }: { p: any }) {
  const { form, onSubmit, pending } = useActionForm(personalSchema, updatePersonalAction, {
    defaultValues: { headline: s(p.headline), bio: s(p.bio), dateOfBirth: d10(p.dateOfBirth), gender: s(p.gender), addressLine: s(p.addressLine), city: s(p.city), state: s(p.state), pincode: s(p.pincode), country: s(p.country), linkedinUrl: s(p.linkedinUrl), githubUrl: s(p.githubUrl), websiteUrl: s(p.websiteUrl) } as never,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="headline" label="Headline" className="sm:col-span-2" />
      <FTextarea form={form} name="bio" label="About me" rows={4} className="sm:col-span-2" />
      <Field label="Mobile number" hint="Change and verify it in Settings">
        <div className="flex h-10 items-center gap-2 rounded-md border bg-muted/40 px-3 text-sm">{p.userPhone ?? "Not added"} {p.userPhone && (p.phoneVerified ? <Badge variant="success">verified</Badge> : <Badge variant="warning">not verified</Badge>)}</div>
      </Field>
      <FInput form={form} name="dateOfBirth" label="Date of birth" type="date" />
      <FSelect form={form} name="gender" label="Gender" placeholder="Prefer not to say" options={["Female", "Male", "Non-binary", "Other"].map((v) => ({ value: v, label: v }))} />
      <FInput form={form} name="addressLine" label="Address" className="sm:col-span-2" />
      <FInput form={form} name="city" label="City" />
      <FInput form={form} name="state" label="State" />
      <FInput form={form} name="pincode" label="PIN code" />
      <FInput form={form} name="country" label="Country" />
      <FInput form={form} name="linkedinUrl" label="LinkedIn" placeholder="https://linkedin.com/in/…" />
      <FInput form={form} name="githubUrl" label="GitHub" placeholder="https://github.com/…" />
      <FInput form={form} name="websiteUrl" label="Website" placeholder="https://" />
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>Save personal details</Button></div>
    </form>
  );
}

function Academic({ p, colleges, degrees, branches }: { p: any; colleges: College[]; degrees: string[]; branches: string[] }) {
  const { form, onSubmit, pending } = useActionForm(academicSchema, updateAcademicAction, {
    defaultValues: { collegeId: s(p.collegeId), collegeName: s(p.collegeName), degree: s(p.degree), branch: s(p.branch), departmentId: s(p.departmentId), courseId: s(p.courseId), rollNumber: s(p.rollNumber), enrollmentYear: s(p.enrollmentYear), graduationYear: s(p.graduationYear), cgpa: s(p.cgpa), percentage10: s(p.percentage10), percentage12: s(p.percentage12), activeBacklogs: s(p.activeBacklogs) } as never,
  });
  const collegeId = form.watch("collegeId");
  const deptId = form.watch("departmentId");
  const depts = colleges.find((c) => c.id === collegeId)?.departments ?? [];
  const courses = depts.find((d) => d.id === deptId)?.courses ?? [];
  const locked = p.collegeLinkStatus === "VERIFIED" && collegeId === p.collegeId;
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="flex items-center gap-2 sm:col-span-2 text-sm">
        College link: <Badge variant={p.collegeLinkStatus === "VERIFIED" ? "success" : p.collegeLinkStatus === "PENDING" ? "warning" : "secondary"}>{p.collegeLinkStatus.toLowerCase()}</Badge>
        {locked && <span className="text-muted-foreground">Department, roll number, CGPA and backlogs are managed by your college.</span>}
      </div>
      <FSelect form={form} name="collegeId" label="College" placeholder="Not on Logixa / none" options={colleges.map((c) => ({ value: c.id, label: c.name }))} />
      {!collegeId && <FInput form={form} name="collegeName" label="College / university name" />}
      {p.academicVerifiedAt && <div className="sm:col-span-2 text-sm text-success">Academic record verified by your college on {formatDate(p.academicVerifiedAt)}.</div>}
      <FSelect form={form} name="degree" label="Degree / course" placeholder="Select" disabled={locked} options={[...new Set([...degrees, ...(p.degree ? [p.degree] : [])])].map((d) => ({ value: d, label: d }))} />
      <FSelect form={form} name="branch" label="Branch / specialization" placeholder="Select" disabled={locked} options={[...new Set([...branches, ...(p.branch ? [p.branch] : [])])].map((b) => ({ value: b, label: b }))} />
      <FSelect form={form} name="departmentId" label="Department" placeholder="Select" disabled={!collegeId || locked} options={depts.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }))} />
      <FSelect form={form} name="courseId" label="Course" placeholder="Select" disabled={!deptId || locked} options={courses.map((c) => ({ value: c.id, label: c.name }))} />
      <FInput form={form} name="rollNumber" label="Roll number" disabled={locked} />
      <FInput form={form} name="enrollmentYear" label="Enrollment year" type="number" />
      <FInput form={form} name="graduationYear" label="Graduation year" type="number" disabled={locked} />
      <FInput form={form} name="cgpa" label="CGPA" type="number" step="0.01" disabled={locked} />
      <FInput form={form} name="activeBacklogs" label="Active backlogs" type="number" disabled={locked} />
      <FInput form={form} name="percentage10" label="10th %" type="number" step="0.01" />
      <FInput form={form} name="percentage12" label="12th %" type="number" step="0.01" />
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>Save academic details</Button></div>
    </form>
  );
}

function Preferences({ p }: { p: any }) {
  const { form, onSubmit, pending } = useActionForm(preferencesSchema, updatePreferencesAction, {
    defaultValues: { preferredRoles: p.preferredRoles.join(", "), preferredLocations: p.preferredLocations.join(", "), preferredWorkModes: p.preferredWorkModes, expectedSalaryMin: s(p.expectedSalaryMin), expectedSalaryMax: s(p.expectedSalaryMax), totalExperienceYears: s(p.totalExperienceYears), availability: s(p.availability), availableFrom: d10(p.availableFrom) } as never,
  });
  const availability = form.watch("availability");
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FInput form={form} name="preferredRoles" label="Preferred job roles" className="sm:col-span-2" />
      <FInput form={form} name="preferredLocations" label="Preferred locations" className="sm:col-span-2" />
      <Field label="Work modes" className="sm:col-span-2">
        <div className="flex gap-4">{(["REMOTE", "HYBRID", "ONSITE"] as const).map((m) => <label key={m} className="flex items-center gap-2 text-sm"><input type="checkbox" value={m} {...form.register("preferredWorkModes")} className="h-4 w-4" />{m.toLowerCase()}</label>)}</div>
      </Field>
      <FInput form={form} name="expectedSalaryMin" label="Expected salary – min (₹/yr)" type="number" />
      <FInput form={form} name="expectedSalaryMax" label="Expected salary – max (₹/yr)" type="number" />
      <FInput form={form} name="totalExperienceYears" label="Total experience (years)" type="number" step="0.5" />
      <FSelect form={form} name="availability" label="Availability to join" placeholder="Select" options={[{ value: "IMMEDIATE", label: "Immediately" }, { value: "AFTER_GRADUATION", label: "After graduation" }, { value: "NOTICE_PERIOD", label: "After notice period" }, { value: "FROM_DATE", label: "From a date" }]} />
      {availability === "FROM_DATE" && <FInput form={form} name="availableFrom" label="Available from" type="date" />}
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>Save preferences</Button></div>
    </form>
  );
}

export function ProfileTabs({ profile: p, colleges, initialTab, degrees, branches, documents }: { profile: any; colleges: College[]; initialTab: string; degrees: string[]; branches: string[]; documents: any[] }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Tabs defaultValue={initialTab} onValueChange={(t) => router.replace(`${pathname}?tab=${t}`, { scroll: false })}>
      <TabsList>
        <TabsTrigger value="personal">Personal</TabsTrigger>
        <TabsTrigger value="academic">Academic</TabsTrigger>
        <TabsTrigger value="skills">Skills</TabsTrigger>
        <TabsTrigger value="preferences">Preferences</TabsTrigger>
        <TabsTrigger value="education">Education</TabsTrigger>
        <TabsTrigger value="experience">Experience</TabsTrigger>
        <TabsTrigger value="certifications">Certifications</TabsTrigger>
        <TabsTrigger value="achievements">Achievements</TabsTrigger>
        <TabsTrigger value="documents">Documents</TabsTrigger>
      </TabsList>
      <Card className="mt-4"><CardContent className="pt-5">
        <TabsContent value="personal" className="mt-0"><Personal p={p} /></TabsContent>
        <TabsContent value="academic" className="mt-0"><Academic p={p} colleges={colleges} degrees={degrees} branches={branches} /></TabsContent>
        <TabsContent value="skills" className="mt-0 space-y-8">
          <section><h3 className="mb-1 font-semibold">Technical skills & tools</h3><p className="mb-3 text-sm text-muted-foreground">Rate your proficiency honestly — recruiters filter and match on these.</p><SkillsEditor skills={p.skillDetails} legacy={p.skills} /></section>
          <section><h3 className="mb-1 font-semibold">Coding profiles</h3><CodingProfilesEditor profiles={p.codingProfiles} /></section>
        </TabsContent>
        <TabsContent value="preferences" className="mt-0"><Preferences p={p} /></TabsContent>
        <TabsContent value="documents" className="mt-0"><DocumentsPanel docs={documents} /></TabsContent>
        <TabsContent value="education" className="mt-0">
          <SectionEditor kind="education" label="Education" items={p.educations} schema={educationSchema}
            fields={[{ name: "institution", label: "Institution", required: true, full: true }, { name: "degree", label: "Degree", required: true }, { name: "fieldOfStudy", label: "Field of study" }, { name: "startYear", label: "Start year", type: "number" }, { name: "endYear", label: "End year", type: "number" }, { name: "grade", label: "Grade / CGPA" }]}
            render={(e) => ({ title: `${e.degree}${e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}`, subtitle: `${e.institution} · ${[e.startYear, e.endYear].filter(Boolean).join("–")}${e.grade ? ` · ${e.grade}` : ""}` })} />
        </TabsContent>
        <TabsContent value="experience" className="mt-0">
          <SectionEditor kind="experience" label="Experience" items={p.experiences} schema={experienceSchema}
            fields={[{ name: "title", label: "Title", required: true }, { name: "company", label: "Company", required: true }, { name: "location", label: "Location" }, { name: "startDate", label: "Start date", type: "date" }, { name: "endDate", label: "End date", type: "date" }, { name: "current", label: "I currently work here", type: "checkbox" }, { name: "description", label: "Description", type: "textarea" }]}
            render={(e) => ({ title: `${e.title} · ${e.company}`, subtitle: `${formatDate(e.startDate, "MMM yyyy")} – ${e.current ? "Present" : formatDate(e.endDate, "MMM yyyy")}${e.location ? ` · ${e.location}` : ""}`, body: e.description })} />
        </TabsContent>
        <TabsContent value="certifications" className="mt-0">
          <SectionEditor kind="certification" label="Certification" items={p.certifications} schema={certificationSchema}
            fields={[{ name: "name", label: "Name", required: true, full: true }, { name: "issuer", label: "Issuer" }, { name: "issuedOn", label: "Issued on", type: "date" }, { name: "credentialUrl", label: "Credential URL", type: "url", full: true }]}
            render={(c) => ({ title: c.name, subtitle: [c.issuer, c.issuedOn && formatDate(c.issuedOn, "MMM yyyy")].filter(Boolean).join(" · "), extra: c.credentialUrl && <a href={c.credentialUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View credential</a> })} />
        </TabsContent>
        <TabsContent value="achievements" className="mt-0">
          <SectionEditor kind="achievement" label="Achievement" items={p.achievements} schema={achievementSchema}
            fields={[{ name: "title", label: "Title", required: true, full: true }, { name: "date", label: "Date", type: "date" }, { name: "description", label: "Description", type: "textarea" }]}
            render={(a) => ({ title: a.title, subtitle: a.date && formatDate(a.date), body: a.description })} />
        </TabsContent>
      </CardContent></Card>
    </Tabs>
  );
}
