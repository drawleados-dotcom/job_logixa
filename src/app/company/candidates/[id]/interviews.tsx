"use client";
import * as React from "react";
import { CalendarPlus } from "lucide-react";
import { interviewSchema, rescheduleSchema, feedbackSchema } from "@/lib/validation/hiring";
import { scheduleInterviewAction, rescheduleInterviewAction, interviewStatusAction, feedbackAction } from "@/server/actions/company";
import { useActionForm, FInput, FSelect, FTextarea, FCheckbox, Field } from "@/components/app/form";
import { ActionButton } from "@/components/app/action-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Member = { id: string; name: string; role: string };
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function ScheduleInterview({ applicationId, team }: { applicationId: string; team: Member[] }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(interviewSchema, scheduleInterviewAction, {
    defaultValues: { applicationId, round: "ROUND_1", mode: "ONLINE", durationMinutes: 45, panelistIds: [] } as never,
    onSuccess: () => setOpen(false), reset: true,
  });
  const mode = form.watch("mode");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><CalendarPlus /> Schedule interview</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>Schedule interview</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { form.setValue("applicationId", applicationId); onSubmit(e); }} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FSelect form={form} name="round" label="Round" options={[{ value: "ASSESSMENT", label: "Assessment" }, { value: "ROUND_1", label: "Interview Round 1" }, { value: "ROUND_2", label: "Interview Round 2" }, { value: "HR", label: "HR Interview" }]} />
          <FInput form={form} name="scheduledAt" label="Date & time" type="datetime-local" min={local(new Date())} required />
          <FInput form={form} name="durationMinutes" label="Duration (minutes)" type="number" />
          <FSelect form={form} name="mode" label="Mode" options={[{ value: "ONLINE", label: "Online" }, { value: "ONSITE", label: "On-site" }, { value: "PHONE", label: "Phone" }]} />
          {mode === "ONLINE" && <FInput form={form} name="meetingLink" label="Meeting link" placeholder="https://meet…" className="sm:col-span-2" required />}
          {mode === "ONSITE" && <FInput form={form} name="venue" label="Venue" className="sm:col-span-2" required />}
          <FTextarea form={form} name="instructions" label="Instructions for candidate" rows={3} className="sm:col-span-2" />
          <Field label="Interviewers" className="sm:col-span-2">
            <div className="grid gap-1 rounded-md border p-2 sm:grid-cols-2">{team.map((m) => <label key={m.id} className="flex items-center gap-2 text-sm"><input type="checkbox" value={m.id} {...form.register("panelistIds")} />{m.name} <span className="text-xs text-muted-foreground">({m.role.toLowerCase()})</span></label>)}</div>
          </Field>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Schedule & notify</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Reschedule({ interview, appId }: { interview: any; appId: string }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(rescheduleSchema, (v) => rescheduleInterviewAction(interview.id, v, appId), {
    defaultValues: { scheduledAt: local(new Date(interview.scheduledAt)), durationMinutes: interview.durationMinutes, meetingLink: interview.meetingLink ?? "", venue: interview.venue ?? "" } as never,
    onSuccess: () => setOpen(false),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">Reschedule</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Reschedule interview</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <FInput form={form} name="scheduledAt" label="New date & time" type="datetime-local" required />
          <FInput form={form} name="durationMinutes" label="Duration (minutes)" type="number" />
          {interview.mode === "ONLINE" && <FInput form={form} name="meetingLink" label="Meeting link" />}
          {interview.mode === "ONSITE" && <FInput form={form} name="venue" label="Venue" />}
          <FTextarea form={form} name="reason" label="Reason (shared with candidate)" rows={2} />
          <Button type="submit" loading={pending} className="w-full">Reschedule & notify</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Feedback({ interview, appId }: { interview: any; appId: string }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(feedbackSchema, (v) => feedbackAction(interview.id, v, appId), {
    defaultValues: { score: 7, recommendation: "HIRE", sharedWithCandidate: false } as never, onSuccess: () => setOpen(false),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm">Submit feedback</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>Interview feedback</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FInput form={form} name="score" label="Score (1–10)" type="number" min={1} max={10} required />
          <FSelect form={form} name="recommendation" label="Recommendation" options={[{ value: "STRONG_HIRE", label: "Strong hire" }, { value: "HIRE", label: "Hire" }, { value: "HOLD", label: "Hold" }, { value: "NO_HIRE", label: "No hire" }]} />
          <FTextarea form={form} name="strengths" label="Strengths" rows={3} />
          <FTextarea form={form} name="weaknesses" label="Concerns" rows={3} />
          <FTextarea form={form} name="comments" label="Comments" rows={3} className="sm:col-span-2" />
          <FCheckbox form={form} name="sharedWithCandidate" label="Share this feedback with the candidate" className="sm:col-span-2" />
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Submit</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InterviewActions({ interview, appId, canRecruit, isPanelist }: { interview: any; appId: string; canRecruit: boolean; isPanelist: boolean }) {
  const started = new Date(interview.scheduledAt) <= new Date();
  return (
    <div className="flex flex-wrap gap-1">
      {interview.status === "SCHEDULED" && canRecruit && !started && <Reschedule interview={interview} appId={appId} />}
      {interview.status === "SCHEDULED" && canRecruit && <ActionButton size="sm" variant="outline" confirm="Cancel this interview? The candidate will be notified." action={() => interviewStatusAction(interview.id, "CANCELLED", appId)}>Cancel</ActionButton>}
      {interview.status === "SCHEDULED" && canRecruit && started && <ActionButton size="sm" variant="outline" action={() => interviewStatusAction(interview.id, "NO_SHOW", appId)}>No-show</ActionButton>}
      {interview.status !== "CANCELLED" && started && (canRecruit || isPanelist) && <Feedback interview={interview} appId={appId} />}
    </div>
  );
}
