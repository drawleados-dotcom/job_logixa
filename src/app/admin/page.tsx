import { Briefcase, Building2, GraduationCap, School, Users } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { commandCenter } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { plural } from "@/lib/utils";

export default async function CommandCenter() {
  const actor = await requirePortal("SUPER_ADMIN");
  const c = await commandCenter(actor);
  const isSuper = actor?.role === "SUPER_ADMIN";
  return (
    <AdminSection
      title="Command Center" description="The whole platform at a glance: who is on it, what is running and what needs you."
      corner={{ label: "All Users", value: c.users, icon: Users, href: "/admin/users" }}
      stats={[
        { label: "Students", value: c.students, icon: GraduationCap, href: "/admin/students" },
        { label: "Colleges", value: c.colleges, pending: c.pendingColleges, icon: School, href: "/admin/colleges" },
        { label: "Employers", value: c.employers, pending: c.pendingEmployers, icon: Building2, href: "/admin/companies" },
        { label: "Open Jobs", value: c.jobs, icon: Briefcase, href: "/admin/jobs" },
      ]}
      rows={[
        { title: "Pending Verifications", note: `${plural(c.pendingColleges, "college")} · ${plural(c.pendingEmployers, "employer")}`, href: "/admin/approvals", action: "Review" },
        { title: "Placement Operations", note: `${plural(c.drivesThisWeek, "drive")} this week`, href: "/admin/drives?view=week", action: "Monitor" },
        { title: "Platform Alerts", note: c.alerts ? `${plural(c.alerts, "alert")} to look at` : "Nothing needs attention", href: "/admin/alerts", action: "Investigate" },
        { title: "Smart Suggestions", note: c.suggestions ? `${plural(c.suggestions, "suggestion")} to keep the platform tidy` : "No suggestions right now", href: "/admin/suggestions", action: "Explore" },
      ]}
      insights={[
        { title: "Platform Health", note: c.alerts ? `Running, with ${plural(c.alerts, "alert")}` : "Running, with no alerts", href: "/admin/alerts" },
        { title: "Active Applications", note: `${plural(c.applications, "candidate")} in progress`, href: "/admin/applications" },
        { title: "Offers Recorded", note: `${plural(c.offers, "offer")} sent by employers`, href: "/admin/offers" },
        ...(isSuper ? [{ title: "Revenue Overview", note: `${plural(c.plans, "paid plan")} active. View billing`, href: "/admin/billing" }] : []),
        { title: "Recent Activity", note: "Who did what, in the audit log", href: "/admin/audit" },
      ]}
    />
  );
}
