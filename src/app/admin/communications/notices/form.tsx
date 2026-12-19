"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { settingAction } from "@/server/actions/admin";
import { fillNotice, NOTICES, type NoticeId } from "@/lib/notices";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SAMPLE = { drive: "Graduate Hiring Drive", company: "Nimbus Software", job: "Frontend Engineer", organization: "Nimbus Software", date: "12 Jan 2027", deadline: "Register by 05 Jan 2027." };

export function NoticeForm({ id, title, body, defaults, readOnly }: { id: NoticeId; title: string; body: string; defaults: { title: string; body: string }; readOnly?: boolean }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [v, setV] = React.useState({ title, body });
  const { keys, placeholders } = NOTICES[id];
  const changed = v.title !== title || v.body !== body;
  const save = () => start(async () => {
    for (const [key, value, was] of [[keys[0], v.title, title], [keys[1], v.body, body]] as const) {
      if (value === was) continue;
      const r = await settingAction(key, value);
      if (!r.ok) { toast.error(r.error); return; }
    }
    toast.success("Notice saved"); router.refresh();
  });
  return (
    <fieldset disabled={readOnly || pending} className="space-y-3">
      <div className="space-y-1"><Label htmlFor={`${id}-title`}>Title</Label><Input id={`${id}-title`} maxLength={500} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor={`${id}-body`}>Message</Label><Textarea id={`${id}-body`} rows={3} maxLength={500} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} /></div>
      <p className="text-xs text-muted-foreground">You can use {placeholders.map((p, i) => <React.Fragment key={p}>{i > 0 && ", "}<code className="rounded bg-muted px-1 py-0.5">{`{${p}}`}</code></React.Fragment>)}</p>
      <div className="rounded-2xl bg-muted/70 p-3"><div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Example</div><div className="mt-1 break-words text-sm font-medium">{fillNotice(v.title, SAMPLE)}</div><p className="whitespace-pre-line break-words text-xs text-muted-foreground">{fillNotice(v.body, SAMPLE)}</p></div>
      {readOnly ? <p className="text-xs text-muted-foreground">Only a Super Admin can change the wording.</p> : (
        <div className="flex gap-2">
          <Button type="button" size="sm" loading={pending} disabled={!changed} onClick={save}>Save</Button>
          {(v.title !== defaults.title || v.body !== defaults.body) && <Button type="button" size="sm" variant="ghost" onClick={() => setV(defaults)}>Use the original wording</Button>}
        </div>
      )}
    </fieldset>
  );
}
