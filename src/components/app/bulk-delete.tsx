"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, X } from "lucide-react";
import { bulkDeleteAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Kind = "org" | "user" | "member";

/**
 * Super Admin delete for the admin tables. Wrap the table in <BulkSelect>, put <SelectAll> in the
 * header, <RowSelect> in each row and <BulkDeleteBar> above the table; <DeleteRowButton> deletes one.
 */
const Ctx = React.createContext<{ selected: Set<string>; toggle: (id: string) => void; setMany: (ids: string[], on: boolean) => void; clear: () => void } | null>(null);
const useSelection = () => React.useContext(Ctx)!;

export function BulkSelect({ children }: { children: React.ReactNode }) {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const value = React.useMemo(() => ({
    selected,
    toggle: (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }),
    setMany: (ids: string[], on: boolean) => setSelected((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; }),
    clear: () => setSelected(new Set()),
  }), [selected]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const box = "h-4 w-4 cursor-pointer rounded border-input accent-[hsl(var(--primary))]";

export function SelectAll({ ids }: { ids: string[] }) {
  const { selected, setMany } = useSelection();
  const ref = React.useRef<HTMLInputElement>(null);
  const count = ids.filter((id) => selected.has(id)).length;
  const all = ids.length > 0 && count === ids.length;
  React.useEffect(() => { if (ref.current) ref.current.indeterminate = count > 0 && !all; }, [count, all]);
  return <input ref={ref} type="checkbox" aria-label="Select all rows" className={box} checked={all} disabled={!ids.length} onChange={() => setMany(ids, !all)} />;
}

export function RowSelect({ id, label }: { id: string; label: string }) {
  const { selected, toggle } = useSelection();
  return <input type="checkbox" aria-label={`Select ${label}`} className={box} checked={selected.has(id)} onChange={() => toggle(id)} />;
}

export function BulkDeleteBar({ kind, noun, nounPlural = `${noun}s` }: { kind: Kind; noun: string; nounPlural?: string }) {
  const { selected, clear } = useSelection();
  const [open, setOpen] = React.useState(false);
  if (!selected.size) return null;
  const n = selected.size;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b bg-destructive/[0.04] px-6 py-3 text-sm">
      <span className="font-medium">{n} selected</span>
      <Button size="sm" variant="ghost" onClick={clear}><X className="h-3.5 w-3.5" /> Clear</Button>
      <Button size="sm" variant="destructive" className="ml-auto" onClick={() => setOpen(true)}><Trash2 className="h-3.5 w-3.5" /> Delete selected</Button>
      <DeleteDialog open={open} onOpenChange={setOpen} kind={kind} ids={[...selected]} title={`Delete ${n} ${n === 1 ? noun : nounPlural}?`} warning={WARNINGS[kind]} onDone={clear} />
    </div>
  );
}

export function DeleteRowButton({ kind, id, name }: { kind: Kind; id: string; name: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setOpen(true)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
      <DeleteDialog open={open} onOpenChange={setOpen} kind={kind} ids={[id]} title={`Delete ${name}?`} warning={WARNINGS[kind]} />
    </>
  );
}

function DeleteDialog({ open, onOpenChange, kind, ids, title, warning, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void; kind: Kind; ids: string[]; title: string; warning: string; onDone?: () => void;
}) {
  const router = useRouter();
  const [typed, setTyped] = React.useState("");
  const [pending, start] = React.useTransition();
  const inputId = React.useId();
  const ready = typed.trim() === "DELETE";

  const remove = () => start(async () => {
    const r = await bulkDeleteAction(kind, ids, typed);
    if (!r.ok) { toast.error(r.error); return; }
    const { deleted, skipped } = r.data;
    if (deleted) toast.success(`Deleted ${deleted} of ${ids.length}`);
    for (const s of skipped.slice(0, 5)) toast.warning(`Skipped ${s.name}`, { description: s.reason });
    if (skipped.length > 5) toast.warning(`${skipped.length - 5} more skipped`);
    onOpenChange(false);
    setTyped("");
    onDone?.();
    router.refresh();
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setTyped(""); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>This is permanent and can&apos;t be undone.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p className="text-muted-foreground">{warning}</p>
          <p className="text-muted-foreground">The audit log keeps a record of what you deleted.</p>
          <div className="space-y-1.5">
            <Label htmlFor={inputId}>Type <b className="font-semibold text-foreground">DELETE</b> to confirm</Label>
            <Input id={inputId} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} placeholder="DELETE"
              onKeyDown={(e) => { if (e.key === "Enter" && ready && !pending) remove(); }} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={remove} disabled={!ready} loading={pending}>Delete permanently</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const WARNINGS: Record<Kind, string> = {
  org: "Deletes the organization with its jobs and every application to them, its drives, events, documents and subscription. Team members who belong to no other organization lose their accounts. Students linked to a college are kept and unlinked.",
  user: "Deletes the accounts with everything that belongs to them: students lose their profile, resumes and applications; staff lose their memberships, notes and feedback. Super Admins, your own account and the only owner of an organization are skipped.",
  member: "Deletes these staff members' accounts, not just their membership: they lose sign-in, memberships, notes and feedback. Jobs and interviews they created stay. The only owner of an organization is skipped.",
};
