"use client";
import * as React from "react";
import { Wand2 } from "lucide-react";
import { resumeBuilderSchema } from "@/lib/validation/student";
import { buildResumeAction } from "@/server/actions/student";
import { useActionForm, FInput, FTextarea, FCheckbox } from "@/components/app/form";
import { FPlace } from "@/components/app/place-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function ResumeBuilder({ defaults }: { defaults: { fullName: string; email: string } }) {
  const [open, setOpen] = React.useState(false);
  const { form, onSubmit, pending } = useActionForm(resumeBuilderSchema, buildResumeAction, {
    defaultValues: { name: "Generated resume", fullName: defaults.fullName, email: defaults.email, includeEducation: true, includeExperience: true, includeProjects: true, includeCertifications: true, includeAchievements: true, makeDefault: false },
    onSuccess: () => setOpen(false),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Wand2 /> Resume builder</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>Generate a PDF resume</DialogTitle>
          <DialogDescription>Uses your profile sections (education, experience, projects, certifications, achievements). Edit your profile to change the content.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2" noValidate>
          <FInput form={form} name="name" label="Version name" required />
          <FInput form={form} name="fullName" label="Full name" required />
          <FInput form={form} name="email" label="Email" type="email" required />
          <FInput form={form} name="phone" label="Phone" />
          <FPlace form={form} name="location" label="Location" store="label" />
          <FInput form={form} name="links" label="Links" placeholder="github.com/you · linkedin.com/in/you" />
          <FTextarea form={form} name="summary" label="Professional summary" rows={3} className="sm:col-span-2" />
          <FInput form={form} name="skills" label="Skills override" hint="Leave empty to use your profile skills" className="sm:col-span-2" />
          <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:grid-cols-3">
            <FCheckbox form={form} name="includeEducation" label="Education" />
            <FCheckbox form={form} name="includeExperience" label="Experience" />
            <FCheckbox form={form} name="includeProjects" label="Projects" />
            <FCheckbox form={form} name="includeCertifications" label="Certifications" />
            <FCheckbox form={form} name="includeAchievements" label="Achievements" />
            <FCheckbox form={form} name="makeDefault" label="Make default" />
          </div>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Generate PDF</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
