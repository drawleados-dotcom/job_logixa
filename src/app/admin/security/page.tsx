import { KeyRound, ScrollText, ShieldAlert, UserCog } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { securityOverview } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { plural } from "@/lib/utils";

const LOG = "/admin/audit";
export default async function SecurityAndAudit() {
  const actor = await getActor();
  const s = await securityOverview(actor);
  const admins = actor?.role === "SUPER_ADMIN" ? "/admin/admins" : undefined;
  return (
    <AdminSection
      title="Security & Audit" description="Who has access, what they did, and how accounts and data are protected."
      stats={[
        { label: "Admin Accounts", value: s.accounts, icon: UserCog, href: admins },
        { label: "Security Alerts", value: s.failedCodes, icon: ShieldAlert, tone: s.failedCodes ? "warning" : "default", href: `${LOG}?action=user.mfa_failed`, hint: "Wrong two-factor codes, last 24 hours" },
        { label: "MFA Enabled", value: `${s.mfa}%`, icon: KeyRound, tone: s.mfa === 100 ? "success" : "warning", href: admins, hint: "Of admin accounts" },
        { label: "Audit Events", value: s.events, icon: ScrollText, href: LOG, hint: "Today" },
      ]}
      rowsLink={{ href: LOG, label: "Audit log" }}
      rows={[
        { title: "Admin Login Activity", note: `${plural(s.adminLogins, "sign-in")} in the last 7 days`, href: `${LOG}?action=user.login&view=admins`, action: "Review" },
        { title: "Privilege Changes", note: `${plural(s.roleChanges, "role update")} in the last 30 days`, href: `${LOG}?action=role_changed`, action: "Audit" },
        { title: "Data Access Events", note: `${plural(s.exports, "report")} exported in the last 30 days`, href: `${LOG}?action=report.exported`, action: "Inspect" },
        { title: "Retention Requests", note: s.requests ? `${plural(s.requests, "open request")} to export or delete data` : "No open export or deletion requests", href: "/admin/tickets?category=DATA_REQUEST", action: "Manage" },
      ]}
      insights={[
        { title: "Roles & Permissions", note: "What each role may see and do", href: "/admin/permissions" },
        { title: "MFA for Admins", note: s.mfaRequired ? "Required for every admin" : "Recommended, not required", href: "/admin/settings/platform#security" },
        { title: "Audit Retention", note: `Audit logs are kept; expired sessions, old notices and emails go after ${s.retentionDays} days`, href: "/admin/settings/platform#security" },
      ]}
    />
  );
}
