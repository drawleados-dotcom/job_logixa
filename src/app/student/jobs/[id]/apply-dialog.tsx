"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { applySchema } from "@/lib/validation/student";
import { applyAction, uploadDocumentAction } from "@/server/actions/student";
import { useActionForm, FSelect, FTextarea, Field } from "@/components/app/form";
import { UploadForm } from "@/components/app/action-button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Q = { id: string; question: string; required: boolean };
type Doc = { id: string; kind: string; name: string };
const KIND_LABEL: Record<string, string> = { TRANSCRIPT: "Transcript", MARKSHEET: "Mark sheets", CERTIFICATE: "Certificates", ID_PROOF: "ID proof", OTHER: "Other document" };

export function ApplyDialog({ job, resumes, documents = [], disabled, defaultOpen, triggerClassName, triggerLabel = "Apply now", atsCheck = true }: { job: { id: string; title: string; questions: Q[]; requiredDocuments?: string[] }; resumes: { id: string; name: string; isDefault: boolean }[]; documents?: Doc[]; disabled?: boolean; defaultOpen?: boolean; triggerClassName?: string; triggerLabel?: string; /** Career Readiness is on: link to the resume's ATS check. */ atsCheck?: boolean }) {
  const required = job.requiredDocuments ?? [];
  const missingKinds = required.filter((k) => !documents.some((d) => d.kind === k));
  const router = useRouter();
  const [open, setOpen] = React.useState(!!defaultOpen && !disabled);
  const { form, onSubmit, pending } = useActionForm(applySchema, applyAction, {
    defaultValues: { jobId: job.id, resumeId: resumes.find((r) => r.isDefault)?.id ?? resumes[0]?.id ?? "", coverLetter: "", answers: {}, documentIds: required.map((k) => documents.find((d) => d.kind === k)?.id).filter(Boolean) as string[] },
    onSuccess: (d) => { setOpen(false); router.push(`/student/applications/${d.id}`); },
  });
  // A document uploaded here arrives with the page refresh: attach it to the application.
  React.useEffect(() => {
    const picked = form.getValues("documentIds") ?? [];
    const add = (job.requiredDocuments ?? []).filter((k) => !documents.some((d) => d.kind === k && picked.includes(d.id))).map((k) => documents.find((d) => d.kind === k)?.id).filter((id): id is string => !!id);
    if (add.length) form.setValue("documentIds", [...picked, ...add]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the documents change, so a box the student unticks stays unticked
  }, [documents.map((d) => d.id).join()]);
  const submit = (e: React.FormEvent) => {
    // Client-side check for required screening answers (also enforced server-side)
    const answers = form.getValues("answers") ?? {};
    let ok = true;
    for (const q of job.questions) if (q.required && !answers[q.id]?.trim()) { form.setError(`answers.${q.id}` as never, { message: "This question is required" }); ok = false; }
    if (!ok) { e.preventDefault(); return; }
    onSubmit(e);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="accent" disabled={disabled} className={triggerClassName}>{triggerLabel}</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>Apply: {job.title}</DialogTitle><DialogDescription>Your profile, selected resume and answers will be shared with the employer.</DialogDescription></DialogHeader>
        {resumes.length === 0 ? (
          <div className="space-y-3 text-sm"><p>You need a resume to apply.</p><Button asChild><Link href="/student/resumes">Upload or build a resume</Link></Button></div>
        ) : missingKinds.length > 0 ? (
          <div className="space-y-3 text-sm"><p>This employer asks for: <b>{missingKinds.map((k) => KIND_LABEL[k] ?? k).join(", ")}</b>. Upload {missingKinds.length > 1 ? "them" : "it"} to continue.</p>
            {missingKinds.map((k) => (
              <UploadForm key={k} action={uploadDocumentAction} success="Document uploaded" className="flex flex-wrap items-end gap-3 rounded-2xl border p-4">
                <input type="hidden" name="kind" value={k} />
                <div className="min-w-0 flex-1 space-y-1"><Label htmlFor={`doc-${k}`}>{KIND_LABEL[k] ?? k} (PDF, DOCX or image, max 10 MB)</Label><Input id={`doc-${k}`} type="file" name="file" accept=".pdf,.docx,.png,.jpg,.jpeg" required /></div>
                <Button type="submit">Upload</Button>
              </UploadForm>
            ))}
            <p className="text-xs text-muted-foreground">Documents are private. An employer only sees the ones you attach to an application; your college sees them if you share your profile with them.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <FSelect form={form} name="resumeId" label="Resume" required options={resumes.map((r) => ({ value: r.id, label: `${r.name}${r.isDefault ? " (default)" : ""}` }))} />
            {atsCheck && <Link href={`/student/resumes/ats?jobId=${job.id}&resumeId=${form.watch("resumeId")}`} className="-mt-2 inline-block text-xs font-semibold text-brand-teal hover:underline">Check this resume&apos;s ATS score for this job</Link>}
            {required.length > 0 && (
              <Field label="Documents to attach" required hint="Choose at least one document of each requested type">
                <div className="space-y-1 rounded-xl border p-2">
                  {documents.filter((d) => required.includes(d.kind) || d.kind === "OTHER").map((d) => <label key={d.id} className="flex items-center gap-2 text-sm"><input type="checkbox" value={d.id} {...form.register("documentIds")} />{d.name} <span className="text-xs text-muted-foreground">({KIND_LABEL[d.kind] ?? d.kind})</span></label>)}
                </div>
              </Field>
            )}
            <FTextarea form={form} name="coverLetter" label="Cover letter" rows={5} placeholder="Why are you a great fit?" />
            {job.questions.map((q) => {
              const err = (form.formState.errors.answers as any)?.[q.id]?.message as string | undefined;
              return <Field key={q.id} label={q.question} required={q.required} error={err}><Textarea rows={3} {...form.register(`answers.${q.id}` as never)} /></Field>;
            })}
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={pending}>Submit application</Button></div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
