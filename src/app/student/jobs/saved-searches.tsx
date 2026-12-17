"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Bookmark, Plus, X } from "lucide-react";
import { saveSearchAction, deleteSavedSearchAction } from "@/server/actions/student";
import { Button } from "@/components/ui/button";
import { ask } from "@/components/app/confirm";

type Saved = { id: string; name: string; query: Record<string, string> };

/** Saved job searches: one click to re-run, save the current search, or remove. */
export function SavedSearches({ saved, current }: { saved: Saved[]; current: Record<string, string> }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  // Switching between Recommended and All jobs is not a search to save.
  const hasFilters = Object.entries(current).some(([k, v]) => !["page", "view"].includes(k) && v);
  const save = async () => {
    const name = await ask({ title: "Save this search", description: "Run it again from here with one click.", input: { label: "Name", defaultValue: current.q || current.skills || current.location || "My search", required: true, maxLength: 80 }, confirmLabel: "Save search" });
    if (!name) return;
    start(async () => { const r = await saveSearchAction(name, current); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); });
  };
  if (saved.length === 0 && !hasFilters) return null;
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 text-sm">
      <span className="inline-flex items-center gap-1.5 pr-1 text-muted-foreground"><Bookmark className="h-4 w-4" /> Saved searches</span>
      {saved.map((s) => (
        <span key={s.id} className="inline-flex h-9 items-center gap-1 rounded-full bg-card pl-4 pr-1 shadow-sm ring-1 ring-black/[0.04]">
          <Link href={`/student/jobs?${new URLSearchParams(s.query).toString()}`} className="font-medium hover:text-primary">{s.name}</Link>
          <button type="button" aria-label={`Delete saved search ${s.name}`} className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-muted" onClick={() => start(async () => { const r = await deleteSavedSearchAction(s.id); if (r.ok) router.refresh(); else toast.error(r.error); })}><X className="h-3.5 w-3.5" /></button>
        </span>
      ))}
      {hasFilters && <Button size="sm" variant="outline" className="h-9" loading={pending} onClick={save}><Plus /> Save this search</Button>}
    </div>
  );
}
