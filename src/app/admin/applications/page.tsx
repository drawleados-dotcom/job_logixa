import { BadgeCheck, CalendarClock, ClipboardList, ListChecks } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { applicationOverview } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { toListIfFiltered } from "@/lib/list-redirect";
import { plural } from "@/lib/utils";

const LIST = "/admin/applications/all";
export default async function ApplicationsAndOffers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await toListIfFiltered(searchParams, LIST);
  const a = await applicationOverview(await requirePortal("SUPER_ADMIN"));
  return (
    <AdminSection
      title="Applications & Offers" description="Follow candidates from application to offer across students, employers and colleges."
      stats={[
        { label: "Applications", value: a.total, icon: ClipboardList, href: LIST },
        { label: "Shortlisted", value: a.shortlisted, icon: ListChecks, href: `${LIST}?stage=SHORTLISTED` },
        { label: "Interviews", value: a.interviews, icon: CalendarClock, hint: "Scheduled from today on" },
        { label: "Offers", value: a.offers, icon: BadgeCheck, tone: "success", href: "/admin/offers" },
      ]}
      rowsLink={{ href: LIST, label: "All applications" }}
      rows={[
        { title: "Cross-Portal Pipeline", note: `Student → employer → college · ${a.active} in progress`, href: LIST, action: "Inspect" },
        { title: "Delayed Applications", note: a.delayed ? `${a.delayed} past the employer's time limit` : "Every application is within its time limit", href: `${LIST}?view=delayed`, action: "Review" },
        { title: "Offer Records", note: a.unverified ? `${plural(a.unverified, "placement")} not yet confirmed by the college` : "Salaries, replies and joining dates", href: "/admin/offers", action: "Audit" },
        { title: "Status Mismatches", note: a.mismatches ? `${plural(a.mismatches, "application")} where stage and offer differ` : "Stages and offers agree", href: `${LIST}?view=mismatch`, action: "Resolve" },
      ]}
      insights={[
        { title: "Status Sync", note: "Every offer and hiring event in the audit log", href: "/admin/audit?action=offer." },
        { title: "Student Consent", note: `${plural(a.open, "student")} can be found by recruiters they haven't applied to`, href: "/admin/students/all?view=open" },
        { title: "Exceptions", note: a.delayed + a.mismatches ? `${a.delayed + a.mismatches} to follow up with employers` : "Nothing to follow up", href: `${LIST}?view=${a.delayed || !a.mismatches ? "delayed" : "mismatch"}` },
      ]}
    />
  );
}
