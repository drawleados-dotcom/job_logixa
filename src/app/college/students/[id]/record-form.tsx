"use client";
import { collegeStudentUpdateSchema } from "@/lib/validation/college";
import { updateCollegeStudentAction } from "@/server/actions/college";
import { useActionForm, FInput, FSelect, FCheckbox } from "@/components/app/form";
import { Button } from "@/components/ui/button";

export function StudentRecordForm({ id, departments, courses, values }: { id: string; departments: { id: string; name: string; code: string }[]; courses: { id: string; name: string; departmentId: string }[]; values: any }) {
  const s = (v: unknown) => (v == null ? "" : String(v));
  const { form, onSubmit, pending } = useActionForm(collegeStudentUpdateSchema, (v) => updateCollegeStudentAction(id, v), {
    defaultValues: { departmentId: s(values.departmentId), courseId: s(values.courseId), rollNumber: s(values.rollNumber), enrollmentYear: s(values.enrollmentYear), graduationYear: s(values.graduationYear), cgpa: s(values.cgpa), activeBacklogs: s(values.activeBacklogs), placementEligible: values.placementEligible, placementStatus: values.placementStatus } as never,
  });
  const dept = form.watch("departmentId");
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3" noValidate>
      <FSelect form={form} name="departmentId" label="Department" placeholder="None" options={departments.map((d) => ({ value: d.id, label: d.code }))} />
      <FSelect form={form} name="courseId" label="Course" placeholder="None" options={courses.filter((c) => c.departmentId === dept).map((c) => ({ value: c.id, label: c.name }))} />
      <FInput form={form} name="rollNumber" label="Roll number" />
      <FInput form={form} name="enrollmentYear" label="Enrollment year" type="number" />
      <FInput form={form} name="graduationYear" label="Graduation year" type="number" />
      <FInput form={form} name="cgpa" label="CGPA" type="number" step="0.01" />
      <FInput form={form} name="activeBacklogs" label="Active backlogs" type="number" />
      <FSelect form={form} name="placementStatus" label="Placement status" options={[{ value: "UNPLACED", label: "Unplaced" }, { value: "PLACED", label: "Placed" }, { value: "OPTED_OUT", label: "Opted out" }]} />
      <FCheckbox form={form} name="placementEligible" label="Eligible for placements" className="self-end" />
      <div className="sm:col-span-3"><Button type="submit" loading={pending}>Save record</Button></div>
    </form>
  );
}
