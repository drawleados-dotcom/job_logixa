import { CheckCircle2, Clock, Flag, TriangleAlert } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { approvalOverview, REVIEW_DAYS } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { plural } from "@/lib/utils";

export default async function ApprovalsAndTrust() {
  const a = await approvalOverview(await requirePortal("SUPER_ADMIN"));
  const waiting = (n: number, one: string, many?: string) => (n ? `${plural(n, one, many)} waiting` : "Nothing waiting");
  return (
    <AdminSection
      title="Approvals & Trust" description="Everything that waits for an admin's decision, in one place."
      stats={[
        { label: "Pending Reviews", value: a.pending, icon: Clock, tone: a.pending ? "warning" : "default" },
        { label: "High Priority", value: a.high, icon: TriangleAlert, tone: a.high ? "destructive" : "default", hint: `Waiting more than ${REVIEW_DAYS} days` },
        { label: "Resolved Today", value: a.resolvedToday, icon: CheckCircle2, tone: "success", href: "/admin/audit?view=decisions" },
        { label: "Escalations", value: a.flagged, icon: Flag, tone: a.flagged ? "destructive" : "default", href: "/admin/jobs/all?moderation=FLAGGED", hint: "Flagged jobs still to settle" },
      ]}
      rows={[
        { title: "College Accreditation Review", note: waiting(a.colleges, "college"), href: "/admin/colleges/all?status=PENDING", action: "Review" },
        { title: "Employer Identity Review", note: waiting(a.companies, "employer"), href: "/admin/companies/all?status=PENDING", action: "Review" },
        { title: "Job Listing Moderation", note: waiting(a.jobs, "posting"), href: "/admin/jobs/all?status=PENDING_APPROVAL", action: "Approve" },
        { title: "Reported Content", note: a.flagged ? `${plural(a.flagged, "flagged job")} to look into` : "No flagged jobs", href: "/admin/jobs/all?moderation=FLAGGED", action: "Investigate" },
        { title: "Institution Names", note: waiting(a.names, "college or university name", "college and university names"), href: "/admin/institutions", action: "Review" },
      ]}
      insights={[
        { title: "Four-Eyes Approval", note: a.fourEyes ? "On: two admins approve each company and college" : "Off: one admin approves a company or college", href: "/admin/settings/platform#approvals" },
        { title: "Decision Log", note: "Who decided what, when and why", href: "/admin/audit?view=decisions" },
        { title: "Appeals", note: `${plural(a.rejected, "rejected organization")} you can approve after another look`, href: "/admin/organizations?status=REJECTED" },
      ]}
    />
  );
}
