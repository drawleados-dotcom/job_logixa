"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { BottleneckRow } from "@/lib/bottlenecks";
import { INBOX_LIMITS } from "@/lib/constants";
import { escalateApprovalAction, remindAssessmentAction, remindEvaluatorsAction } from "@/server/actions/company";
import { sendMessageAction } from "@/server/actions/inbox";
import { ActionButton } from "@/components/app/action-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** The drafted update for a waiting candidate. Nothing is sent until the recruiter approves it. */
function StatusUpdate({ row, draft }: { row: BottleneckRow; draft: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [body, setBody] = React.useState(draft);
  const [pending, start] = React.useTransition();
  const send = () => start(async () => {
    const fd = new FormData();
    fd.set("body", body);
    const r = await sendMessageAction(row.id, fd);
    if (r.ok) { toast.success(`Sent to ${row.name}`); setOpen(false); router.refresh(); } else toast.error(r.error);
  });
  return (
    <Dialog open={open} onOpenChange={(o) => { if (pending) return; if (o) setBody(draft); setOpen(o); }}>
      <DialogTrigger asChild><Button size="sm" variant="outline">{row.quick!.label}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Message to {row.name}</DialogTitle>
          <DialogDescription>{row.jobTitle} · {row.stage}. Check the draft, change what you like, then approve it.</DialogDescription>
        </DialogHeader>
        <Textarea aria-label="Message" rows={10} maxLength={INBOX_LIMITS.length} value={body} onChange={(e) => setBody(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
          <Button loading={pending} disabled={!body.trim()} onClick={send}>Approve and send</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** What can be done about a waiting candidate from the report itself. */
export function QuickActions({ row, draft }: { row: BottleneckRow; draft: string | null }) {
  const q = row.quick;
  if (!q) return null;
  if (q.kind === "status-update") return <StatusUpdate row={row} draft={draft ?? ""} />;
  const action = q.kind === "remind-candidate" ? remindAssessmentAction.bind(null, row.id) : q.kind === "remind-evaluators" ? remindEvaluatorsAction.bind(null, q.interviewId!) : escalateApprovalAction.bind(null, row.id);
  const confirm = q.kind === "remind-candidate" ? `Send ${row.name} a reminder to complete the assessment?` : q.kind === "escalate" ? `Escalate ${row.name}'s approval to your HR manager and administrators?` : undefined;
  return <ActionButton size="sm" variant="outline" action={() => action()} confirm={confirm}>{q.label}</ActionButton>;
}
