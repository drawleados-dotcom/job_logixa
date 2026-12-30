"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, Paperclip, SendHorizontal, X } from "lucide-react";
import { sendMessageAction } from "@/server/actions/inbox";
import { Button } from "@/components/ui/button";
import { FILE_RULES, INBOX_LIMITS } from "@/lib/constants";
import { cn, fileSize } from "@/lib/utils";

/** Message box with documents. Enter sends; Shift+Enter starts a new line. */
export function InboxComposer({ applicationId, placeholder }: { applicationId: string; placeholder: string }) {
  const router = useRouter();
  const [body, setBody] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  const [pending, start] = React.useTransition();
  const input = React.useRef<HTMLInputElement>(null);
  const empty = !body.trim() && files.length === 0;

  function add(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)];
    if (next.length > INBOX_LIMITS.attachments) toast.error(`Attach up to ${INBOX_LIMITS.attachments} documents to a message`);
    setFiles(next.slice(0, INBOX_LIMITS.attachments));
    if (input.current) input.current.value = "";
  }

  function send() {
    if (empty || pending) return;
    if (files.reduce((n, f) => n + f.size, 0) > INBOX_LIMITS.totalBytes) {
      toast.error("Documents can be up to 10 MB in total per message");
      return;
    }
    const fd = new FormData();
    fd.set("body", body);
    for (const f of files) fd.append("files", f);
    start(async () => {
      const r = await sendMessageAction(applicationId, fd);
      if (!r.ok) { toast.error(r.error); return; }
      setBody("");
      setFiles([]);
      router.refresh();
    });
  }

  return (
    <div className="border-t bg-card p-3 sm:p-4">
      {files.length > 0 && (
        <ul aria-label="Documents to send" className="mb-2 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted py-1 pl-3 pr-1 text-xs">
              <FileText aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{f.name}</span>
              <span className="shrink-0 text-muted-foreground">{fileSize(f.size)}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-background">
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <input ref={input} type="file" multiple hidden accept={FILE_RULES.document.ext.join(",")} onChange={(e) => add(e.target.files)} />
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={files.length >= INBOX_LIMITS.attachments}
          aria-label="Attach documents"
          title="Attach documents"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground ring-1 ring-border transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
        >
          <Paperclip className="h-[18px] w-[18px]" />
        </button>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          rows={Math.min(6, Math.max(1, body.split("\n").length))}
          maxLength={INBOX_LIMITS.length}
          placeholder={placeholder}
          aria-label="Message"
          className="min-h-11 min-w-0 flex-1 resize-none rounded-3xl border border-input bg-card px-4 py-2.5 text-sm leading-6 outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/80 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15"
        />
        <Button onClick={send} disabled={empty} loading={pending} className="h-11 shrink-0 rounded-full px-5">
          <SendHorizontal /> <span className="hidden sm:inline">Send</span>
        </Button>
      </div>
      <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
        PDF, Word, PowerPoint, PNG or JPG · up to {INBOX_LIMITS.attachments} documents, 10 MB in total · Shift+Enter for a new line
      </p>
    </div>
  );
}

/** Keeps the newest message in view: scrolls to the end when the conversation grows. */
export function ThreadScroll({ count, className, children }: { count: number; className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);
  return <div ref={ref} className={cn("overflow-y-auto", className)}>{children}</div>;
}

/**
 * Picks up new messages while the conversation is open (every `seconds`, when the tab is visible).
 * `now`: refresh once right away, so the sidebar's unread badge drops after opening an unread conversation.
 */
export function AutoRefresh({ seconds, now }: { seconds: number; now?: boolean }) {
  const router = useRouter();
  React.useEffect(() => { if (now) router.refresh(); }, [now, router]);
  React.useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000);
    return () => clearInterval(t);
  }, [seconds, router]);
  return null;
}
