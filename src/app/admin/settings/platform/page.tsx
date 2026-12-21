import { requirePortal } from "@/lib/auth/current";
import { env } from "@/lib/env";
import { integrations } from "@/lib/services/integrations";
import { getAllSettings } from "@/lib/services/settings";
import { PageHeader, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SystemSettingsForm } from "../system-form";

export default async function AdminSettings() {
  const [s, actor] = await Promise.all([getAllSettings(), requirePortal("SUPER_ADMIN")]);
  return (
    <>
      <PageHeader title="Platform settings" back={{ href: "/admin/settings", label: "System Settings" }} description="Platform rules, master data and integrations." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card><CardHeader><CardTitle>Platform rules</CardTitle></CardHeader><CardContent><SystemSettingsForm values={s} readOnly={actor!.role !== "SUPER_ADMIN"} /></CardContent></Card>
        <Card id="integrations" className="h-fit scroll-mt-24"><CardHeader><CardTitle>Integrations (from environment)</CardTitle></CardHeader><CardContent>
          <DL className="sm:grid-cols-1" items={[
            ["Database", "MongoDB (replica set)"], ["Auth provider", env.authProvider], ["Storage provider", env.storageProvider],
            ...integrations().map((i): [string, string] => [i.name, i.detail]),
            ["App URL", env.appUrl], ["Cron secret", env.cronSecret ? "set" : "NOT SET"],
          ]} />
        </CardContent></Card>
      </div>
    </>
  );
}
