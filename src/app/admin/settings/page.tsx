import { getActor } from "@/lib/auth/current";
import { env } from "@/lib/env";
import { smsProvider } from "@/lib/sms";
import { getAllSettings } from "@/lib/services/settings";
import { PageHeader, DL } from "@/components/app/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingsPage } from "@/components/app/settings";
import { SystemSettingsForm } from "./system-form";

export default async function AdminSettings() {
  const [s, actor] = await Promise.all([getAllSettings(), getActor()]);
  return (
    <>
      <PageHeader title="System settings" description="Platform rules, master data and integrations." />
      <div className="mb-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card><CardHeader><CardTitle>Platform rules</CardTitle></CardHeader><CardContent><SystemSettingsForm values={s} readOnly={actor!.role !== "SUPER_ADMIN"} /></CardContent></Card>
        <Card className="h-fit"><CardHeader><CardTitle>Integrations (from environment)</CardTitle></CardHeader><CardContent>
          <DL className="sm:grid-cols-1" items={[
            ["Database", "MongoDB (replica set)"], ["Auth provider", env.authProvider], ["Storage provider", env.storageProvider],
            ["Email", env.smtpHost ? `SMTP ${env.smtpHost}` : "Not configured (outbox only)"], ["SMS", smsProvider() === "log" ? "Not configured (outbox only)" : smsProvider()],
            ["Malware scanning", process.env.CLAMAV_HOST ? `ClamAV ${process.env.CLAMAV_HOST}` : "Built-in signature check only"],
            ["App URL", env.appUrl], ["Cron secret", env.cronSecret ? "set" : "NOT SET"],
          ]} />
        </CardContent></Card>
      </div>
      <SettingsPage actor={actor!} />
    </>
  );
}
