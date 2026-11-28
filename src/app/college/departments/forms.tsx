"use client";
import * as React from "react";
import { Pencil, Plus } from "lucide-react";
import { departmentSchema, courseSchema, academicYearSchema } from "@/lib/validation/college";
import { upsertDepartmentAction, upsertCourseAction, addAcademicYearAction } from "@/server/actions/college";
import { useActionForm, FInput, FCheckbox } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function DepartmentDialog({ dept }: { dept?: { id: string; name: string; code: string; headName: string | null; headEmail: string | null } }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(departmentSchema, upsertDepartmentAction, { defaultValues: { id: dept?.id ?? "", name: dept?.name ?? "", code: dept?.code ?? "", headName: dept?.headName ?? "", headEmail: dept?.headEmail ?? "" } as never, onSuccess: () => setOpen(false) });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{dept ? <Button size="sm" variant="ghost"><Pencil /> Edit</Button> : <Button><Plus /> Add department</Button>}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{dept ? "Edit" : "Add"} department</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <FInput form={form} name="name" label="Name" required />
          <FInput form={form} name="code" label="Code" required placeholder="CSE" />
          <FInput form={form} name="headName" label="Department head" />
          <FInput form={form} name="headEmail" label="Head's email" type="email" />
          <Button type="submit" loading={pending} className="w-full">Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CourseDialog({ departmentId }: { departmentId: string }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(courseSchema, upsertCourseAction, { defaultValues: { departmentId, durationYears: 4 } as never, onSuccess: () => setOpen(false), reset: true });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><button className="w-fit text-xs text-primary hover:underline">+ Add course</button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add course</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { form.setValue("departmentId", departmentId); onSubmit(e); }} className="space-y-3" noValidate>
          <FInput form={form} name="name" label="Course name" required placeholder="B.E. Computer Science" />
          <FInput form={form} name="degree" label="Degree" required placeholder="B.E." />
          <FInput form={form} name="durationYears" label="Duration (years)" type="number" />
          <Button type="submit" loading={pending} className="w-full">Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AcademicYearForm() {
  const { form, onSubmit, pending } = useActionForm(academicYearSchema, addAcademicYearAction, { reset: true });
  return (
    <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-5 sm:items-end" noValidate>
      <FInput form={form} name="label" label="Label" placeholder="2026-27" />
      <FInput form={form} name="startDate" label="Start" type="date" />
      <FInput form={form} name="endDate" label="End" type="date" />
      <FCheckbox form={form} name="isCurrent" label="Current year" />
      <Button type="submit" loading={pending}>Add year</Button>
    </form>
  );
}
