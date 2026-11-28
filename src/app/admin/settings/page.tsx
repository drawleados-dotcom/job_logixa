import { getActor } from "@/lib/auth/current";
import { env } from "@/lib/env";
import { getAllSettings } from "@/lib/services/settings";
import { PageHeader } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DL } from "@/components/app/page";
import { SettingsPage } from "@/components/app/settings";
import { SystemSettingsForm } from "./system-form";

export default async function AdminSettings() {
  const s = await getAllSettings();
  return (
    <>
      <PageHeader title="System settings" />
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Platform rules</CardTitle></CardHeader><CardContent><SystemSettingsForm values={s} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Integrations (from environment)</CardTitle></CardHeader><CardContent>
          <DL className="sm:grid-cols-1" items={[["Auth provider", env.authProvider], ["Storage provider", env.storageProvider], ["Email", env.smtpHost ? `SMTP ${env.smtpHost}` : "Not configured (outbox only)"], ["App URL", env.appUrl], ["Cron secret", env.cronSecret ? "set" : "NOT SET"]]} />
        </CardContent></Card>
      </div>
      <SettingsPage actor={(await getActor())!} />
    </>
  );
}
