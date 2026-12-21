import { BadgeCheck, Briefcase, ClipboardList, Users } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { analyticsReport } from "@/lib/services/admin-analytics";
import { parseRange } from "@/lib/services/analytics";
import { AdminSection } from "@/components/app/admin-section";
import { toListIfFiltered } from "@/lib/list-redirect";
import { plural } from "@/lib/utils";

const LIST = "/admin/analytics/report";
export default async function PlatformAnalyticsOverview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await toListIfFiltered(searchParams, LIST);
  const a = await analyticsReport(await requirePortal("SUPER_ADMIN"), parseRange({}, 30), {});
  const hint = "Last 30 days";
  return (
    <AdminSection
      title="Platform Analytics" description="How students, employers and colleges use the platform, and what comes of it."
      stats={[
        { label: "Monthly Active Users", value: a.activeUsers, icon: Users, hint: "Signed in during the last 30 days" },
        { label: "Jobs Published", value: a.employers.jobs, icon: Briefcase, hint, href: `${LIST}#employers` },
        { label: "Applications", value: a.funnel[0]!.value, icon: ClipboardList, hint, href: `${LIST}#funnel` },
        { label: "Offers Recorded", value: a.employers.offers, icon: BadgeCheck, tone: "success", hint, href: "/admin/offers" },
      ]}
      rowsLink={{ href: LIST, label: "Full report" }}
      rows={[
        { title: "Student Engagement", note: "Registrations → active students → applicants", href: "/admin/analytics/students", action: "Analyze" },
        { title: "Employer Conversion", note: "Posted jobs → interviews → offers", href: "/admin/analytics/employers", action: "Analyze" },
        { title: "College Performance", note: "Students, drive registrations and placements", href: "/admin/analytics/colleges", action: "Compare" },
        { title: "Cross-Portal Funnel", note: "Applications to verified placements", href: "/admin/analytics/funnel", action: "Explore" },
      ]}
      insights={[
        { title: "Date Range", note: "7, 30 or 90 days, or your own dates", href: `${LIST}?days=90` },
        { title: "Segment Filters", note: "College, batch and industry", href: LIST },
        { title: "Exports", note: `${plural(4, "report")} as CSV or Excel`, href: "/admin/reports" },
      ]}
    />
  );
}
