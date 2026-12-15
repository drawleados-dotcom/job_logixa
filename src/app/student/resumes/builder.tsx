"use client";
import * as React from "react";
import Image from "next/image";
import { Download, Eye } from "lucide-react";
import { toast } from "sonner";
import { resumeBuilderSchema } from "@/lib/validation/student";
import { RESUME_TEMPLATES, type ResumeTemplateId } from "@/lib/resume-templates";
import { buildResumeAction, previewResumeAction } from "@/server/actions/student";
import { useActionForm, FInput, FTextarea, FCheckbox } from "@/components/app/form";
import { FPlace } from "@/components/app/place-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Defaults = { fullName: string; email: string; phone: string; location: string; links: string; summary: string; skills: string };

/** The templates to choose from; choosing one opens the builder with it. */
export function ResumeTemplates({ defaults }: { defaults: Defaults }) {
  const [open, setOpen] = React.useState(false);
  const [previewing, setPreviewing] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(resumeBuilderSchema, buildResumeAction, {
    defaultValues: { template: "classic", name: "My resume", ...defaults, includeEducation: true, includeExperience: true, includeProjects: true, includeCertifications: true, includeAchievements: true, makeDefault: false },
    onSuccess: ({ url }: { url: string }) => {
      setOpen(false);
      const a = document.createElement("a");
      a.href = url;
      a.download = "";
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
  });
  const template = form.watch("template") as ResumeTemplateId;
  const choose = (id: ResumeTemplateId) => form.setValue("template", id);

  // The tab is opened in the click itself, or the browser would block it as a pop-up.
  const preview = () => {
    const tab = window.open("", "_blank");
    void form.handleSubmit(async (values) => {
      setPreviewing(true);
      try {
        const res = await previewResumeAction(values);
        if (!res.ok) { tab?.close(); toast.error(res.error); return; }
        const bytes = Uint8Array.from(atob(res.data), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        if (tab) tab.location.href = url; else toast.error("Allow pop-ups to see the preview");
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } catch {
        tab?.close();
        toast.error("The preview couldn't be made. Try again.");
      } finally { setPreviewing(false); }
    }, () => tab?.close())();
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Resume templates</CardTitle>
        <CardDescription>Choose a design. It is filled in from your profile and downloads as a PDF.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {RESUME_TEMPLATES.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => { choose(t.id); setOpen(true); }} className="group block w-full rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4">
                <span className="block overflow-hidden rounded-xl border bg-white transition-colors group-hover:border-primary">
                  <Image src={`/resume-templates/${t.id}.webp`} alt="" width={480} height={679} unoptimized className="h-auto w-full" />
                </span>
                <span className="mt-2.5 block text-sm font-semibold">{t.name}</span>
                <span className="block text-xs text-muted-foreground">{t.description}</span>
                <span className="mt-1.5 block text-xs font-semibold text-primary group-hover:underline">Use template</span>
              </button>
            </li>
          ))}
        </ul>
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        {/* Focus starts on the chosen template, not the first one. */}
        <DialogContent wide onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector<HTMLInputElement>("input:checked")?.focus(); }}>
          <DialogHeader>
            <DialogTitle>Create your resume</DialogTitle>
            <DialogDescription>Education, experience, projects, certifications and achievements come from your profile. Edit your profile to change them.</DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="grid min-w-0 gap-3 sm:grid-cols-2" noValidate>
            <fieldset className="min-w-0 sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium">Template</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {RESUME_TEMPLATES.map((t) => (
                  <label key={t.id} className={cn("cursor-pointer rounded-xl border p-2 text-center text-xs font-medium transition-colors focus-within:ring-2 focus-within:ring-ring", template === t.id ? "border-primary bg-primary/5 text-primary" : "hover:bg-muted")}>
                    <input type="radio" name="template-choice" className="sr-only" checked={template === t.id} onChange={() => choose(t.id)} />
                    <Image src={`/resume-templates/${t.id}.webp`} alt="" width={480} height={679} unoptimized className="mb-1.5 h-auto w-full rounded-md border bg-white" />
                    {t.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <FInput form={form} name="name" label="Resume name" hint="Also the name of the downloaded file" required />
            <FInput form={form} name="fullName" label="Full name" required />
            <FInput form={form} name="email" label="Email" type="email" required />
            <FInput form={form} name="phone" label="Phone" type="tel" required />
            <FPlace form={form} name="location" label="Location" store="label" required />
            <FInput form={form} name="links" label="Links" placeholder="github.com/you · linkedin.com/in/you" required />
            <FTextarea form={form} name="summary" label="Professional summary" rows={3} className="sm:col-span-2" required />
            <FInput form={form} name="skills" label="Skills" placeholder="React, Node.js, SQL" hint="Comma-separated; filled from your profile skills" className="sm:col-span-2" required />
            <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:grid-cols-3">
              <FCheckbox form={form} name="includeEducation" label="Education" />
              <FCheckbox form={form} name="includeExperience" label="Experience" />
              <FCheckbox form={form} name="includeProjects" label="Projects" />
              <FCheckbox form={form} name="includeCertifications" label="Certifications" />
              <FCheckbox form={form} name="includeAchievements" label="Achievements" />
              <FCheckbox form={form} name="makeDefault" label="Make default" />
            </div>
            <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={preview} loading={previewing} disabled={pending}><Eye /> Preview</Button>
              <Button type="submit" loading={pending} disabled={previewing}><Download /> Generate and download</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
