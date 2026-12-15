"use client";
import { Camera } from "lucide-react";
import { AvatarCropUpload } from "@/components/app/avatar-crop-upload";

/** Camera button on the profile photo: choose, position, and confirm before saving. */
export function PhotoButton({ hasPhoto, avatarUrl }: { hasPhoto: boolean; avatarUrl?: string | null }) {
  return (
    <AvatarCropUpload currentImageUrl={avatarUrl} editClassName="absolute bottom-2 right-14 h-9 w-9 border-2 border-card bg-card/95 shadow-md" title={hasPhoto ? "Change photo" : "Add a photo"} className="absolute bottom-2 right-2 h-9 w-9 border-2 border-card bg-primary p-0 text-primary-foreground shadow-md transition-transform hover:scale-105 hover:bg-primary/90">
      <Camera aria-hidden="true" className="h-4 w-4" />
      <span className="sr-only">{hasPhoto ? "Change profile photo" : "Add a profile photo"}</span>
    </AvatarCropUpload>
  );
}
