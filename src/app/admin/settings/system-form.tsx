"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { settingAction, runRetentionAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Textarea, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Settings } from "@/lib/services/settings";

type Editable = Settings & { masterDegreesText?: string; masterBranchesText?: string };

export function SystemSettingsForm({ values, readOnly }: { values: Settings; readOnly?: boolean }) {
  const [v, setV] = React.useState<Editable>({ ...values, masterDegreesText: values.masterDegrees.join("\n"), masterBranchesText: values.masterBranches.join("\n") });
  const [pending, start] = React.useTransition();
  const router = useRouter();
  const set = <K extends keyof Editable>(k: K, val: Editable[K]) => setV((x) => ({ ...x, [k]: val }));
  const save = () => start(async () => {
    const { masterDegreesText, masterBranchesText, ...rest } = v;
    const payload: Record<string, unknown> = { ...rest, masterDegrees: masterDegreesText, masterBranches: masterBranchesText };
    for (const [k, val] of Object.entries(payload)) {
      if (JSON.stringify(val) === JSON.stringify((values as Record<string, unknown>)[k])) continue;
      const r = await settingAction(k, val);
      if (!r.ok) { toast.error(`${k}: ${r.error}`); return; }
    }
    toast.success("Settings saved"); router.refresh();
  });
  const check = (k: keyof Settings, label: string, hint?: string) => (
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={v[k] as boolean} onChange={(e) => set(k, e.target.checked as never)} disabled={readOnly} /><span>{label}{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</span></label>
  );
  return (
    <fieldset disabled={readOnly || pending} className="space-y-6">
      <section id="approvals" className="scroll-mt-24 space-y-3">
        <h3 className="text-sm font-semibold">Approvals & registration</h3>
        {check("requireOrgVerification", "Employers must be verified before publishing jobs")}
        {check("requireJobApproval", "New job postings need platform approval before going live", "Open decision #3. Re-publishing a paused job does not need approval again.")}
        {check("fourEyesApproval", "Two admins must approve each new company and college", "The second approval has to come from a different admin, so this needs at least two admin accounts.")}
        <div className="space-y-1"><Label>Student registration</Label>
          <NativeSelect value={v.studentRegistrationMode} onChange={(e) => set("studentRegistrationMode", e.target.value)}>
            <option value="OPEN">Open to all students</option>
            <option value="PARTNER_COLLEGES">Only students of partner colleges on Logixa</option>
          </NativeSelect>
        </div>
        {check("requirePhoneVerification", "Students must verify their mobile number (OTP) before completing their profile")}
      </section>
      <section id="support" className="scroll-mt-24 space-y-3">
        <h3 className="text-sm font-semibold">Support & AI</h3>
        <div className="space-y-1 sm:max-w-xs"><Label>First reply to a support ticket within (hours)</Label><Input type="number" min={1} value={v.supportSlaHours} onChange={(e) => set("supportSlaHours", Number(e.target.value))} /></div>
        {check("aiResumeTools", "Offer the AI resume review to students", "Sends the resume's text to Anthropic's Claude, only when the student agrees. Needs an API key on the server.")}
      </section>
      <section id="security" className="scroll-mt-24 space-y-3">
        <h3 className="text-sm font-semibold">Security & data</h3>
        {check("requireMfaForAdmins", "Require two-factor authentication for Super Admins and Platform Admins", "Admins without 2FA are sent to set it up before they can use the admin portal.")}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Max active applications per student</Label><Input type="number" min={1} value={v.maxActiveApplicationsPerStudent} onChange={(e) => set("maxActiveApplicationsPerStudent", Number(e.target.value))} /></div>
          <div className="space-y-1"><Label>Data retention (days)</Label><Input type="number" min={30} value={v.retentionDays} onChange={(e) => set("retentionDays", Number(e.target.value))} /></div>
        </div>
        <p className="text-xs text-muted-foreground">Retention removes expired sessions and tokens, read notifications, delivered email/SMS records and handled contact messages older than this. Business records and audit logs are kept. Runs daily via <code>/api/cron/retention</code>.</p>
        {!readOnly && <Button type="button" variant="outline" size="sm" onClick={() => start(async () => { const r = await runRetentionAction(); if (r.ok) toast.success(r.data.message); else toast.error(r.error); })}>Run retention now</Button>}
      </section>
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Master data</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Degrees / courses (one per line)</Label><Textarea rows={8} value={v.masterDegreesText} onChange={(e) => set("masterDegreesText", e.target.value)} /></div>
          <div className="space-y-1"><Label>Branches / specializations (one per line)</Label><Textarea rows={8} value={v.masterBranchesText} onChange={(e) => set("masterBranchesText", e.target.value)} /><p className="text-xs text-muted-foreground">Students see the branches that belong to their degree. One you add here is offered for every degree; a default one you remove is no longer offered.</p></div>
        </div>
      </section>
      <div className="space-y-1"><Label>Maintenance banner (shown to all users; empty to hide)</Label><Input value={v.maintenanceBanner} onChange={(e) => set("maintenanceBanner", e.target.value)} /></div>
      {!readOnly && <Button loading={pending} onClick={save}>Save settings</Button>}
      {readOnly && <p className="text-sm text-muted-foreground">Only a Super Admin can change platform settings.</p>}
    </fieldset>
  );
}
