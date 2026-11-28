"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ActionButton } from "@/components/app/action-button";
import { respondOfferAction, offerClarificationAction } from "@/server/actions/student";

export function OfferResponse({ id }: { id: string }) {
  const [reason, setReason] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <>
      <ActionButton size="sm" variant="success" confirm="Accept this offer? The company will be notified." action={() => respondOfferAction(id, true)}>Accept offer</ActionButton>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild><Button size="sm" variant="outline">Decline</Button></DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Decline offer</DialogTitle></DialogHeader>
          <Textarea placeholder="Reason (optional, shared with the company)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <DialogFooter><Button variant="destructive" loading={pending} onClick={() => start(async () => { const r = await respondOfferAction(id, false, reason); if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.error); })}>Decline offer</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Ask the employer to clarify something about the offer before deciding. */
export function AskQuestion({ id }: { id: string }) {
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState("");
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="ghost">Ask a question</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Request clarification</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Your question goes to the hiring team. The offer stays open while you wait for an answer.</p>
        <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Is relocation support included?" aria-label="Your question" />
        <Button loading={pending} disabled={text.trim().length < 5} onClick={() => start(async () => { const r = await offerClarificationAction(id, text); if (r.ok) { toast.success(r.message); setOpen(false); setText(""); router.refresh(); } else toast.error(r.error); })}>Send question</Button>
      </DialogContent>
    </Dialog>
  );
}
