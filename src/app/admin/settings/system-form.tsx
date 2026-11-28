"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { settingAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SystemSettingsForm({ values }: { values: { requireOrgVerification: boolean; maxActiveApplicationsPerStudent: number; maintenanceBanner: string } }) {
  const [v, setV] = React.useState(values);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  const save = () => start(async () => {
    for (const [k, val] of Object.entries(v)) { const r = await settingAction(k, val); if (!r.ok) { toast.error(r.error); return; } }
    toast.success("Settings saved"); router.refresh();
  });
  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.requireOrgVerification} onChange={(e) => setV({ ...v, requireOrgVerification: e.target.checked })} /> Companies must be verified before publishing jobs</label>
      <div className="space-y-1"><Label>Max active applications per student</Label><Input type="number" min={1} value={v.maxActiveApplicationsPerStudent} onChange={(e) => setV({ ...v, maxActiveApplicationsPerStudent: Number(e.target.value) })} /></div>
      <div className="space-y-1"><Label>Maintenance banner (shown to all users; empty to hide)</Label><Input value={v.maintenanceBanner} onChange={(e) => setV({ ...v, maintenanceBanner: e.target.value })} /></div>
      <Button loading={pending} onClick={save}>Save settings</Button>
    </div>
  );
}
