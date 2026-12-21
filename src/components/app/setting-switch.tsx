"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import * as S from "@radix-ui/react-switch";
import { settingAction } from "@/server/actions/admin";

/** A platform setting that is saved as soon as it is switched. */
export function SettingSwitch({ settingKey, value, label, hint, disabled, compact }: { settingKey: string; value: boolean; label: string; hint?: string; disabled?: boolean; compact?: boolean }) {
  const router = useRouter();
  const id = React.useId();
  const [pending, start] = React.useTransition();
  const [on, setOn] = React.useOptimistic(value);
  return (
    <div className={compact ? "flex items-center gap-2" : "flex items-center justify-between gap-4"}>
      {compact
        // Compact: just "On"/"Off" beside the switch; the full label stays for screen readers.
        ? <label htmlFor={id} className="text-sm font-medium"><span className="sr-only">{label}: </span>{on ? "On" : "Off"}</label>
        : <label htmlFor={id} className="min-w-0 text-sm font-medium">{label}{hint && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{hint}</span>}</label>}
      <S.Root id={id} checked={on} disabled={disabled || pending} onCheckedChange={(v) => start(async () => { setOn(v); const r = await settingAction(settingKey, v); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); })}
        className="relative h-6 w-11 shrink-0 rounded-full bg-foreground/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=checked]:bg-brand-teal">
        <S.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[1.375rem]" />
      </S.Root>
    </div>
  );
}
