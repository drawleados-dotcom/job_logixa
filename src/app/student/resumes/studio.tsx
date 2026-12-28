"use client";
import * as React from "react";
import { FileText } from "lucide-react";
import type { ResumeBuilderStart } from "@/lib/services/student";
import { PageHeader } from "@/components/app/page";
import { PageTabs, RESUME_TABS } from "@/components/app/page-tabs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ResumeBuilder } from "./builder";

/** The Resume Manager page: the builder, with the saved resumes (`children`) in a popup. */
export function ResumeStudio({ start, resumeCount, openResumes, children }: { start: ResumeBuilderStart; resumeCount: number; openResumes: boolean; children: React.ReactNode }) {
  return (
    <ResumeBuilder {...start} header={(download) => (<>
      <PageHeader title="Resume & portfolio" compact description="Manage your resumes and present your experience with confidence." actions={<>
        <Dialog defaultOpen={openResumes}>
          <DialogTrigger asChild><Button variant="outline"><FileText /> My resumes{resumeCount > 0 && ` (${resumeCount})`}</Button></DialogTrigger>
          {/* Focus the popup itself: by default the first button gets it, and that is a resume's Delete. */}
          <DialogContent wide className="outline-none" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
            <DialogHeader>
              <DialogTitle>My resumes</DialogTitle>
              <DialogDescription>The resumes you can send with an application. The default one is picked first.</DialogDescription>
            </DialogHeader>
            {children}
          </DialogContent>
        </Dialog>
        {download}
      </>} />
      <PageTabs {...RESUME_TABS} current="/student/resumes" />
    </>)} />
  );
}
