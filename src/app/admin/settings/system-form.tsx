"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { settingAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Settings } from "@/lib/services/settings";

export function SystemSettingsForm({ values, readOnly }: { values: Settings; readOnly?: boolean }) {
  const [v, setV] = React.useState<Settings>(values);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  const set = <K extends keyof Settings>(k: K, val: Settings[K]) => setV((x) => ({ ...x, [k]: val }));
  const save = () => start(async () => {
    for (const [k, val] of Object.entries(v)) {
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
        {check("requireJobApproval", "New job postings need platform approval before going live", "For employers without their own choice in All employers. Re-publishing a paused job does not need approval again.")}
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
        {check("aiMatching", "Student–Job Matching", "Recommends jobs to students and shows how well each fits. Off: students are held to the employer's rules only.")}
        {check("aiReadiness", "Career Readiness", "Profile strength and resume ATS scores for students.")}
        {check("aiBottlenecks", "Hiring Bottleneck Detection", "Shows employers where candidates wait past their recruitment SLAs.")}
      </section>
      <section id="security" className="scroll-mt-24 space-y-3">
        <h3 className="text-sm font-semibold">Security</h3>
        {check("requireMfaForAdmins", "Require two-factor authentication for Super Admins and Platform Admins", "Admins without 2FA are sent to set it up before they can use the admin portal.")}
      </section>
      <div className="space-y-1"><Label>Maintenance banner (shown to all users; empty to hide)</Label><Input value={v.maintenanceBanner} onChange={(e) => set("maintenanceBanner", e.target.value)} /></div>
      {!readOnly && <Button loading={pending} onClick={save}>Save settings</Button>}
      {readOnly && <p className="text-sm text-muted-foreground">Only a Super Admin can change platform settings.</p>}
    </fieldset>
  );
}
