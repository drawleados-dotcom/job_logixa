"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/input";
import { updatePersonalAction } from "@/server/actions/student";

/**
 * "I'm a fresher" (Experience) and "Coding profiles don't apply to me" (Coding): ticking one
 * completes its profile strength section without an entry. Saved straight away.
 */
export function OptOutToggle({ field, checked, label, hint }: { field: "fresher" | "noCodingProfiles"; checked: boolean; label: string; hint?: string }) {
  const router = useRouter();
  const [value, setValue] = React.useState(checked);
  const [pending, start] = React.useTransition();
  React.useEffect(() => setValue(checked), [checked]);
  const change = (next: boolean) => {
    setValue(next);
    start(async () => {
      const r = await updatePersonalAction({ [field]: next });
      if (!r.ok) { setValue(!next); toast.error(r.error); return; }
      router.refresh();
    });
  };
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-muted/70 px-4 py-3 text-sm">
      <Checkbox className="mt-0.5" checked={value} disabled={pending} onChange={(e) => change(e.currentTarget.checked)} />
      <span>
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}
