"use client";
import * as React from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { resetPermissionsAction, savePermissionsAction } from "@/server/actions/admin";
import { ACTIONS, PRINCIPAL_LABEL, SCOPES, type Grants, type Principal, type Scope } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { askConfirm } from "@/components/app/confirm";

const PRINCIPALS = Object.keys(PRINCIPAL_LABEL) as Principal[];
const SCOPE_SHORT: Record<Scope, string> = { own: "Own", org: "Org", oversight: "Oversight", override: "Override" };
type Cell = "" | "allow" | Scope;

const toCell = (v: Scope | true | undefined): Cell => (v === true ? "allow" : v ?? "");
const fromCell = (c: Cell): Scope | true | undefined => (c === "allow" ? true : c || undefined);

/** Edit button at the top right of a permission card: opens the card's grants for every role. */
export function EditPermissions({ capKey, label, grants, edited }: { capKey: string; label: string; grants: Grants; edited: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<Grants>(grants);
  const [pending, start] = React.useTransition();

  const onOpenChange = (o: boolean) => { if (o) setDraft(grants); setOpen(o); };
  const set = (p: Principal, a: (typeof ACTIONS)[number], c: Cell) =>
    setDraft((d) => {
      const g = { ...d[p] };
      const v = fromCell(c);
      if (v === undefined) delete g[a]; else g[a] = v;
      const next = { ...d };
      if (Object.keys(g).length) next[p] = g; else delete next[p];
      return next;
    });

  const done = (r: { ok: boolean; message?: string; error?: string }) => {
    if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.error);
  };
  const save = () => start(async () => done(await savePermissionsAction(capKey, draft)));
  const reset = async () => {
    if (!(await askConfirm({ title: `Reset "${label}" to its default permissions?`, description: "Your changes to this area are discarded. This is recorded in the audit log." }))) return;
    start(async () => done(await resetPermissionsAction(capKey)));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" aria-label={`Edit permissions: ${label}`}><Pencil />Edit</Button>
      </DialogTrigger>
      <DialogContent wide className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Edit permissions: {label}</DialogTitle>
          <DialogDescription>Choose what each role may do here. Every change is recorded in the audit log.</DialogDescription>
        </DialogHeader>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 pr-3 font-medium">Role</th>{ACTIONS.map((a) => <th key={a} className="px-1 py-1 font-medium capitalize">{a}</th>)}</tr></thead>
            <tbody>
              {PRINCIPALS.map((p) => (
                <tr key={p} className="border-t">
                  <td className="py-1.5 pr-3 font-medium">{PRINCIPAL_LABEL[p]}</td>
                  {ACTIONS.map((a) => (
                    <td key={a} className="px-1 py-1.5">
                      <NativeSelect className="h-9 min-w-[7rem] text-xs" aria-label={`${PRINCIPAL_LABEL[p]}: ${a}`} value={toCell(draft[p]?.[a])} disabled={pending} onChange={(e) => set(p, a, e.target.value as Cell)}>
                        <option value="">No access</option>
                        <option value="allow">Allowed</option>
                        {SCOPES.map((s) => <option key={s} value={s}>{SCOPE_SHORT[s]}</option>)}
                      </NativeSelect>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DialogFooter className="sm:justify-between">
          <div>{edited && <Button variant="ghost" disabled={pending} onClick={reset}>Reset to default</Button>}</div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={pending} onClick={save}>Save changes</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
