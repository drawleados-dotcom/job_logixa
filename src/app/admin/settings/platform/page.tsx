import { requirePortal } from "@/lib/auth/current";
import { env } from "@/lib/env";
import { integrations } from "@/lib/services/integrations";
import { getAllSettings } from "@/lib/services/settings";
import { PageHeader } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SystemSettingsForm } from "../system-form";

export default async function AdminSettings() {
  const [s, actor] = await Promise.all([getAllSettings(), requirePortal("SUPER_ADMIN")]);
  const integrationRows: [string, string][] = [
    ["Database", "MongoDB (replica set)"], ["Auth provider", env.authProvider], ["Storage provider", env.storageProvider],
    ...integrations().map((i): [string, string] => [i.name, i.detail]),
    ["App URL", env.appUrl], ["Cron secret", env.cronSecret ? "set" : "NOT SET"],
  ];
  return (
    <>
      <PageHeader title="Platform settings" back={{ href: "/admin/settings", label: "System Settings" }} description="Platform rules, master data and integrations." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Platform rules</CardTitle></CardHeader><CardContent><SystemSettingsForm values={s} readOnly={actor!.role !== "SUPER_ADMIN"} /></CardContent></Card>
        <Card id="integrations" className="h-fit scroll-mt-24"><CardHeader><CardTitle>Integrations (from environment)</CardTitle></CardHeader><CardContent>
          <dl className="divide-y text-sm">
            {integrationRows.map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-4 py-3 first:pt-0">
                <dt className="shrink-0 text-muted-foreground">{k}</dt>
                <dd className="break-words text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent></Card>
      </div>
    </>
  );
}
