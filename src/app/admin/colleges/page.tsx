import { BadgeCheck, Ban, Clock, School } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { orgOverview } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { toListIfFiltered } from "@/lib/list-redirect";
import { plural } from "@/lib/utils";
import { orgRow } from "../organizations/org-row";

const LIST = "/admin/colleges/all";
export default async function CollegeManagement({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await toListIfFiltered(searchParams, LIST);
  const c = await orgOverview(await requirePortal("SUPER_ADMIN"), "COLLEGE");
  return (
    <AdminSection
      title="College Management" description="Verify colleges and keep an eye on their placement teams and students."
      stats={[
        { label: "Registered Colleges", value: c.total, icon: School, href: LIST },
        { label: "Verified", value: c.verified, icon: BadgeCheck, tone: "success", href: `${LIST}?status=VERIFIED` },
        { label: "Pending", value: c.pending, icon: Clock, tone: c.pending ? "warning" : "default", href: `${LIST}?status=PENDING` },
        { label: "Suspended", value: c.suspended, icon: Ban, tone: c.suspended ? "destructive" : "default", href: `${LIST}?status=SUSPENDED` },
      ]}
      rowsLink={{ href: LIST, label: "All colleges" }} empty="No colleges have registered yet."
      rows={c.rows.map(orgRow)}
      insights={[
        { title: "College Onboarding", note: c.pending ? `${plural(c.pending, "college")} to verify` : "Every college has been checked", href: `${LIST}?status=PENDING` },
        { title: "Placement Officers", note: `${plural(c.staff, "staff account")}: roles and access`, href: "/admin/recruiters?type=COLLEGE" },
        { title: "Student Imports", note: "Who imported which students, and when", href: "/admin/audit?action=students_imported" },
        { title: "Institution Names", note: c.names ? `${plural(c.names, "name")} typed by students to check` : "College and university names typed by students", href: "/admin/institutions" },
        { title: "Partnerships", note: `${plural(c.partnerships, "partnership")} between colleges and companies`, href: "/admin/partnerships" },
      ]}
    />
  );
}
