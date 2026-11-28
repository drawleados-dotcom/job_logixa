"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { driveSchema } from "@/lib/validation/college";
import { createDriveAction, updateDriveAction } from "@/server/actions/college";
import { useActionForm, FInput, FTextarea, Field } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function DriveDialog({ departments, drive }: { departments: { id: string; name: string; code: string }[]; drive?: any }) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const d10 = (v?: string | null) => (v ? String(v).slice(0, 10) : "");
  const { form, onSubmit, pending } = useActionForm(driveSchema, (v) => (drive ? updateDriveAction(drive.id, v) : createDriveAction(v)), {
    defaultValues: {
      title: drive?.title ?? "", description: drive?.description ?? "", driveDate: d10(drive?.driveDate), registrationDeadline: d10(drive?.registrationDeadline), venue: drive?.venue ?? "",
      minCgpa: drive?.minCgpa ?? "", maxBacklogs: drive?.maxBacklogs ?? "", graduationYears: (drive?.graduationYears ?? []).join(", "), departmentIds: (drive?.departments ?? []).map((x: any) => x.departmentId),
    } as never,
    onSuccess: (r) => { setOpen(false); if (!drive && r?.id) router.push(`/college/drives/${r.id}`); },
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{drive ? <Button variant="outline"><Pencil /> Edit</Button> : <Button><Plus /> New drive</Button>}</DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>{drive ? "Edit drive" : "New placement drive"}</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FInput form={form} name="title" label="Title" required className="sm:col-span-2" />
          <FTextarea form={form} name="description" label="Description" rows={3} className="sm:col-span-2" />
          <FInput form={form} name="driveDate" label="Drive date" type="date" required />
          <FInput form={form} name="registrationDeadline" label="Registration deadline" type="date" />
          <FInput form={form} name="venue" label="Venue" />
          <FInput form={form} name="graduationYears" label="Eligible batches" placeholder="2026" />
          <FInput form={form} name="minCgpa" label="Minimum CGPA" type="number" step="0.1" />
          <FInput form={form} name="maxBacklogs" label="Max active backlogs" type="number" />
          <Field label="Eligible departments (none = all)" className="sm:col-span-2">
            <div className="grid gap-1 rounded-md border p-2 sm:grid-cols-3">{departments.map((d) => <label key={d.id} className="flex items-center gap-2 text-sm"><input type="checkbox" value={d.id} {...form.register("departmentIds")} />{d.code}</label>)}</div>
          </Field>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Save</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
