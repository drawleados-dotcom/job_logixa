"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/input";
import { setPlanStatusAction } from "@/server/actions/student";

const LABEL = { NOT_STARTED: "Not started", IN_PROGRESS: "In progress", DONE: "Done" };

/** Where the student is with one week of the plan. */
export function PlanStatus({ week, status, title }: { week: number; status: string; title: string }) {
  const router = useRouter();
  const [value, setValue] = React.useState(status);
  const [pending, start] = React.useTransition();
  React.useEffect(() => setValue(status), [status]);
  return (
    <NativeSelect aria-label={`Week ${week + 1}, ${title}: status`} value={value} disabled={pending} className="h-10 w-full rounded-xl bg-card text-sm"
      onChange={(e) => {
        const next = e.target.value;
        setValue(next);
        start(async () => {
          const r = await setPlanStatusAction(week, next);
          if (r.ok) router.refresh(); else { setValue(status); toast.error(r.error); }
        });
      }}>
      {Object.entries(LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </NativeSelect>
  );
}
