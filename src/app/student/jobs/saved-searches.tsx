"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Bookmark, X } from "lucide-react";
import { saveSearchAction, deleteSavedSearchAction } from "@/server/actions/student";
import { Button } from "@/components/ui/button";

type Saved = { id: string; name: string; query: Record<string, string> };

/** Saved job searches: one click to re-run, save the current search, or remove. */
export function SavedSearches({ saved, current }: { saved: Saved[]; current: Record<string, string> }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  // Switching between Recommended and All jobs is not a search to save.
  const hasFilters = Object.entries(current).some(([k, v]) => !["page", "view"].includes(k) && v);
  const save = () => {
    const name = window.prompt("Name this search", current.q || current.skills || "My search");
    if (!name) return;
    start(async () => { const r = await saveSearchAction(name, current); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
  };
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
      <span className="inline-flex items-center gap-1 text-muted-foreground"><Bookmark className="h-4 w-4" /> Saved searches:</span>
      {saved.length === 0 && <span className="text-muted-foreground">none yet</span>}
      {saved.map((s) => (
        <span key={s.id} className="inline-flex items-center gap-1 rounded-full border bg-card pl-3 pr-1">
          <Link href={`/student/jobs?${new URLSearchParams(s.query).toString()}`} className="py-1 hover:text-primary">{s.name}</Link>
          <button type="button" aria-label={`Delete saved search ${s.name}`} className="rounded-full p-1 hover:bg-muted" onClick={() => start(async () => { const r = await deleteSavedSearchAction(s.id); if (r.ok) router.refresh(); else toast.error(r.error); })}><X className="h-3 w-3" /></button>
        </span>
      ))}
      {hasFilters && <Button size="sm" variant="outline" loading={pending} onClick={save}>Save this search</Button>}
    </div>
  );
}
