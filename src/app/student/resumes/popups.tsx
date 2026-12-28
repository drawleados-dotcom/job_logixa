"use client";
import * as React from "react";
import Link from "next/link";
import { Download, ExternalLink, Eye, FileText, FileUp, Loader2, PenLine } from "lucide-react";
import type { ActionResult } from "@/lib/action";
import { resumeLinksAction, uploadResumeAction } from "@/server/actions/student";
import { UploadForm } from "@/components/app/action-button";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { textLink } from "./parts";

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

/** `replace`: a text link whose file becomes the primary resume in place of the current one. */
export function UploadResumeButton({ replace, ...props }: ButtonProps & { replace?: boolean }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{replace ? <button type="button" className={textLink}>Replace</button> : <Button type="button" {...props}><FileUp /> Upload resume</Button>}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{replace ? "Replace your primary resume" : "Upload resume"}</DialogTitle>
          <DialogDescription>{replace ? "The new file becomes your primary resume. The old one stays in your resumes, and applications you already sent keep it." : "We check that the file is a resume, then give you its ATS score."}</DialogDescription>
        </DialogHeader>
        <UploadForm action={uploadResumeAction} success="Resume uploaded" onDone={() => setOpen(false)} showError className="grid gap-4">
          {replace && <input type="hidden" name="makeDefault" value="1" />}
          <label className="text-sm">File (PDF or DOCX, max 5 MB)<Input name="file" type="file" accept=".pdf,.docx" required className="mt-1" /></label>
          <label className="text-sm">Name (optional)<Input name="name" placeholder="e.g. Frontend-focused" className="mt-1" /></label>
          <div className="flex justify-end"><Button type="submit">{replace ? "Replace" : "Upload"}</Button></div>
        </UploadForm>
      </DialogContent>
    </Dialog>
  );
}

/** Opens Create Resume. */
export const BuildResumeButton = (props: ButtonProps) => <Button asChild {...props}><Link href="/student/resumes/new"><PenLine /> Create resume</Link></Button>;

/** The saved resumes (`children`), in a popup. */
export function AllResumes({ count, defaultOpen, children }: { count: number; defaultOpen: boolean; children: React.ReactNode }) {
  return (
    <Dialog defaultOpen={defaultOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><FileText /> All resumes ({count})</Button></DialogTrigger>
      {/* Focus the popup itself: by default the first button gets it. */}
      <DialogContent wide {...focusPopup}>
        <DialogHeader>
          <DialogTitle>All resumes</DialogTitle>
          <DialogDescription>The resumes you can send with an application. The primary one is picked first.</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Shows one of the student's resumes in a popup. */
export function PreviewResumeButton({ resumeId, name, link, children, ...props }: ButtonProps & { resumeId: string; name: string; /** A text link instead of a button. */ link?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const links = useOnOpen(open, () => resumeLinksAction(resumeId));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{link ? <button type="button" className={textLink}>{children}</button> : <Button type="button" aria-label={`Preview ${name}`} {...props}><Eye /> Preview</Button>}</DialogTrigger>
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
