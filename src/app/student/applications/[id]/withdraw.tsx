"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { withdrawAction } from "@/server/actions/student";

export function WithdrawButton({ id }: { id: string }) {
  const [reason, setReason] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" className="text-destructive">Withdraw</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Withdraw application?</DialogTitle><DialogDescription>The employer will be notified and any scheduled interviews will be cancelled. You can re-apply later if the job is still open.</DialogDescription></DialogHeader>
        <Textarea placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="destructive" loading={pending} onClick={() => start(async () => { const r = await withdrawAction(id, reason); if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.error); })}>Withdraw</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
