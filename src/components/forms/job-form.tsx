"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useFieldArray } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { jobSchema } from "@/lib/validation/job";
import { checkRequisitionIdAction, createJobAction, updateJobAction } from "@/server/actions/company";
import { useActionForm, FInput, FSelect, FTextarea, Field } from "@/components/app/form";
import { FPlace } from "@/components/app/place-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Opt = { id: string; name: string };

const DOCS = [
  { value: "TRANSCRIPT", label: "Transcript" }, { value: "MARKSHEET", label: "Mark sheets" }, { value: "CERTIFICATE", label: "Certificates" },
  { value: "ID_PROOF", label: "ID proof" }, { value: "OTHER", label: "Other document" },
];

export function JobForm({ job, colleges, drives, questionsLocked, defaultDriveId, degrees = [], approvalRequired, requisitionPreview }: { requisitionPreview?: string; job?: any; colleges: Opt[]; drives: Opt[]; questionsLocked?: boolean; defaultDriveId?: string; degrees?: string[]; approvalRequired?: boolean }) {
  const router = useRouter();
  const [publish, setPublish] = React.useState(false);
  const d = (v: unknown) => (v == null ? "" : String(v));
  const [reqClash, setReqClash] = React.useState<string | null>(null);
  const [reqChecking, setReqChecking] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(jobSchema, (v) => {
    if (reqClash) return Promise.resolve({ ok: false as const, error: reqClash, fieldErrors: { requisitionId: [reqClash] } });
    return job ? updateJobAction(job.id, v) : createJobAction({ ...v, requisitionAuto: !!requisitionPreview && v.requisitionId === requisitionPreview }, publish);
  }, {
    defaultValues: {
      title: d(job?.title), description: d(job?.description), responsibilities: d(job?.responsibilities), department: d(job?.department), location: d(job?.location),
      workMode: job?.workMode ?? "ONSITE", employmentType: job?.employmentType ?? "FULL_TIME", experienceMin: job?.experienceMin ?? 0, experienceMax: d(job?.experienceMax),
      salaryMin: d(job?.salaryMin), salaryMax: d(job?.salaryMax), stipend: d(job?.stipend), durationMonths: d(job?.durationMonths), currency: job?.currency ?? "INR",
      requisitionId: job ? d(job.requisitionId) : d(requisitionPreview), salaryPeriod: job?.salaryPeriod ?? "YEAR", preferredSkills: (job?.preferredSkills ?? []).join(", "),
      expectedJoiningDate: job?.expectedJoiningDate ? String(job.expectedJoiningDate).slice(0, 10) : "", hiringStages: (job?.hiringStages ?? []).join(", "),
      requiredDocuments: job?.requiredDocuments ?? [], eligibleDegrees: job?.eligibleDegrees ?? [],
      skills: (job?.skills ?? []).join(", "), vacancies: job?.vacancies ?? 1, deadline: job?.deadline ? String(job.deadline).slice(0, 10) : "", eligibility: d(job?.eligibility),
      minCgpa: d(job?.minCgpa), maxBacklogs: d(job?.maxBacklogs), graduationYears: (job?.graduationYears ?? []).join(", "), eligibleDepartments: (job?.eligibleDepartments ?? []).join(", "),
      collegeRestriction: job?.collegeRestriction ?? "OPEN_TO_ALL", allowedCollegeIds: (job?.allowedColleges ?? []).map((c: any) => c.collegeId),
      questions: (job?.questions ?? []).map((q: any) => ({ question: q.question, required: q.required })), driveId: job?.driveId ?? defaultDriveId ?? "",
    } as never,
    onSuccess: (r) => router.push(job ? `/company/jobs/${job.id}` : `/company/jobs/${r.id}`),
  });
  const qs = useFieldArray({ control: form.control, name: "questions" as never });
  const type = form.watch("employmentType");
  const restriction = form.watch("collegeRestriction");
  const driveId = form.watch("driveId");

  // Live duplicate check: an edited Requisition ID must not belong to another job of this company
  const reqId = String(form.watch("requisitionId") ?? "").trim();
  const reqUnchanged = !reqId || (job ? reqId.toUpperCase() === d(job.requisitionId).trim().toUpperCase() : reqId === requisitionPreview);
  React.useEffect(() => {
    setReqClash(null);
    if (reqUnchanged) { setReqChecking(false); return; }
    setReqChecking(true);
    let live = true;
    const t = setTimeout(async () => {
      const r = await checkRequisitionIdAction(reqId, job?.id);
      if (!live) return;
      setReqChecking(false);
      if (r.ok && !r.data.available) setReqClash(r.data.message);
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [reqId, reqUnchanged, job?.id]);
  const reqError = (form.formState.errors as any).requisitionId?.message as string | undefined;
  const reqHint = reqUnchanged
    ? (!job && requisitionPreview ? "Auto-generated — the next free number is assigned when you save. Change the format in Settings." : undefined)
    : reqChecking ? "Checking…" : "✓ Available";

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Card><CardHeader><CardTitle>Role</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
        <FInput form={form} name="title" label="Job title" required />
        <Field label="Requisition ID" error={reqClash ?? reqError} hint={reqHint}>
          <Input {...form.register("requisitionId")} placeholder={job ? "ENG-2026-014" : "Auto-generated on save"} aria-invalid={!!(reqClash ?? reqError)} className={reqClash ? "border-destructive focus-visible:ring-destructive" : undefined} />
        </Field>
        <FInput form={form} name="department" label="Department / function" placeholder="Engineering" />
        <FSelect form={form} name="employmentType" label="Employment type" options={[{ value: "FULL_TIME", label: "Full-time" }, { value: "INTERNSHIP", label: "Internship" }, { value: "PART_TIME", label: "Part-time" }, { value: "CONTRACT", label: "Contract" }]} />
        <FSelect form={form} name="workMode" label="Work mode" options={[{ value: "ONSITE", label: "On-site" }, { value: "HYBRID", label: "Hybrid" }, { value: "REMOTE", label: "Remote" }]} />
        <FPlace form={form} name="location" label="Location" required remoteOption placeholder="City, or Remote" />
        <FInput form={form} name="vacancies" label="Vacancies" type="number" min={1} />
        <FTextarea form={form} name="description" label="Description" rows={6} className="sm:col-span-2" required />
        <FTextarea form={form} name="responsibilities" label="Responsibilities" rows={4} className="sm:col-span-2" />
        <FInput form={form} name="skills" label="Mandatory skills (comma separated)" />
        <FInput form={form} name="preferredSkills" label="Preferred skills (comma separated)" />
      </CardContent></Card>

      <Card><CardHeader><CardTitle>Compensation & timeline</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-3">
        {type === "INTERNSHIP" ? <>
          <FInput form={form} name="stipend" label="Stipend (per month)" type="number" />
          <FInput form={form} name="durationMonths" label="Duration (months)" type="number" />
        </> : <>
          <FInput form={form} name="salaryMin" label="Salary min" type="number" />
          <FInput form={form} name="salaryMax" label="Salary max" type="number" />
          <FSelect form={form} name="salaryPeriod" label="Pay period" options={[{ value: "YEAR", label: "Per year (CTC)" }, { value: "MONTH", label: "Per month" }, { value: "HOUR", label: "Per hour" }]} />
        </>}
        <FInput form={form} name="currency" label="Currency" maxLength={3} />
        <FInput form={form} name="experienceMin" label="Min experience (yrs)" type="number" min={0} />
        <FInput form={form} name="experienceMax" label="Max experience (yrs)" type="number" min={0} />
        <FInput form={form} name="deadline" label="Application deadline" type="date" />
        <FInput form={form} name="expectedJoiningDate" label="Expected joining date" type="date" />
        <FInput form={form} name="hiringStages" label="Hiring stages" placeholder="Aptitude test, Technical interview, HR" hint="Shown to candidates, in order" className="sm:col-span-2" />
      </CardContent></Card>

      <Card><CardHeader><CardTitle>Eligibility & audience</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
        <FInput form={form} name="minCgpa" label="Minimum CGPA" type="number" step="0.1" />
        <FInput form={form} name="maxBacklogs" label="Max active backlogs" type="number" />
        <FInput form={form} name="graduationYears" label="Eligible batches" placeholder="2025, 2026" />
        {degrees.length > 0 && (
          <Field label="Eligible degrees" hint="Leave empty to accept all degrees" className="sm:col-span-2">
            <div className="grid max-h-40 gap-1 overflow-y-auto rounded-xl border p-2 sm:grid-cols-3">
              {degrees.map((deg) => <label key={deg} className="flex items-center gap-2 text-sm"><input type="checkbox" value={deg} {...form.register("eligibleDegrees")} />{deg}</label>)}
            </div>
          </Field>
        )}
        <FInput form={form} name="eligibleDepartments" label="Eligible departments" placeholder="CSE, ECE" hint="Department names or codes; leave empty for all" />
        <FTextarea form={form} name="eligibility" label="Other eligibility criteria" rows={2} className="sm:col-span-2" />
        {drives.length > 0 && <FSelect form={form} name="driveId" label="Campus placement drive" placeholder="Not part of a drive (open marketplace)" options={drives.map((x) => ({ value: x.id, label: x.name }))} hint="Drive jobs are only visible to registered students of that drive." className="sm:col-span-2" />}
        {!driveId && <>
          <FSelect form={form} name="collegeRestriction" label="College applicants" options={[{ value: "OPEN_TO_ALL", label: "Open to all candidates" }, { value: "SELECTED_COLLEGES", label: "Only students of selected colleges" }, { value: "NO_COLLEGE_APPLICANTS", label: "Only candidates without a college (experienced hires)" }]} className="sm:col-span-2" />
          {restriction === "SELECTED_COLLEGES" && (
            <Field label="Allowed colleges" error={(form.formState.errors as any).allowedCollegeIds?.message} className="sm:col-span-2">
              <div className="grid max-h-48 gap-1 overflow-y-auto rounded-xl border p-2 sm:grid-cols-2">
                {colleges.map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" value={c.id} {...form.register("allowedCollegeIds")} />{c.name}</label>)}
              </div>
            </Field>
          )}
        </>}
      </CardContent></Card>

      <Card><CardHeader><CardTitle>Screening</CardTitle></CardHeader><CardContent className="space-y-3">
        <Field label="Required documents (besides the resume)">
          <div className="flex flex-wrap gap-x-4 gap-y-1">{DOCS.map((x) => <label key={x.value} className="flex items-center gap-2 text-sm"><input type="checkbox" value={x.value} {...form.register("requiredDocuments")} />{x.label}</label>)}</div>
        </Field>
        <div className="pt-2 text-sm font-medium">Custom questions</div>
        {questionsLocked && <p className="text-sm text-warning">Candidates have already applied, so questions can no longer be changed.</p>}
        {qs.fields.map((f, i) => (
          <div key={f.id} className="flex items-center gap-2">
            <Input placeholder="Question" {...form.register(`questions.${i}.question` as never)} disabled={questionsLocked} />
            <label className="flex shrink-0 items-center gap-1 text-sm"><input type="checkbox" {...form.register(`questions.${i}.required` as never)} disabled={questionsLocked} /> Required</label>
            <Button type="button" size="icon" variant="ghost" onClick={() => qs.remove(i)} disabled={questionsLocked}><Trash2 /></Button>
          </div>
        ))}
        {!questionsLocked && <Button type="button" variant="outline" size="sm" onClick={() => qs.append({ question: "", required: true } as never)}><Plus /> Add question</Button>}
      </CardContent></Card>

      <div className="flex flex-wrap justify-end gap-2">
        {reqClash && <p className="w-full text-right text-sm text-destructive">Change the Requisition ID to save — it is already used by another job.</p>}
        {job ? <Button type="submit" loading={pending} disabled={!!reqClash || reqChecking}>Save changes</Button> : <>
          <Button type="submit" variant="outline" loading={pending && !publish} disabled={!!reqClash || reqChecking} onClick={() => setPublish(false)}>Save as draft</Button>
          <Button type="submit" loading={pending && publish} disabled={!!reqClash || reqChecking} onClick={() => setPublish(true)}>{approvalRequired ? "Submit for approval" : "Publish job"}</Button>
        </>}
      </div>
    </form>
  );
}
