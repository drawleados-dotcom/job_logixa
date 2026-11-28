"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { addNoteAction, deleteNoteAction } from "@/server/actions/company";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { timeAgo } from "@/lib/utils";

export function NotesPanel({ appId, notes }: { appId: string; notes: { id: string; body: string; author: string; createdAt: string; mine: boolean }[] }) {
  const [body, setBody] = React.useState("");
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <div className="space-y-3">
      <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Private note for your team…" />
      <Button size="sm" disabled={!body.trim()} loading={pending} onClick={() => start(async () => { const r = await addNoteAction(appId, body); if (r.ok) { setBody(""); router.refresh(); } else toast.error(r.error); })}>Add note</Button>
      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id} className="rounded-md bg-muted/50 p-2 text-sm">
            <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{n.author} · {timeAgo(n.createdAt)}</span>
              {n.mine && <button aria-label="Delete note" onClick={() => start(async () => { const r = await deleteNoteAction(n.id, appId); if (r.ok) router.refresh(); else toast.error(r.error); })}><Trash2 className="h-3 w-3" /></button>}
            </div>
            <p className="whitespace-pre-line">{n.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
