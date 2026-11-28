"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { applySchema } from "@/lib/validation/student";
import { applyAction } from "@/server/actions/student";
import { useActionForm, FSelect, FTextarea, Field } from "@/components/app/form";
import { Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Q = { id: string; question: string; required: boolean };

export function ApplyDialog({ job, resumes, disabled, defaultOpen }: { job: { id: string; title: string; questions: Q[] }; resumes: { id: string; name: string; isDefault: boolean }[]; disabled?: boolean; defaultOpen?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(!!defaultOpen && !disabled);
  const { form, onSubmit, pending } = useActionForm(applySchema, applyAction, {
    defaultValues: { jobId: job.id, resumeId: resumes.find((r) => r.isDefault)?.id ?? resumes[0]?.id ?? "", coverLetter: "", answers: {} },
    onSuccess: (d) => { setOpen(false); router.push(`/student/applications/${d.id}`); },
  });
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
      <DialogTrigger asChild><Button disabled={disabled}>Apply now</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader><DialogTitle>Apply: {job.title}</DialogTitle><DialogDescription>Your profile, selected resume and answers will be shared with the employer.</DialogDescription></DialogHeader>
        {resumes.length === 0 ? (
          <div className="space-y-3 text-sm"><p>You need a resume to apply.</p><Button asChild><Link href="/student/resumes">Upload or build a resume</Link></Button></div>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <FSelect form={form} name="resumeId" label="Resume" required options={resumes.map((r) => ({ value: r.id, label: `${r.name}${r.isDefault ? " (default)" : ""}` }))} />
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
