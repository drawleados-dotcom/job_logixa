"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { settingAction } from "@/server/actions/admin";
import { FormSwitch } from "@/components/app/setting-switch";
import { SettingsPanel, SettingsTabs } from "@/components/app/settings-tabs";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Settings } from "@/lib/services/settings";

export function SystemSettingsForm({ values, readOnly }: { values: Settings; readOnly?: boolean }) {
  const [v, setV] = React.useState<Settings>(values);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  const set = <K extends keyof Settings>(k: K, val: Settings[K]) => setV((x) => ({ ...x, [k]: val }));
  const changed = (Object.keys(v) as (keyof Settings)[]).filter((k) => JSON.stringify(v[k]) !== JSON.stringify(values[k]));
  const save = () => start(async () => {
    for (const k of changed) {
      const r = await settingAction(k, v[k]);
      if (!r.ok) { toast.error(`${k}: ${r.error}`); return; }
    }
    toast.success("Settings saved"); router.refresh();
  });
  const toggle = (k: keyof Settings, label: string, hint?: string) => <FormSwitch value={v[k] as boolean} onChange={(on) => set(k, on as never)} label={label} hint={hint} />;
  // One form over all the tabs: Save saves every change, whichever tab is showing. The id is what other pages link to.
  const panel = (id: string, children: React.ReactNode) => <SettingsPanel value={id}><fieldset id={id} disabled={readOnly || pending} className="space-y-5">{children}</fieldset></SettingsPanel>;
  return (
    <SettingsTabs wrap tabs={[{ value: "approvals", label: "Approvals" }, { value: "support", label: "Support & AI" }, { value: "security", label: "Security" }, { value: "maintenance", label: "Maintenance" }]}>
      {panel("approvals", <>
        {toggle("requireOrgVerification", "Employers must be verified before publishing jobs")}
        {toggle("requireJobApproval", "New job postings need platform approval before going live", "For employers without their own choice in All employers. Re-publishing a paused job does not need approval again.")}
        {toggle("fourEyesApproval", "Two admins must approve each new company and college", "The second approval has to come from a different admin, so this needs at least two admin accounts.")}
        {toggle("requirePhoneVerification", "Students must verify their mobile number (OTP) before completing their profile")}
        <div className="space-y-1"><Label>Student registration</Label>
          <NativeSelect aria-label="Student registration" value={v.studentRegistrationMode} onChange={(e) => set("studentRegistrationMode", e.target.value)}>
            <option value="OPEN">Open to all students</option>
            <option value="PARTNER_COLLEGES">Only students of partner colleges on Talentsphere</option>
          </NativeSelect>
        </div>
      </>)}
      {panel("support", <>
        {toggle("aiResumeTools", "Offer the AI resume review to students", "Sends the resume's text to Anthropic's Claude, only when the student agrees. Needs an API key on the server.")}
        {toggle("aiMatching", "Student–Job Matching", "Recommends jobs to students and shows how well each fits. Off: students are held to the employer's rules only.")}
        {toggle("aiReadiness", "Career Readiness", "Profile strength and resume ATS scores for students.")}
        {toggle("aiBottlenecks", "Hiring Bottleneck Detection", "Shows employers where candidates wait past their recruitment SLAs.")}
        <div className="space-y-1 sm:max-w-xs"><Label htmlFor="support-hours">First reply to a support ticket within (hours)</Label><Input id="support-hours" type="number" min={1} value={v.supportSlaHours} onChange={(e) => set("supportSlaHours", Number(e.target.value))} /></div>
      </>)}
      {panel("security", toggle("requireMfaForAdmins", "Require two-factor authentication for Super Admins and Platform Admins", "Admins without 2FA are sent to set it up before they can use the admin portal."))}
      {panel("maintenance", <div className="space-y-1"><Label htmlFor="maintenance-banner">Maintenance banner (shown to all users; empty to hide)</Label><Input id="maintenance-banner" value={v.maintenanceBanner} onChange={(e) => set("maintenanceBanner", e.target.value)} /></div>)}
      {readOnly
        ? <p className="mt-6 text-sm text-muted-foreground">Only a Super Admin can change platform settings.</p>
        : <div className="mt-6 flex flex-wrap items-center gap-3 border-t pt-5"><Button loading={pending} onClick={save}>Save settings</Button><p role="status" className="text-sm text-muted-foreground">{changed.length > 0 && !pending && "Unsaved changes"}</p></div>}
    </SettingsTabs>
  );
}
