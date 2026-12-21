import { Clock, Plug, ToggleRight, Webhook } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { AdminSection } from "@/components/app/admin-section";
import { getAllSettings, SETTING_DEFAULTS } from "@/lib/services/settings";
import { integrations } from "@/lib/services/integrations";
import { plural } from "@/lib/utils";

const PAGE = "/admin/settings/platform";
export default async function SystemSettings() {
  await requirePortal("SUPER_ADMIN");
  const s = await getAllSettings();
  const services = integrations();
  const connected = services.filter((i) => i.on).length;
  const switches = (Object.keys(SETTING_DEFAULTS) as (keyof typeof SETTING_DEFAULTS)[]).filter((k) => typeof SETTING_DEFAULTS[k] === "boolean");
  return (
    <AdminSection
      title="System Settings" description="Platform rules, time limits and the services the platform is connected to."
      stats={[
        { label: "Integrations", value: connected, icon: Plug, href: `${PAGE}#integrations`, hint: `Connected, of ${services.length}` },
        { label: "Webhooks", value: 0, icon: Webhook, hint: "The platform sends none" },
        { label: "Scheduled Jobs", value: 1, icon: Clock, hint: "Interview and hiring reminders" },
        { label: "Feature Switches", value: switches.filter((k) => s[k]).length, icon: ToggleRight, href: `${PAGE}#approvals`, hint: `On, of ${switches.length}` },
      ]}
      rowsLink={{ href: PAGE, label: "All settings" }}
      rows={[
        { title: "Platform Configuration", note: "Registration, limits, master data and the maintenance banner", href: PAGE, action: "Configure" },
        { title: "Integrations", note: services.filter((i) => i.on).map((i) => i.name).join(", ") || "None connected", href: `${PAGE}#integrations`, action: "View" },
        { title: "SLA Thresholds", note: `Support replies within ${s.supportSlaHours} hours. Employers set their own hiring limits`, href: `${PAGE}#support`, action: "Edit" },
        { title: "Feature Rollouts", note: `${plural(switches.length, "switch", "switches")}: approvals, verification, security and AI`, href: `${PAGE}#approvals`, action: "Manage" },
      ]}
      insights={[
        { title: "Environment", note: process.env.NODE_ENV === "production" ? "Production" : "Development" },
        { title: "Backups", note: "A nightly script on the server keeps 14 days" },
        { title: "API Health", note: "Live check of the app and its database", href: "/api/health" },
        { title: "Your Account", note: "Photo, password, two-factor and sessions", href: "/admin/settings/account" },
      ]}
    />
  );
}
