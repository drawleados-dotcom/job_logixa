"use client";
import * as React from "react";
import { Camera, Upload } from "lucide-react";
import { UploadForm } from "@/components/app/action-button";
import { AvatarCropUpload } from "@/components/app/avatar-crop-upload";
import { uploadResumeAction } from "@/server/actions/student";

/** Camera button on the profile photo: choose, position, and confirm before saving. */
export function PhotoButton({ hasPhoto, avatarUrl }: { hasPhoto: boolean; avatarUrl?: string | null }) {
  return (
    <AvatarCropUpload currentImageUrl={avatarUrl} editClassName="absolute bottom-2 right-14 h-9 w-9 border-2 border-card bg-card/95 shadow-md" title={hasPhoto ? "Change photo" : "Add a photo"} className="absolute bottom-2 right-2 h-9 w-9 border-2 border-card bg-primary p-0 text-primary-foreground shadow-md transition-transform hover:scale-105 hover:bg-primary/90">
      <Camera aria-hidden="true" className="h-4 w-4" />
      <span className="sr-only">{hasPhoto ? "Change profile photo" : "Add a profile photo"}</span>
    </AvatarCropUpload>
  );
}

/** Dashed drop area for a new resume version (PDF or DOCX). */
export function ResumeUpload({ first }: { first: boolean }) {
  const [over, setOver] = React.useState(false);
  return (
    <UploadForm action={uploadResumeAction} success="Resume uploaded">
      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault(); setOver(false);
          const input = e.currentTarget.querySelector("input");
          if (input && e.dataTransfer.files.length) { input.files = e.dataTransfer.files; input.form?.requestSubmit(); }
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 border-dashed p-7 text-center transition-colors hover:border-brand-teal hover:bg-brand-teal/[0.04] ${over ? "border-brand-teal bg-brand-teal/[0.06]" : ""}`}
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"><Upload className="h-4 w-4" /> {first ? "Upload resume" : "Upload a new version"}</span>
        <span className="text-xs text-muted-foreground">PDF or DOCX, up to 5 MB. Drop the file here or click to choose.</span>
        <input type="file" name="file" accept=".pdf,.docx" className="sr-only" onChange={(e) => e.currentTarget.form?.requestSubmit()} />
      </label>
    </UploadForm>
  );
}
