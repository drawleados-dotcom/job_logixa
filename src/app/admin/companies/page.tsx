import { BadgeCheck, Building2, Clock, Flag } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { orgOverview } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { toListIfFiltered } from "@/lib/list-redirect";
import { plural } from "@/lib/utils";
import { orgRow } from "../organizations/org-row";

const LIST = "/admin/companies/all";
export default async function EmployerManagement({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await toListIfFiltered(searchParams, LIST);
  const c = await orgOverview(await requirePortal("SUPER_ADMIN"), "COMPANY");
  return (
    <AdminSection
      title="Employer Management" description="Verify employers, look into flagged ones and manage their recruiters."
      stats={[
        { label: "Employers", value: c.total, icon: Building2, href: LIST },
        { label: "Verified", value: c.verified, icon: BadgeCheck, tone: "success", href: `${LIST}?status=VERIFIED` },
        { label: "Pending", value: c.pending, icon: Clock, tone: c.pending ? "warning" : "default", href: `${LIST}?status=PENDING` },
        { label: "Flagged", value: c.flagged, icon: Flag, tone: c.flagged ? "destructive" : "default", href: `${LIST}?view=flagged`, hint: "Suspended, or with a flagged or removed job" },
      ]}
      rowsLink={{ href: LIST, label: "All employers" }} empty="No employers have registered yet."
      rows={c.rows.map((o) => orgRow(o))}
      insights={[
        { title: "Employer Verification", note: c.pending ? `${plural(c.pending, "business identity", "business identities")} to check` : "Every employer has been checked", href: `${LIST}?status=PENDING` },
        { title: "Recruiter Seats", note: `${plural(c.staff, "recruiter and staff account", "recruiter and staff accounts")}: role assignments`, href: "/admin/recruiters?type=COMPANY" },
        { title: "Job Posting Controls", note: "Approval rules for new jobs", href: "/admin/settings/platform#approvals" },
      ]}
    />
  );
}
