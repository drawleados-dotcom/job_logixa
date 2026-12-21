import { Bell, FileText, MailWarning, Megaphone } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { communicationsOverview } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { NOTICES } from "@/lib/notices";
import { plural } from "@/lib/utils";

export default async function CommunicationsCenter() {
  const c = await communicationsOverview(await requirePortal("SUPER_ADMIN"));
  const notices = "/admin/communications/notices";
  return (
    <AdminSection
      title="Communications Center" description="Announcements to everyone on the platform, and the wording of automatic notices."
      stats={[
        { label: "Campaigns", value: c.campaigns, icon: Megaphone, href: "/admin/communications/announcements", hint: "Platform announcements" },
        { label: "Notifications Today", value: c.notifications, icon: Bell },
        { label: "Delivery Issues", value: c.failed, icon: MailWarning, tone: c.failed ? "destructive" : "default", href: "/admin/emails?status=FAILED", hint: "Failed emails and SMS, last 7 days" },
        { label: "Templates", value: Object.keys(NOTICES).length, icon: FileText, href: notices, hint: "Notices you can reword" },
      ]}
      rows={[
        { title: NOTICES.job.title, note: "Tells drive students about new jobs", href: `${notices}#job`, action: "Edit" },
        { title: NOTICES.verified.title, note: "Tells a team it has been verified", href: `${notices}#verified`, action: "Edit" },
        { title: NOTICES.drive.title, note: "Tells eligible students about a new drive", href: `${notices}#drive`, action: "Edit" },
        { title: "Incident Announcements", note: "Platform status and news for everyone, or one group", href: "/admin/communications/announcements", action: "Compose" },
      ]}
      insights={[
        { title: "Channels", note: `In-app on · email ${c.email ? "on" : "not set up"} · SMS ${c.sms ? "on" : "not set up"}`, href: "/admin/settings/platform#integrations" },
        { title: "Opt-out Controls", note: `${plural(c.muted, "team member")} turned some notifications off, and their choice is kept` },
        { title: "Delivery Logs", note: `${plural(c.outbox, "email or SMS", "emails and SMS")} today`, href: "/admin/emails" },
      ]}
    />
  );
}
