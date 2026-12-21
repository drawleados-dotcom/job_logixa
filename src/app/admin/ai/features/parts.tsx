import { StatusBadge, DL } from "@/components/app/page";
import { SettingSwitch } from "@/components/app/setting-switch";
import type { aiOverview } from "@/lib/services/admin-overview";
import { plural } from "@/lib/utils";
import type { aiFeatures } from "./features";

type Feature = ReturnType<typeof aiFeatures>[number];
type Overview = Awaited<ReturnType<typeof aiOverview>>;

/** Whether the feature follows rules or uses an AI model, and whether it is on. */
export function FeatureBadges({ feature: f, overview: a }: { feature: Feature; overview: Overview }) {
  return (
    <div className="flex shrink-0 gap-1.5">
      <StatusBadge status="INFO" label={f.kind} />
      <StatusBadge status={f.on ? "ACTIVE" : "INACTIVE"} label={f.on ? "On" : f.id === "resume" && !a.configured ? "Not set up" : "Off"} />
    </div>
  );
}

/** How the feature decides and what data it uses, and its on/off switch. The resume assistant also shows its use. */
export function FeatureDetails({ feature: f, overview: a, canSwitch }: { feature: Feature; overview: Overview; canSwitch: boolean }) {
  // The resume assistant's switch is its setting alone: without an API key it stays off whatever the switch says.
  const value = f.id === "resume" ? a.toolsOn : f.on;
  return (
    <>
      <DL className="sm:grid-cols-1" items={[["How it decides", f.how], ["Data", f.data], ...(f.id === "resume" ? [["Use in the last 7 days", a.week ? `${plural(a.week, "request")}, ${a.failures} failed` : "None"] as [string, string]] : [])]} />
      <div className="mt-5 border-t pt-4">
        <SettingSwitch settingKey={f.setting} value={value} label={f.switchLabel} hint={f.offHint} disabled={!canSwitch} />
      </div>
    </>
  );
}
