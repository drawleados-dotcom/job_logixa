"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import * as S from "@radix-ui/react-switch";
import type { ActionResult } from "@/lib/action";
import { jobApprovalAction, settingAction } from "@/server/actions/admin";

const Switch = (p: { id: string; checked: boolean; disabled?: boolean; onCheckedChange: (on: boolean) => void }) => (
  <S.Root {...p} className="relative h-6 w-11 shrink-0 rounded-full bg-foreground/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=checked]:bg-brand-teal">
    <S.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[1.375rem]" />
  </S.Root>
);
const SwitchLabel = ({ id, label, hint }: { id: string; label: string; hint?: string }) => (
  <label htmlFor={id} className="min-w-0 text-sm font-medium">{label}{hint && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{hint}</span>}</label>
);

/** A switch in a form with a save button of its own: switching it saves nothing yet. */
export function FormSwitch({ value, onChange, label, hint }: { value: boolean; onChange: (on: boolean) => void; label: string; hint?: string }) {
  const id = React.useId();
  return <div className="flex items-center justify-between gap-4"><SwitchLabel id={id} label={label} hint={hint} /><Switch id={id} checked={value} onCheckedChange={onChange} /></div>;
}

type Look = { value: boolean; label: string; hint?: string; disabled?: boolean; compact?: boolean; onText?: string; offText?: string };

/** A platform setting that is saved as soon as it is switched. */
export const SettingSwitch = ({ settingKey, ...look }: Look & { settingKey: string }) => <SaveSwitch {...look} save={(v) => settingAction(settingKey, v)} />;

/** All employers: whether an employer's new jobs wait for an admin's approval. */
export const JobApprovalSwitch = ({ orgId, ...look }: Look & { orgId: string }) => <SaveSwitch {...look} save={(v) => jobApprovalAction(orgId, v)} />;

function SaveSwitch({ save, value, label, hint, disabled, compact, onText = "On", offText = "Off" }: Look & { save: (on: boolean) => Promise<ActionResult<unknown>> }) {
  const router = useRouter();
  const id = React.useId();
  const [pending, start] = React.useTransition();
  const [on, setOn] = React.useOptimistic(value);
  return (
    <div className={compact ? "flex items-center gap-2" : "flex items-center justify-between gap-4"}>
      {compact
        // Compact: only what it is set to beside the switch; the full label stays for screen readers.
        ? <label htmlFor={id} className="text-sm font-medium"><span className="sr-only">{label}: </span>{on ? onText : offText}</label>
        : <SwitchLabel id={id} label={label} hint={hint} />}
      <Switch id={id} checked={on} disabled={disabled || pending} onCheckedChange={(v) => start(async () => { setOn(v); const r = await save(v); if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error); })} />
    </div>
  );
}
