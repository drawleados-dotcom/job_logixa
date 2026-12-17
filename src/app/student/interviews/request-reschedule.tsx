"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock } from "lucide-react";
import { requestRescheduleAction } from "@/server/actions/student";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { DateTimePicker } from "@/components/app/date-time-picker";
import { UNFINISHED_DATE } from "@/components/app/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

/** The candidate suggests up to three times that suit them; the employer accepts one or declines. */
export function RequestReschedule({ interviewId, current, pending: alreadyRequested }: { interviewId: string; current: string; pending?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [times, setTimes] = React.useState(["", "", ""]);
  const [reason, setReason] = React.useState("");
  const [busy, start] = React.useTransition();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (times.includes(UNFINISHED_DATE)) return toast.error("Finish the date and time, or clear it");
    const picked = times.filter(Boolean);
    if (!picked.length) return toast.error("Suggest at least one time");
    start(async () => {
      // datetime-local values are in the student's own time zone; send them as exact instants.
      const r = await requestRescheduleAction(interviewId, { times: picked.map((t) => new Date(t).toISOString()), reason });
      if (r.ok) { toast.success(r.message); setOpen(false); setTimes(["", "", ""]); setReason(""); router.refresh(); } else toast.error(r.error);
    });
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><CalendarClock /> {alreadyRequested ? "Change request" : "Request reschedule"}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request a new interview time</DialogTitle>
          <DialogDescription>Currently on {current}. Suggest up to three times that suit you. The interview stays at its current time until the employer accepts one.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3" noValidate>
          {times.map((t, i) => (
            <div key={i} className="space-y-1 text-sm font-medium">
              <span>{i === 0 ? "Preferred time" : `Option ${i + 1} (optional)`}</span>
              <DateTimePicker label={i === 0 ? "Preferred time" : `Option ${i + 1}`} min={local(new Date())} value={t}
                onChange={(v) => setTimes((all) => all.map((x, j) => (j === i ? v : x)))} />
            </div>
          ))}
          <label className="block text-sm font-medium">
            Reason
            <Textarea rows={3} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1" placeholder="e.g. I have a university exam at that time." />
          </label>
          <Button type="submit" loading={busy} className="w-full">Send request</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
