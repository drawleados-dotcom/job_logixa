"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Plus, Upload } from "lucide-react";
import { collegeStudentSchema } from "@/lib/validation/college";
import { addStudentAction, importStudentsAction } from "@/server/actions/college";
import { useActionForm, FInput, FSelect, FCheckbox } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type D = { id: string; name: string; code: string };
type C = { id: string; name: string; departmentId: string };

export function AddStudentDialog({ departments, courses }: { departments: D[]; courses: C[] }) {
  const [open, setOpen] = React.useState(false);
  const [devUrl, setDevUrl] = React.useState<string | null>(null);
  const { form, onSubmit, pending } = useActionForm(collegeStudentSchema, addStudentAction, {
    defaultValues: { sendInvite: true } as never, reset: true,
    onSuccess: (d) => { if (d.status === "linked-existing") toast.info("Existing account linked — the student must confirm."); setDevUrl(d.inviteUrl); if (!d.inviteUrl) setOpen(false); },
  });
  const dept = form.watch("departmentId");
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setDevUrl(null); }}>
      <DialogTrigger asChild><Button><Plus /> Add student</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>Add student</DialogTitle><DialogDescription>New emails get an invitation to activate their account. Existing Talentsphere students must confirm the link.</DialogDescription></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FInput form={form} name="name" label="Full name" required />
          <FInput form={form} name="email" label="Email" type="email" required />
          <FSelect form={form} name="departmentId" label="Department" placeholder="Select" options={departments.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }))} />
          <FSelect form={form} name="courseId" label="Course" placeholder="Select" disabled={!dept} options={courses.filter((c) => c.departmentId === dept).map((c) => ({ value: c.id, label: c.name }))} />
          <FInput form={form} name="rollNumber" label="Roll number" />
          <FInput form={form} name="phone" label="Phone" />
          <FInput form={form} name="enrollmentYear" label="Enrollment year" type="number" />
          <FInput form={form} name="graduationYear" label="Graduation year" type="number" />
          <FInput form={form} name="cgpa" label="CGPA" type="number" step="0.01" />
          <FInput form={form} name="activeBacklogs" label="Active backlogs" type="number" />
          <FCheckbox form={form} name="sendInvite" label="Email an invitation to activate the account" className="sm:col-span-2" />
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Add student</Button></div>
        </form>
        {devUrl && <p className="rounded-xl border border-warning/40 bg-warning/10 p-2 text-xs"><b>Dev mode (no SMTP):</b> activation link — <a href={devUrl} className="break-all text-primary underline">{devUrl}</a></p>}
      </DialogContent>
    </Dialog>
  );
}

export function ImportDialog() {
  const [open, setOpen] = React.useState(false);
  const [result, setResult] = React.useState<{ created: number; linked: number; failed: { row: number; email?: string; error: string }[] } | null>(null);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setResult(null); }}>
      <DialogTrigger asChild><Button variant="outline"><Upload /> Import CSV / Excel</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>Import students</DialogTitle>
          <DialogDescription>Columns (header row required): <code>Name, Email, Department, Roll Number, Enrollment Year, Graduation Year, CGPA, Backlogs, Phone</code>. Department may be the code (CSE) or name. Max 2000 rows.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          start(async () => { const r = await importStudentsAction(fd); if (r.ok) { setResult(r.data); toast.success(`Imported ${r.data.created} new, linked ${r.data.linked}`); router.refresh(); } else toast.error(r.error); });
        }}>
          <Input type="file" name="file" accept=".csv,.xlsx" required />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="sendInvites" defaultChecked /> Send activation emails</label>
          <Button type="submit" loading={pending}>Import</Button>
        </form>
        <a className="text-xs text-primary underline" href={`data:text/csv;charset=utf-8,${encodeURIComponent("Name,Email,Department,Roll Number,Graduation Year,CGPA,Backlogs\nJane Doe,jane@example.edu,CSE,CS101,2026,8.4,0\n")}`} download="students-template.csv">Download template</a>
        {result && (
          <div className="rounded-2xl border p-3 text-sm">
            <p><b>{result.created}</b> created · <b>{result.linked}</b> linked (pending student confirmation) · <b className={result.failed.length ? "text-destructive" : ""}>{result.failed.length}</b> failed</p>
            {result.failed.length > 0 && <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs text-destructive">{result.failed.map((f) => <li key={f.row}>Row {f.row}{f.email && ` (${f.email})`}: {f.error}</li>)}</ul>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
