"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, Link2, Paperclip, X } from "lucide-react";
import type { StageMessageKind } from "@prisma/client";
import { moveStageWithMessageAction } from "@/server/actions/company";
import { FILE_RULES, INBOX_LIMITS } from "@/lib/constants";
import type { StageColumn } from "@/lib/pipeline";
import { ATTACH_REQUIRED, fillPlaceholders, messageConfigFor, type StageTemplate } from "@/lib/stage-messages";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type MoveCandidate = { id: string; name: string; jobTitle: string };

/**
 * Moving a candidate to a stage. For Shortlisted, Assessment, Interview, HR Interview and Rejected it
 * also sends the stage's message (from Templates), which the recruiter can change first; assessment
 * and interview messages need a link or a document.
 */
export function MoveStageDialog({ candidate, target, templates, companyName, onClose }: {
  candidate: MoveCandidate;
  target: StageColumn | null;
  templates: Record<StageMessageKind, StageTemplate>;
  companyName: string;
  onClose: (moved: boolean) => void;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const cfg = target && !target.custom ? messageConfigFor(target.stage) : null;
  const tpl = cfg ? templates[cfg.kind] : null;
  const vars = { candidateName: candidate.name, jobTitle: candidate.jobTitle, companyName };
  const [note, setNote] = React.useState("");
  const [send, setSend] = React.useState(true);
  const [body, setBody] = React.useState("");
  const [linkUrl, setLinkUrl] = React.useState("");
  const [linkLabel, setLinkLabel] = React.useState("");
  const [useDoc, setUseDoc] = React.useState(true);
  const [files, setFiles] = React.useState<File[]>([]);
  const fileInput = React.useRef<HTMLInputElement>(null);

  // A new target: start from its template.
  React.useEffect(() => {
    setNote(""); setSend(true); setFiles([]); setUseDoc(true);
    setBody(tpl ? fillPlaceholders(tpl.body, vars) : "");
    setLinkUrl(tpl?.linkUrl ?? "");
    setLinkLabel(tpl?.linkLabel ?? cfg?.linkLabel ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.id, candidate.id]);

  if (!target) return null;
  const sending = !!cfg && send;
  const hasDoc = !!tpl?.document && useDoc;

  function submit() {
    if (sending && !body.trim()) return toast.error("Write the message");
    if (sending && cfg!.attach && !linkUrl.trim() && !hasDoc && files.length === 0) return toast.error(ATTACH_REQUIRED);
    if (files.reduce((n, f) => n + f.size, 0) > INBOX_LIMITS.totalBytes) return toast.error("Documents can be up to 10 MB in total");
    const fd = new FormData();
    fd.set("id", candidate.id);
    fd.set("to", target!.id);
    fd.set("note", note);
    if (sending) {
      fd.set("send", "1");
      fd.set("body", body);
      if (cfg!.attach) {
        fd.set("linkUrl", linkUrl);
        fd.set("linkLabel", linkLabel);
        if (hasDoc) fd.set("useTemplateDocument", "1");
        for (const f of files) fd.append("files", f);
      }
    }
    start(async () => {
      const r = await moveStageWithMessageAction(fd);
      if (r.ok) { toast.success(r.message ?? "Stage updated"); onClose(true); router.refresh(); } else toast.error(r.error);
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !pending && onClose(false)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>Move {candidate.name} to {target.label}?</DialogTitle></DialogHeader>
        <div className="space-y-4">
          {cfg && (
            <section className="space-y-3 rounded-2xl border p-4">
              <label className="flex items-center gap-2 text-sm font-medium">
                <Checkbox checked={send} onChange={(e) => setSend(e.target.checked)} /> Send the {cfg.title.toLowerCase()} message to {candidate.name.split(" ")[0]}
              </label>
              {send && (
                <>
                  <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={7} maxLength={INBOX_LIMITS.length} aria-label="Message" />
                  {cfg.attach && (
                    <div className="space-y-3">
                      <div className="grid gap-2 sm:grid-cols-[1fr_11rem]">
                        <div className="space-y-1"><Label htmlFor="move-link">Link</Label><Input id="move-link" type="url" placeholder="https://" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} /></div>
                        <div className="space-y-1"><Label htmlFor="move-link-label">Button text</Label><Input id="move-link-label" value={linkLabel} maxLength={40} onChange={(e) => setLinkLabel(e.target.value)} placeholder={cfg.linkLabel} /></div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {tpl?.document && useDoc && (
                          <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-muted py-1.5 pl-3 pr-1.5 text-sm">
                            <FileText className="h-4 w-4 shrink-0" /><span className="truncate">{tpl.document.name}</span>
                            <button type="button" onClick={() => setUseDoc(false)} aria-label={`Don't send ${tpl.document.name}`} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-background"><X className="h-3.5 w-3.5" /></button>
                          </span>
                        )}
                        {files.map((f, i) => (
                          <span key={`${f.name}-${i}`} className="inline-flex max-w-full items-center gap-2 rounded-full bg-muted py-1.5 pl-3 pr-1.5 text-sm">
                            <FileText className="h-4 w-4 shrink-0" /><span className="truncate">{f.name}</span>
                            <button type="button" onClick={() => setFiles((xs) => xs.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-background"><X className="h-3.5 w-3.5" /></button>
                          </span>
                        ))}
                        <Button type="button" size="sm" variant="outline" onClick={() => fileInput.current?.click()}><Paperclip /> Attach document</Button>
                        <input ref={fileInput} type="file" multiple hidden accept={FILE_RULES.document.ext.join(",")}
                          onChange={(e) => { setFiles((xs) => [...xs, ...Array.from(e.target.files ?? [])].slice(0, INBOX_LIMITS.attachments - (hasDoc ? 1 : 0))); e.target.value = ""; }} />
                      </div>
                      <p className={cn("flex items-center gap-1.5 text-xs", !linkUrl.trim() && !hasDoc && !files.length ? "text-warning" : "text-muted-foreground")}>
                        <Link2 className="h-3.5 w-3.5" />{ATTACH_REQUIRED}. The link shows as a button.
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">Sent to the candidate&apos;s Inbox. <Link href="/company/templates" className="text-primary hover:underline">Edit the template</Link></p>
                </>
              )}
            </section>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="move-note">Internal note <span className="font-normal text-muted-foreground">(optional, not shown to the candidate)</span></Label>
            <Textarea id="move-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)} disabled={pending}>Cancel</Button>
          <Button variant={target.stage === "REJECTED" ? "destructive" : "default"} loading={pending} onClick={submit}>{sending ? "Move and send" : "Move"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
