"use client";
import { useOpenInPage } from "@/components/app/in-page";
import { NativeSelect } from "@/components/ui/input";

/** The order of the saved list. `current`: the search and kind to keep. */
export function SortSaved({ current, sort }: { current: Record<string, string>; sort: string }) {
  const open = useOpenInPage();
  return (
    <NativeSelect value={sort} onChange={(e) => open(`/student/saved-jobs?${new URLSearchParams({ ...current, sort: e.target.value })}`)} aria-label="Sort saved opportunities" className="h-10 w-auto border-0 bg-transparent text-sm text-muted-foreground">
      <option value="deadline">Sort: Deadline</option>
      <option value="recent">Sort: Recently saved</option>
    </NativeSelect>
  );
}
