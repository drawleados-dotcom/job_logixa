"use client";
import * as React from "react";
import { Download, ExternalLink, Eye, FileText, FileUp, Loader2, PenLine } from "lucide-react";
import type { ActionResult } from "@/lib/action";
import type { ResumeBuilderStart } from "@/lib/services/student";
import { resumeBuilderStartAction, resumeLinksAction, uploadResumeAction } from "@/server/actions/student";
import { UploadForm } from "@/components/app/action-button";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ResumeBuilder } from "./builder";

/** Focuses the popup itself instead of the first button in it. */
const focusPopup = { className: "outline-none", onOpenAutoFocus: (e: Event) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); } };

/** What an action returns, asked for again each time `open` turns true. */
function useOnOpen<T>(open: boolean, load: () => Promise<ActionResult<T>>) {
  const [result, setResult] = React.useState<ActionResult<T> | null>(null);
  const latest = React.useRef(load);
  latest.current = load;
  React.useEffect(() => {
    if (!open) return;
    let current = true;
    setResult(null);
    latest.current().then((r) => current && setResult(r), () => current && setResult({ ok: false, error: "Something went wrong. Close this and try again." }));
    return () => { current = false; };
  }, [open]);
  return result;
}

const Waiting = ({ error }: { error?: string }) => (
  <div role="status" className="flex min-h-64 items-center justify-center text-sm text-muted-foreground">{error ?? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…</>}</div>
);

export function UploadResumeButton(props: ButtonProps) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button type="button" {...props}><FileUp /> Upload resume</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload resume</DialogTitle>
          <DialogDescription>We check that the file is a resume, then give you its ATS score.</DialogDescription>
        </DialogHeader>
        <UploadForm action={uploadResumeAction} success="Resume uploaded" onDone={() => setOpen(false)} showError className="grid gap-4">
          <label className="text-sm">File (PDF or DOCX, max 5 MB)<Input name="file" type="file" accept=".pdf,.docx" required className="mt-1" /></label>
          <label className="text-sm">Name (optional)<Input name="name" placeholder="e.g. Frontend-focused" className="mt-1" /></label>
          <div className="flex justify-end"><Button type="submit">Upload</Button></div>
        </UploadForm>
      </DialogContent>
    </Dialog>
  );
}

/** The whole resume builder in a popup. Saving the resume closes it. */
export function BuildResumeButton(props: ButtonProps) {
  const [open, setOpen] = React.useState(false);
  const start = useOnOpen<ResumeBuilderStart>(open, resumeBuilderStartAction);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button type="button" {...props}><PenLine /> Build resume</Button></DialogTrigger>
      <DialogContent {...focusPopup} className="max-w-5xl outline-none">
        <DialogHeader>
          <DialogTitle>Build resume</DialogTitle>
          <DialogDescription>Made from your profile. Pick a CV or a resume, then a template.</DialogDescription>
        </DialogHeader>
        {start?.ok ? <ResumeBuilder {...start.data} onSaved={() => setOpen(false)} /> : <Waiting error={start?.error} />}
      </DialogContent>
    </Dialog>
  );
}

/** Shows one of the student's resumes in a popup. */
export function PreviewResumeButton({ resumeId, name, ...props }: ButtonProps & { resumeId: string; name: string }) {
  const [open, setOpen] = React.useState(false);
  const links = useOnOpen(open, () => resumeLinksAction(resumeId));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button type="button" aria-label={`Preview ${name}`} {...props}><Eye /> Preview</Button></DialogTrigger>
      <DialogContent wide {...focusPopup}>
        <DialogHeader>
          <DialogTitle className="break-words">{name}</DialogTitle>
          <DialogDescription className="sr-only">A preview of this resume.</DialogDescription>
        </DialogHeader>
        {links?.ok ? (
          <>
            {links.data.pdf
              ? <iframe src={`${links.data.view}#navpanes=0`} title={`Preview of ${name}`} className="h-[65dvh] w-full rounded-2xl border bg-muted" />
              : <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground"><FileText className="h-8 w-8" /><p>Word files can&apos;t be shown here. Download it to see it.</p></div>}
            <div className="flex flex-wrap justify-end gap-2">
              {links.data.pdf && <Button asChild size="sm" variant="outline"><a href={links.data.view} target="_blank" rel="noreferrer"><ExternalLink /> Open in a new tab</a></Button>}
              <Button asChild size="sm"><a href={links.data.download}><Download /> Download</a></Button>
            </div>
          </>
        ) : <Waiting error={links?.error} />}
      </DialogContent>
    </Dialog>
  );
}
