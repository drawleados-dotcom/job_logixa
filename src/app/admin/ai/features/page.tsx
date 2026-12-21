import { requirePortal } from "@/lib/auth/current";
import { aiOverview } from "@/lib/services/admin-overview";
import { PageHeader, StatusBadge, DL } from "@/components/app/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingSwitch } from "@/components/app/setting-switch";
import { plural } from "@/lib/utils";
import { aiFeatures } from "./features";

export default async function AiFeatures() {
  const actor = await requirePortal("SUPER_ADMIN");
  const a = await aiOverview(actor);
  return (
    <>
      <PageHeader title="AI features" back={{ href: "/admin/ai", label: "AI Control Center" }} description="How each automated feature works. The ones marked Rules follow fixed, explainable rules; only the one marked AI model uses an AI model." />
      <div className="grid gap-5 lg:grid-cols-2">
        {aiFeatures(a).map((f) => (
          <Card key={f.id} id={f.id} className="scroll-mt-24">
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div><CardTitle>{f.name}</CardTitle><CardDescription className="mt-1">{f.what}</CardDescription></div>
              <div className="flex shrink-0 gap-1.5"><StatusBadge status="INFO" label={f.kind} /><StatusBadge status={f.on ? "ACTIVE" : "INACTIVE"} label={f.on ? "On" : f.id === "resume" && !a.configured ? "Not set up" : "Off"} /></div>
            </CardHeader>
            <CardContent>
              <DL className="sm:grid-cols-1" items={[["How it decides", f.how], ["Data", f.data], ...(f.id === "resume" ? [["Use in the last 7 days", a.week ? `${plural(a.week, "request")}, ${a.failures} failed` : "None"] as [string, string]] : [])]} />
              {f.id === "resume" && (
                <div className="mt-5 border-t pt-4">
                  <SettingSwitch settingKey="aiResumeTools" value={a.toolsOn} label="Offer it to students" hint={a.configured ? "Off hides the AI review button for every student." : "No AI key is set on the server (ANTHROPIC_API_KEY), so students don't see it either way."} disabled={actor?.role !== "SUPER_ADMIN"} />
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
