"use client";
import { FileText } from "lucide-react";
import { uploadDocumentAction, deleteDocumentAction } from "@/server/actions/student";
import { UploadForm, ActionButton } from "@/components/app/action-button";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, humanize } from "@/lib/utils";

type Doc = { id: string; kind: string; name: string; size: number; createdAt: string; url: string };
const KINDS = [
  { value: "TRANSCRIPT", label: "Transcript" }, { value: "MARKSHEET", label: "Mark sheet" }, { value: "CERTIFICATE", label: "Certificate" },
  { value: "ID_PROOF", label: "ID proof" }, { value: "OTHER", label: "Other" },
];

/** Transcripts, mark sheets, certificates and ID proof. Employers see a document only when you attach it to an application. */
export function DocumentsPanel({ docs }: { docs: Doc[] }) {
  return (
    <div className="space-y-5">
      <UploadForm action={uploadDocumentAction} success="Document uploaded" className="grid gap-3 rounded-2xl border p-4 sm:grid-cols-2 sm:items-end lg:grid-cols-[160px_1fr_1fr_auto]">
        <div className="space-y-1"><Label htmlFor="doc-kind">Type</Label><NativeSelect id="doc-kind" name="kind" required>{KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</NativeSelect></div>
        <div className="space-y-1"><Label htmlFor="doc-name">Name (optional)</Label><Input id="doc-name" name="name" placeholder="Semester 6 transcript" /></div>
        <div className="space-y-1"><Label htmlFor="doc-file">File (PDF, DOCX or image, max 10 MB)</Label><Input id="doc-file" type="file" name="file" accept=".pdf,.docx,.png,.jpg,.jpeg" required /></div>
        <Button type="submit">Upload</Button>
      </UploadForm>
      <p className="text-xs text-muted-foreground">Documents are private. An employer only sees the documents you attach to an application; your college sees them if you share your profile with them.</p>
      {docs.length === 0 ? <p className="text-sm text-muted-foreground">No documents yet.</p> : (
        <ul className="divide-y rounded-2xl border">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <div className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-primary" /><a href={d.url} target="_blank" rel="noreferrer" className="truncate font-medium hover:text-primary">{d.name}</a><span className="text-xs text-muted-foreground">{humanize(d.kind)} · {(d.size / 1024).toFixed(0)} KB · {formatDate(d.createdAt)}</span></div>
              <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Delete this document?" action={deleteDocumentAction.bind(null, d.id)}>Delete</ActionButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
