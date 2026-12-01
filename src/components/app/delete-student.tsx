"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { deleteStudentAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/**
 * Admin "Delete" for a student account: a dialog that says what goes with it and asks for the
 * student's email before the permanent delete (the server checks the email too).
 */
export function DeleteStudentButton({ userId, name, email, applications, placed }: {
  userId: string; name: string; email: string; applications?: number; placed?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [pending, start] = React.useTransition();
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  const remove = () => start(async () => {
    const r = await deleteStudentAction(userId, typed);
    if (r.ok) { toast.success(`${name}'s account was deleted`); setOpen(false); router.refresh(); } else toast.error(r.error);
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setTyped(""); }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}&apos;s account?</DialogTitle>
          <DialogDescription>This permanently deletes the student and can&apos;t be undone.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>Profile, resumes, documents and portfolio</li>
            <li>
              {applications === undefined ? "All applications" : applications === 1 ? "1 application" : `${applications} applications`}
              {" "}with their interviews and offers. Employers stop seeing them in their pipelines.
            </li>
            <li>Campus drive, event and internship records{placed ? ", so the college's placement reports no longer count this placement" : ""}</li>
            <li>Notifications, messages and sign-in access</li>
          </ul>
          <p className="text-muted-foreground">The audit log keeps a record that you deleted this account.</p>
          <div className="space-y-1.5">
            <Label htmlFor={`confirm-${userId}`}>Type <b className="select-all break-all font-medium text-foreground">{email}</b> to confirm</Label>
            <Input id={`confirm-${userId}`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} placeholder={email}
              onKeyDown={(e) => { if (e.key === "Enter" && matches && !pending) remove(); }} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={remove} disabled={!matches} loading={pending}>Delete permanently</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
