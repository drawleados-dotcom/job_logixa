"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import type { TaskStatus } from "@prisma/client";
import { TASK_PRIORITIES, taskSchema } from "@/lib/validation/task";
import { createTaskAction, reassignTaskAction, setTaskStatusAction } from "@/server/actions/company";
import { FInput, FSelect, FTextarea, useActionForm } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { humanize } from "@/lib/utils";

type Option = { value: string; label: string };

export function AssignTask({ team, candidates }: { team: Option[]; candidates: Option[] }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(taskSchema, createTaskAction, {
    defaultValues: { title: "", description: "", priority: "MEDIUM", dueAt: "", assigneeId: "", applicationId: "" } as never, reset: true, onSuccess: () => setOpen(false),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus /> Assign new task</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>Assign new task</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FInput form={form} name="title" label="Task" placeholder="Review shortlisted candidates" className="sm:col-span-2" required />
          <FSelect form={form} name="assigneeId" label="Assign to" placeholder="Select a team member" options={team} required />
          <FSelect form={form} name="priority" label="Priority" options={TASK_PRIORITIES.map((v) => ({ value: v, label: humanize(v) }))} />
          <FInput form={form} name="dueAt" label="Deadline" type="datetime-local" required />
          <FSelect form={form} name="applicationId" label="Candidate (optional)" placeholder="None" options={candidates} />
          <FTextarea form={form} name="description" label="Details" rows={3} className="sm:col-span-2" />
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Assign task</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function useChange() {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const run = (action: () => ReturnType<typeof setTaskStatusAction>) => start(async () => {
    const r = await action();
    if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error);
  });
  return { pending, run };
}

export function TaskStatusSelect({ id, status, disabled }: { id: string; status: TaskStatus; disabled?: boolean }) {
  const { pending, run } = useChange();
  return (
    <NativeSelect aria-label="Task status" className="h-9 w-36" disabled={disabled || pending} value={status} onChange={(e) => { const v = e.target.value as TaskStatus; run(() => setTaskStatusAction(id, v)); }}>
      <option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="COMPLETED">Completed</option>
    </NativeSelect>
  );
}

export function TaskAssignee({ id, value, team }: { id: string; value: string | null; team: Option[] }) {
  const { pending, run } = useChange();
  return (
    <NativeSelect aria-label="Assigned to" className="h-9 w-40" disabled={pending} value={value ?? ""} onChange={(e) => { const v = e.target.value; if (v) run(() => reassignTaskAction(id, v)); }}>
      {!team.some((t) => t.value === value) && <option value="">Unassigned</option>}
      {team.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
    </NativeSelect>
  );
}
