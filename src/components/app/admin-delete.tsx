"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * Every delete in the admin portal: says what goes and asks for the admin's own password, which the
 * server checks (confirmPassword). A wrong password keeps the dialog open.
 */
export function AdminDeleteDialog<T>({ open, onOpenChange, title, description, children, action, onDone }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: React.ReactNode; children?: React.ReactNode;
  action: (password: string) => Promise<ActionResult<T>>; onDone: (data: T, message?: string) => void;
}) {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [pending, start] = React.useTransition();
  const id = React.useId();
  const change = (o: boolean) => { if (pending) return; onOpenChange(o); setPassword(""); setError(""); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!password || pending) return;
    start(async () => {
      const r = await action(password);
      if (!r.ok) { setError(r.error); return; }
      onOpenChange(false);
      setPassword("");
      setError("");
      onDone(r.data, r.message);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle className="break-words">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            {children}
            <div className="space-y-1.5">
              <Label htmlFor={id}>Enter your admin password to confirm</Label>
              {/* Not filled in by the browser or a password manager: typing it is the point. */}
              <Input id={id} type="password" autoFocus value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} placeholder="Your password"
                autoComplete="off" data-1p-ignore data-lpignore="true" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
              {error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{error}</p>}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => change(false)} disabled={pending}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={!password} loading={pending}>Delete permanently</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** A row's or card's Delete button with that dialog. `action` is a bound server action that takes the password last. */
export function AdminDeleteButton({ title, description = "This is permanent and can't be undone.", children, action, done }: {
  title: string; description?: React.ReactNode; children?: React.ReactNode; action: (password: string) => Promise<ActionResult<unknown>>; /** The message once deleted; default: the action's own. */ done?: string;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setOpen(true)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
      <AdminDeleteDialog open={open} onOpenChange={setOpen} title={title} description={description} action={action} onDone={(_, message) => toast.success(done ?? message ?? "Deleted")}>{children}</AdminDeleteDialog>
    </>
  );
}
