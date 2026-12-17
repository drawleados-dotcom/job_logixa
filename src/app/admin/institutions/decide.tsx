"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { institutionDecisionAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PlaceInput, type PlaceOption } from "@/components/app/place-input";

type Action = "approve" | "replace" | "reject";

/**
 * Approve a typed college or university name (as typed, or under the right spelling), replace it with
 * a listed name, or reject it with a reason the students see.
 */
export function DecideButtons({ id, name, kind, students, reviewed, partners = [] }: { id: string; name: string; kind: "COLLEGE" | "UNIVERSITY"; students: number; reviewed: boolean; partners?: PlaceOption[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState<Action | null>(null);
  const [text, setText] = React.useState("");
  const [pending, start] = React.useTransition();
  const label = kind === "COLLEGE" ? "college" : "university";
  const who = students === 1 ? "1 student" : `${students} students`;

  const show = (a: Action) => { setText(a === "approve" ? name : ""); setOpen(a); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!open) return;
    start(async () => {
      const r = await institutionDecisionAction(id, open === "reject" ? { action: open, note: text } : { action: open, name: text });
      if (r.ok) { toast.success(`${r.message}: ${r.data.students === 1 ? "1 student" : `${r.data.students} students`} updated`); setOpen(null); router.refresh(); } else toast.error(r.error);
    });
  };

  const copy: Record<Action, { title: string; description: string; field: string; submit: string }> = {
    approve: { title: `Approve this ${label} name`, description: `It joins the list, so students can pick it. Correct the spelling first if needed: the ${who} who typed it get the corrected name.`, field: `Official ${label} name`, submit: "Approve" },
    replace: { title: `Replace with a listed ${label}`, description: `For a typo or another name of a listed ${label}. The ${who} who typed "${name}" get the listed name, and later students who type it do too.`, field: `Listed ${label}`, submit: "Replace" },
    reject: { title: `Reject this ${label} name`, description: `The ${who} who typed "${name}" are asked to choose their ${label} again, with your reason.`, field: "Reason (the students see it)", submit: "Reject" },
  };
  const c = open && copy[open];

  return (
    <>
      <div className="flex justify-end gap-1">
        <Button size="sm" variant={reviewed ? "outline" : "default"} disabled={pending} onClick={() => show("approve")}>Approve</Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => show("replace")}>Fix</Button>
        <Button size="sm" variant="ghost" className="text-destructive" disabled={pending} onClick={() => show("reject")}>Reject</Button>
      </div>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          {c && (
            <form onSubmit={submit} className="space-y-4">
              <DialogHeader>
                <DialogTitle>{c.title}</DialogTitle>
                <DialogDescription>{c.description}</DialogDescription>
              </DialogHeader>
              <div className="space-y-1.5">
                <Label htmlFor={`decide-${id}`}>{c.field}</Label>
                {open === "approve" && <Input id={`decide-${id}`} value={text} onChange={(e) => setText(e.target.value)} required maxLength={200} />}
                {open === "replace" && <PlaceInput id={`decide-${id}`} kind={kind === "COLLEGE" ? "college" : "university"} value={text} onChange={setText} onPick={(p) => setText(p.name)} extra={partners} placeholder={`Search ${label}s`} aria-label={`Listed ${label}`} />}
                {open === "reject" && <Textarea id={`decide-${id}`} value={text} onChange={(e) => setText(e.target.value)} required maxLength={300} placeholder={`e.g. Not a real ${label}. Choose yours from the list.`} />}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(null)}>Cancel</Button>
                <Button type="submit" variant={open === "reject" ? "destructive" : "default"} loading={pending} disabled={!text.trim()}>{c.submit}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
