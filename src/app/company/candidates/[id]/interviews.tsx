"use client";
import * as React from "react";
import { CalendarPlus, CheckCircle2 } from "lucide-react";
import { interviewSchema, rescheduleSchema, feedbackSchema } from "@/lib/validation/hiring";
import { scheduleInterviewAction, rescheduleInterviewAction, interviewStatusAction, feedbackAction, interviewOutcomeAction, declineRescheduleAction } from "@/server/actions/company";
import { toast } from "sonner";
import { currentZoneName } from "@/lib/calendar-days";
import { NativeSelect } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { useActionForm, FInput, FSelect, FTextarea, FCheckbox, Field } from "@/components/app/form";
import { ActionButton } from "@/components/app/action-button";
import { ask } from "@/components/app/confirm";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Member = { id: string; name: string; role: string };
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
export const TIMEZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "Australia/Sydney", "UTC"];
const MODES = [{ value: "ONLINE", label: "Online (video)" }, { value: "ONSITE", label: "In person (office)" }, { value: "CAMPUS", label: "Campus interview" }, { value: "PHONE", label: "Phone" }];

export function ScheduleInterview({ applicationId, candidates, team, round = "ROUND_1", label = "Schedule interview", title = "Schedule interview" }: {
  /** The candidate, or `candidates` to choose one in the form. */
  applicationId?: string; candidates?: { value: string; label: string }[]; team: Member[];
  /** The round the form starts on, e.g. the one matching the candidate's stage. */
  round?: "ASSESSMENT" | "ROUND_1" | "ROUND_2" | "HR";
  label?: string;
  title?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(interviewSchema, scheduleInterviewAction, {
    defaultValues: { applicationId: applicationId ?? "", round, mode: "ONLINE", durationMinutes: 45, panelistIds: [], timezone: currentZoneName(Intl.DateTimeFormat().resolvedOptions().timeZone) } as never,
    onSuccess: () => setOpen(false), reset: true,
  });
  const mode = form.watch("mode");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><CalendarPlus /> {label}</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { if (applicationId) form.setValue("applicationId", applicationId); onSubmit(e); }} className="grid gap-3 sm:grid-cols-2" noValidate>
          {candidates && <FSelect form={form} name="applicationId" label="Candidate" placeholder="Select a candidate" options={candidates} className="sm:col-span-2" required />}
          <FSelect form={form} name="round" label="Round" options={[{ value: "ASSESSMENT", label: "Assessment" }, { value: "ROUND_1", label: "Interview Round 1" }, { value: "ROUND_2", label: "Interview Round 2" }, { value: "HR", label: "HR Interview" }]} />
          <FInput form={form} name="scheduledAt" label="Date & time" type="datetime-local" min={local(new Date())} required />
          <FInput form={form} name="durationMinutes" label="Duration (minutes)" type="number" />
          <FSelect form={form} name="timezone" label="Time zone" options={[...new Set([form.getValues("timezone") as string, ...TIMEZONES])].filter(Boolean).map((z) => ({ value: z, label: z.replace("_", " ") }))} hint="The candidate sees the time in this zone" />
          <FSelect form={form} name="mode" label="Mode" options={MODES} />
          {mode === "ONLINE" && <FInput form={form} name="meetingLink" label="Meeting link" placeholder="https://meet…" hint="Your own Meet / Teams / Zoom link" required />}
          {(mode === "ONSITE" || mode === "CAMPUS") && <FInput form={form} name="venue" label={mode === "CAMPUS" ? "Campus venue" : "Venue"} required />}
          <p className="text-xs text-muted-foreground sm:col-span-2">Select 2+ interviewers for a panel interview. Talentsphere checks that the candidate and every interviewer are free.</p>
          <FTextarea form={form} name="instructions" label="Instructions for candidate" rows={3} className="sm:col-span-2" />
          <Field label="Interviewers" className="sm:col-span-2">
            <div className="grid gap-1 rounded-xl border p-2 sm:grid-cols-2">{team.map((m) => <label key={m.id} className="flex items-center gap-2 text-sm"><input type="checkbox" value={m.id} {...form.register("panelistIds")} />{m.name} <span className="text-xs text-muted-foreground">({m.role.toLowerCase()})</span></label>)}</div>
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
    defaultValues: { scheduledAt: local(new Date(interview.rescheduleRequestTimes?.[0] ?? interview.scheduledAt)), durationMinutes: interview.durationMinutes, meetingLink: interview.meetingLink ?? "", venue: interview.venue ?? "" } as never,
    onSuccess: () => setOpen(false),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">{interview.rescheduleRequestedAt ? "Pick another time" : "Reschedule"}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Reschedule interview</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3" noValidate>
          <FInput form={form} name="scheduledAt" label="New date & time" type="datetime-local" required />
          <FInput form={form} name="durationMinutes" label="Duration (minutes)" type="number" />
          {interview.mode === "ONLINE" && <FInput form={form} name="meetingLink" label="Meeting link" />}
          {(interview.mode === "ONSITE" || interview.mode === "CAMPUS") && <FInput form={form} name="venue" label="Venue" />}
          <FTextarea form={form} name="reason" label="Reason (shared with candidate)" rows={2} />
          <Button type="submit" loading={pending} className="w-full">Reschedule & notify</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** What this person already submitted for the interview, if anything. */
type OwnFeedback = { score: number; recommendation: string; strengths: string | null; weaknesses: string | null; comments: string | null; sharedWithCandidate: boolean };

function FeedbackForm({ interview, appId, own, onDone }: { interview: any; appId: string; own?: OwnFeedback; onDone: () => void }) {
  const { form, onSubmit, pending } = useActionForm(feedbackSchema, (v) => feedbackAction(interview.id, v, appId), {
    defaultValues: (own
      ? { score: own.score, recommendation: own.recommendation, strengths: own.strengths ?? "", weaknesses: own.weaknesses ?? "", comments: own.comments ?? "", sharedWithCandidate: own.sharedWithCandidate }
      : { score: 7, recommendation: "HIRE", sharedWithCandidate: false }) as never,
    onSuccess: onDone,
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
      <FInput form={form} name="score" label="Score (1–10)" type="number" min={1} max={10} required />
      <FSelect form={form} name="recommendation" label="Recommendation" options={[{ value: "STRONG_HIRE", label: "Strong hire" }, { value: "HIRE", label: "Hire" }, { value: "HOLD", label: "Hold" }, { value: "NO_HIRE", label: "No hire" }]} />
      <FTextarea form={form} name="strengths" label="Strengths" rows={3} />
      <FTextarea form={form} name="weaknesses" label="Concerns" rows={3} />
      <FTextarea form={form} name="comments" label="Comments" rows={3} className="sm:col-span-2" />
      <FCheckbox form={form} name="sharedWithCandidate" label="Share this feedback with the candidate" className="sm:col-span-2" />
      <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>{own ? "Save changes" : "Submit"}</Button></div>
    </form>
  );
}

/**
 * Each person gives one scorecard per interview. Once theirs is in, the button gives way to a note
 * that it's submitted, with Edit to change it. `optional`: someone else's is in and this person isn't on the panel.
 */
function Feedback({ interview, appId, own, optional }: { interview: any; appId: string; own?: OwnFeedback; optional: boolean }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {own ? (
        <span className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />Feedback submitted
          <DialogTrigger asChild><button type="button" aria-label="Edit feedback" className="rounded px-1 font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Edit</button></DialogTrigger>
        </span>
      ) : <DialogTrigger asChild><Button size="sm" variant={optional ? "outline" : undefined}>{optional ? "Add my feedback" : "Submit feedback"}</Button></DialogTrigger>}
      <DialogContent wide>
        <DialogHeader><DialogTitle>{own ? "Edit interview feedback" : "Interview feedback"}</DialogTitle></DialogHeader>
        <FeedbackForm interview={interview} appId={appId} own={own} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Outcome({ interview, appId }: { interview: any; appId: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const set = async (outcome: "PASS" | "HOLD" | "FAIL") => {
    const note = await ask({ title: `Record “${outcome.toLowerCase()}” for this round?`, input: { label: "Note for the record", multiline: true }, confirmLabel: "Record decision" });
    if (note === null) return;
    start(async () => {
      const r = await interviewOutcomeAction(interview.id, { outcome, note: note || undefined }, appId);
      if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error);
    });
  };
  return (
    <NativeSelect aria-label="Round decision" disabled={pending} value="" onChange={(e) => e.target.value && set(e.target.value as never)} className="h-8 rounded-xl border border-input bg-background px-2 text-xs">
      <option value="">{interview.outcome ? `Decision: ${interview.outcome.toLowerCase()}` : "Record decision…"}</option>
      <option value="PASS">Pass</option><option value="HOLD">Hold</option><option value="FAIL">Fail</option>
    </NativeSelect>
  );
}

/** `interview.feedback` holds only the signed-in person's own scorecard; `_count.feedback` counts everyone's. */
export function InterviewActions({ interview, appId, canRecruit, isPanelist }: { interview: any; appId: string; canRecruit: boolean; isPanelist: boolean }) {
  const started = new Date(interview.scheduledAt) <= new Date();
  return (
    <div className="flex flex-wrap gap-1">
      {canRecruit && started && !["CANCELLED", "NO_SHOW"].includes(interview.status) && <Outcome interview={interview} appId={appId} />}
      {interview.status === "SCHEDULED" && canRecruit && !started && <Reschedule interview={interview} appId={appId} />}
      {interview.status === "SCHEDULED" && canRecruit && <ActionButton size="sm" variant="outline" confirm={{ title: "Cancel this interview?", description: "The candidate will be notified.", input: { label: "Reason (shared with the candidate)", multiline: true }, confirmLabel: "Cancel interview" }} action={(reason) => interviewStatusAction(interview.id, "CANCELLED", appId, reason)}>Cancel</ActionButton>}
      {interview.status === "SCHEDULED" && canRecruit && started && <ActionButton size="sm" variant="outline" action={() => interviewStatusAction(interview.id, "COMPLETED", appId)}>Mark completed</ActionButton>}
      {interview.status === "SCHEDULED" && canRecruit && started && <ActionButton size="sm" variant="outline" action={() => interviewStatusAction(interview.id, "NO_SHOW", appId)}>No-show</ActionButton>}
      {interview.status !== "CANCELLED" && started && (canRecruit || isPanelist) && <Feedback interview={interview} appId={appId} own={interview.feedback?.[0]} optional={!isPanelist && interview._count?.feedback > 0} />}
    </div>
  );
}

/** A candidate's open request to move the interview: accept one of their times, or decline. */
export function RescheduleRequest({ interview, appId, canRecruit, format }: { interview: any; appId: string; canRecruit: boolean; format: string[] }) {
  if (!interview.rescheduleRequestedAt || interview.status !== "SCHEDULED") return null;
  const times: string[] = interview.rescheduleRequestTimes ?? [];
  return (
    <div className="mt-3 rounded-xl bg-warning/[0.08] p-3 text-sm ring-1 ring-warning/20">
      <div className="font-medium">The candidate asked to reschedule</div>
      {interview.rescheduleRequestReason && <p className="mt-0.5 text-muted-foreground">“{interview.rescheduleRequestReason}”</p>}
      <ul className="mt-2 space-y-1.5">
        {times.map((t, i) => {
          const past = new Date(t) <= new Date();
          return (
            <li key={t} className="flex flex-wrap items-center justify-between gap-2">
              <span className={past ? "text-muted-foreground line-through" : undefined}>{format[i]}</span>
              {canRecruit && !past && (
                <ActionButton size="sm" confirm={`Move the interview to ${format[i]}? The candidate and interviewers will be notified.`}
                  action={() => rescheduleInterviewAction(interview.id, { scheduledAt: t, reason: "Moved to the time you asked for" }, appId)}>Accept this time</ActionButton>
              )}
            </li>
          );
        })}
      </ul>
      {canRecruit && (
        <div className="mt-2 flex flex-wrap gap-1">
          <ActionButton size="sm" variant="outline" confirm={{ title: "Decline the request?", description: "The interview stays at its current time.", input: { label: "Message for the candidate", multiline: true }, confirmLabel: "Decline request" }}
            action={(message) => declineRescheduleAction(interview.id, appId, message)}>Decline request</ActionButton>
        </div>
      )}
    </div>
  );
}
