"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, Paperclip, Pencil, X } from "lucide-react";
import type { StageMessageKind } from "@prisma/client";
import { resetStageTemplateAction, saveStageTemplateAction } from "@/server/actions/company";
import { FILE_RULES, INBOX_LIMITS } from "@/lib/constants";
import { ATTACH_REQUIRED, PLACEHOLDERS, messageConfig, type StageTemplate } from "@/lib/stage-messages";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** Edit one stage message: the text, and for assessment / interview messages a link and/or a document. */
export function StageMessageDialog({ template }: { template: StageTemplate }) {
  const cfg = messageConfig(template.kind as StageMessageKind);
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, start] = React.useTransition();
  const [body, setBody] = React.useState(template.body);
  const [linkUrl, setLinkUrl] = React.useState(template.linkUrl ?? "");
  const [linkLabel, setLinkLabel] = React.useState(template.linkLabel ?? cfg.linkLabel);
  const [keepDoc, setKeepDoc] = React.useState(true);
  const [file, setFile] = React.useState<File | null>(null);
  const fileInput = React.useRef<HTMLInputElement>(null);
  const textarea = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setBody(template.body); setLinkUrl(template.linkUrl ?? ""); setLinkLabel(template.linkLabel ?? cfg.linkLabel); setKeepDoc(true); setFile(null);
  }, [open, template, cfg.linkLabel]);

  const doc = template.document && keepDoc ? template.document : null;

  function insert(p: string) {
    const el = textarea.current;
    const token = `{{${p}}}`;
    if (!el) return setBody((b) => b + token);
    const [a, b] = [el.selectionStart, el.selectionEnd];
    setBody((v) => v.slice(0, a) + token + v.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + token.length, a + token.length); });
  }

  function save() {
    if (!body.trim()) return toast.error("Write the message");
    if (cfg.attach && !linkUrl.trim() && !doc && !file) return toast.error(ATTACH_REQUIRED);
    const fd = new FormData();
    fd.set("kind", cfg.kind);
    fd.set("body", body);
    if (cfg.attach) {
      fd.set("linkUrl", linkUrl);
      fd.set("linkLabel", linkLabel);
      if (template.document && !keepDoc) fd.set("removeDocument", "1");
      if (file) fd.set("file", file);
    }
    start(async () => {
      const r = await saveStageTemplateAction(fd);
      if (r.ok) { toast.success("Message template saved"); setOpen(false); router.refresh(); } else toast.error(r.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><Pencil /> {template.saved ? "Edit" : "Customise"}</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{cfg.title} message</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={`body-${cfg.kind}`}>Message</Label>
            <Textarea id={`body-${cfg.kind}`} ref={textarea} value={body} onChange={(e) => setBody(e.target.value)} rows={9} maxLength={INBOX_LIMITS.length} />
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              Insert: {PLACEHOLDERS.map((p) => <button key={p} type="button" onClick={() => insert(p)} className="rounded-full bg-muted px-2 py-0.5 font-mono text-foreground hover:bg-secondary">{`{{${p}}}`}</button>)}
            </div>
          </div>
          {cfg.attach && (
            <div className="space-y-3 rounded-2xl border p-4">
              <p className="text-sm font-medium">Link and document <span className="font-normal text-muted-foreground">— add at least one</span></p>
              <div className="grid gap-2 sm:grid-cols-[1fr_11rem]">
                <div className="space-y-1"><Label htmlFor={`link-${cfg.kind}`}>Link</Label><Input id={`link-${cfg.kind}`} type="url" placeholder="https://" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} /></div>
                <div className="space-y-1"><Label htmlFor={`label-${cfg.kind}`}>Button text</Label><Input id={`label-${cfg.kind}`} value={linkLabel} maxLength={40} onChange={(e) => setLinkLabel(e.target.value)} placeholder={cfg.linkLabel} /></div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(file || doc) && (
                  <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-muted py-1.5 pl-3 pr-1.5 text-sm">
                    <FileText className="h-4 w-4 shrink-0" /><span className="truncate">{file?.name ?? doc!.name}</span>
                    <button type="button" aria-label="Remove the document" onClick={() => (file ? setFile(null) : setKeepDoc(false))} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-background"><X className="h-3.5 w-3.5" /></button>
                  </span>
                )}
                <Button type="button" size="sm" variant="outline" onClick={() => fileInput.current?.click()}><Paperclip /> {file || doc ? "Replace document" : "Attach document"}</Button>
                <input ref={fileInput} type="file" hidden accept={FILE_RULES.document.ext.join(",")} onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
              </div>
              <p className="text-xs text-muted-foreground">The link shows with the message, in the candidate&apos;s My applications. Recruiters can change both when they send it.</p>
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {template.saved ? (
            <Button type="button" variant="ghost" disabled={pending} onClick={() => start(async () => {
              const r = await resetStageTemplateAction(cfg.kind);
              if (r.ok) { toast.success("Back to the default message"); setOpen(false); router.refresh(); } else toast.error(r.error);
            })}>Use the default</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button type="button" onClick={save} loading={pending}>Save</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
