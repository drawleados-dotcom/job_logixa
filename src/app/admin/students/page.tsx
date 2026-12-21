import { BadgeCheck, Flag, GraduationCap, UserCheck } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { studentOverview } from "@/lib/services/admin-overview";
import { AdminSection } from "@/components/app/admin-section";
import { toListIfFiltered } from "@/lib/list-redirect";
import { plural } from "@/lib/utils";

const LIST = "/admin/students/all";
export default async function StudentManagement({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await toListIfFiltered(searchParams, LIST);
  const actor = await requirePortal("SUPER_ADMIN");
  const s = await studentOverview(actor);
  const isSuper = actor?.role === "SUPER_ADMIN";
  return (
    <AdminSection
      title="Student Management" description="Find students, follow their verification and manage access to their accounts."
      stats={[
        { label: "Registered Students", value: s.registered, icon: GraduationCap, href: LIST },
        { label: "Active This Month", value: s.active, icon: UserCheck, tone: "success", hint: "Signed in during the last 30 days" },
        { label: "Verified", value: s.verified, icon: BadgeCheck, tone: "success", href: `${LIST}?view=verified`, hint: "Academics confirmed by their college" },
        { label: "Flagged Records", value: s.flagged, icon: Flag, tone: s.flagged ? "warning" : "default", href: `${LIST}?view=flagged`, hint: "Suspended, or a shared mobile number" },
      ]}
      rowsLink={{ href: LIST, label: "All students" }}
      rows={[
        { title: "Student Search", note: "Find by name, email, roll number, college, batch or skill", href: LIST, action: "Search" },
        { title: "Profile Verification", note: s.awaiting ? `${plural(s.awaiting, "student")} waiting for their college to confirm them` : "Nobody is waiting for their college", href: `${LIST}?view=awaiting`, action: "Review" },
        { title: "Account Access", note: `Suspend, restore or reset access${s.suspended ? ` · ${s.suspended} suspended` : ""}`, href: "/admin/users?role=STUDENT", action: "Manage" },
        ...(isSuper ? [
          { title: "Student Plans", note: "Plans and prices students can choose", href: "/admin/plans?for=STUDENT", action: "Edit" },
          { title: "Resume Templates", note: "Add, edit or delete the designs in the resume builder", href: "/admin/resume-templates", action: "Manage" },
        ] : []),
        { title: "Data Requests", note: s.requests ? `${plural(s.requests, "open request")} to export or delete data` : "No open export or deletion requests", href: "/admin/tickets?category=DATA_REQUEST", action: "Open" },
      ]}
      insights={[
        { title: "Duplicate Detection", note: s.duplicates ? `${plural(s.duplicates, "account")} sharing a mobile number` : "No two accounts share a mobile number", href: `${LIST}?view=duplicates` },
        { title: "Consent Status", note: `${s.open} of ${s.registered} let recruiters find their profile`, href: `${LIST}?view=open` },
        { title: "Bulk Operations", note: "Colleges import their students from a CSV file. See the log", href: "/admin/audit?action=students_imported" },
        { title: "Internships", note: "Follow the internships students are doing", href: "/admin/internships" },
      ]}
    />
  );
}
