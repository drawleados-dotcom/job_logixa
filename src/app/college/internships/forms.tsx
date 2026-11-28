"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Plus, Share2 } from "lucide-react";
import { internshipManualSchema } from "@/lib/validation/college";
import { manualInternshipAction, shareInternshipAction } from "@/server/actions/college";
import { useActionForm, FInput, FSelect } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function ShareButton({ jobId, shared }: { jobId: string; shared: boolean }) {
  const [note, setNote] = React.useState("");
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <div className="flex gap-2">
      <Input placeholder="Note to students (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <Button size="sm" loading={pending} onClick={() => start(async () => { const r = await shareInternshipAction(jobId, note || undefined); if (r.ok) { toast.success(`Shared with ${r.data.notified} eligible student(s)`); router.refresh(); } else toast.error(r.error); })}><Share2 /> {shared ? "Share again" : "Share"}</Button>
    </div>
  );
}

export function ManualInternshipDialog({ students }: { students: { id: string; label: string }[] }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(internshipManualSchema, manualInternshipAction, { onSuccess: () => setOpen(false), reset: true });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus /> Record internship</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>Record an internship</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FSelect form={form} name="studentId" label="Student" placeholder="Select" options={students.map((s) => ({ value: s.id, label: s.label }))} className="sm:col-span-2" />
          <FInput form={form} name="companyName" label="Company" required />
          <FInput form={form} name="title" label="Role" required />
          <FInput form={form} name="startDate" label="Start" type="date" />
          <FInput form={form} name="endDate" label="End" type="date" />
          <FInput form={form} name="mentorName" label="Mentor" />
          <FInput form={form} name="mentorEmail" label="Mentor email" type="email" />
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Save</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
