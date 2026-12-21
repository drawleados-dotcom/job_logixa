import { StatusBadge, DL } from "@/components/app/page";
import { SettingSwitch } from "@/components/app/setting-switch";
import type { aiOverview } from "@/lib/services/admin-overview";
import { plural } from "@/lib/utils";
import type { aiFeatures } from "./features";

type Feature = ReturnType<typeof aiFeatures>[number];
type Overview = Awaited<ReturnType<typeof aiOverview>>;

/** The rule-based features carry their on/off switch at the top right; the resume assistant keeps its switch in the card. */
const switchInHeader = (f: Feature) => f.id !== "resume";

/**
 * Whether the feature follows rules or uses an AI model, and whether it is on.
 * For a rule-based feature the on/off state is its switch; the resume assistant shows a badge (it may be "Not set up").
 */
export function FeatureBadges({ feature: f, overview: a, canSwitch }: { feature: Feature; overview: Overview; canSwitch: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-3">
      <StatusBadge status="INFO" label={f.kind} />
      {switchInHeader(f)
        ? <SettingSwitch compact settingKey={f.setting} value={f.on} label={f.switchLabel} disabled={!canSwitch} />
        : <StatusBadge status={f.on ? "ACTIVE" : "INACTIVE"} label={f.on ? "On" : !a.configured ? "Not set up" : "Off"} />}
    </div>
  );
}

/** How the feature decides and what data it uses, and what switching it off does. The resume assistant also shows its use and its switch. */
export function FeatureDetails({ feature: f, overview: a, canSwitch }: { feature: Feature; overview: Overview; canSwitch: boolean }) {
  // The resume assistant's switch is its setting alone: without an API key it stays off whatever the switch says.
  const value = f.id === "resume" ? a.toolsOn : f.on;
  return (
    <>
      <DL className="sm:grid-cols-1" items={[["How it decides", f.how], ["Data", f.data], ...(f.id === "resume" ? [["Use in the last 7 days", a.week ? `${plural(a.week, "request")}, ${a.failures} failed` : "None"] as [string, string]] : [])]} />
      <div className="mt-5 border-t pt-4">
        {switchInHeader(f)
          ? <p className="text-sm"><span className="font-medium">{f.switchLabel}</span><span className="mt-0.5 block text-xs text-muted-foreground">{f.offHint}</span></p>
          : <SettingSwitch settingKey={f.setting} value={value} label={f.switchLabel} hint={f.offHint} disabled={!canSwitch} />}
      </div>
    </>
  );
}
