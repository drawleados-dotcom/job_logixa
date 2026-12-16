"use client";
import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { matchResumeWithAiAction } from "@/server/actions/student";

/**
 * Says what Recommended for You is matched on. `canUseAi`: Claude is set up on this site and hasn't
 * read this resume yet; it only does once the student agrees to the text being sent.
 */
export function MatchBasis({ from, resumeName, skills, ai, canUseAi }: { from: "resume" | "profile" | null; resumeName: string | null; skills: string[]; ai: boolean; canUseAi: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  function matchWithAi() {
    if (!window.confirm("This sends your resume's text to Anthropic, whose AI (Claude) lists the skills it shows. Links, email addresses and phone numbers are removed first. Continue?")) return;
    start(async () => {
      const res = await matchResumeWithAiAction();
      if (res.ok) { toast.success(res.message); router.refresh(); } else toast.error(res.error);
    });
  }
  const shown = skills.slice(0, 6), more = skills.length - shown.length;
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-3xl bg-brand-teal/10 px-5 py-4 text-sm sm:flex-row sm:items-center">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-teal text-white max-sm:hidden"><Sparkles className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="break-words font-medium">
          {from === "resume" ? <>Matched to the skills {ai ? "AI found" : "we found"} in your resume “{resumeName}”</>
            : from === "profile" ? "Matched to the skills on your profile" : "Add a resume to get jobs matched to your skills"}
        </p>
        <p className="mt-0.5 text-muted-foreground">
          {shown.length > 0 && <>{shown.join(", ")}{more > 0 && ` and ${more} more`}. </>}
          {from !== "resume" && (resumeName ? <>We couldn&apos;t read any skills in “{resumeName}”. Upload a PDF or DOCX with selectable text.</> : from === "profile" && "Add a resume to match on that instead.")}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {canUseAi && <Button type="button" size="sm" onClick={matchWithAi} loading={busy}><Sparkles /> Match with AI</Button>}
        <Button asChild size="sm" variant="outline"><Link href="/student/resumes"><FileText /> {resumeName ? "Change resume" : "Add resume"}</Link></Button>
      </div>
    </div>
  );
}
