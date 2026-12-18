"use client";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { ActionButton } from "@/components/app/action-button";
import { saveCandidateAction } from "@/server/actions/company";

export function SaveCandidate({ studentId, saved, name }: { studentId: string; saved: boolean; name: string }) {
  return (
    <ActionButton size="sm" variant="outline" aria-label={saved ? `Remove ${name} from saved candidates` : `Save ${name}`} action={() => saveCandidateAction(studentId, !saved)}>
      {saved ? <><BookmarkCheck /> Saved</> : <><Bookmark /> Save</>}
    </ActionButton>
  );
}
