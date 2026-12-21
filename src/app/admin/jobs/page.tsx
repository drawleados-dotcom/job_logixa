import { Briefcase, Clock, Layers, Megaphone } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { jobOverview } from "@/lib/services/admin-overview";
import { AdminSection, type Row } from "@/components/app/admin-section";
import { toListIfFiltered } from "@/lib/list-redirect";
import { formatDate, plural } from "@/lib/utils";

const LIST = "/admin/jobs/all";
export default async function JobsAndDrives({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await toListIfFiltered(searchParams, LIST);
  const j = await jobOverview(await requirePortal("SUPER_ADMIN"));
  const job = (x: NonNullable<typeof j.newestJob>, action: string, note?: string): Row => ({ title: x.title, note: `${x.org.name} · ${note ?? plural(x._count.applications, "applicant")}`, href: `/admin/jobs/${x.id}`, action });
  const live = [j.newestJob, j.newestInternship].filter((x) => x !== null);
  return (
    <AdminSection
      title="Jobs & Campus Drives" description="Review new postings, moderate live ones and follow campus drives."
      stats={[
        { label: "Live Jobs", value: j.jobs, icon: Briefcase, href: `${LIST}?status=PUBLISHED` },
        { label: "Internships", value: j.internships, icon: Layers, href: `${LIST}?status=PUBLISHED&type=INTERNSHIP` },
        { label: "Active Drives", value: j.drives, icon: Megaphone, href: "/admin/drives?view=active" },
        { label: "Awaiting Approval", value: j.pending, icon: Clock, tone: j.pending ? "warning" : "default", href: `${LIST}?status=PENDING_APPROVAL` },
      ]}
      rowsLink={{ href: LIST, label: "All jobs" }}
      rows={[
        ...(j.oldestPending ? [job(j.oldestPending, "Review", "waiting for approval")] : []),
        ...live.map((x) => job(x, "Moderate")).slice(0, j.oldestPending ? 1 : 2),
        { title: j.drive?.title ?? "Campus Drives", note: j.drive ? `${j.drive.college.name} · ${formatDate(j.drive.driveDate)}` : "No upcoming drives", href: "/admin/drives", action: "Manage" },
        { title: "Expired Listings", note: j.expired ? `${plural(j.expired, "job")} ready to archive` : "Nothing to archive", href: `${LIST}?view=expired`, action: "Archive" },
      ]}
      insights={[
        { title: "Job Quality", note: j.quality ? `${plural(j.quality, "flagged or duplicate job")}` : "No flagged or duplicate jobs", href: `${LIST}?view=quality` },
        { title: "Drive Conflicts", note: j.conflicts ? `${plural(j.conflicts, "drive")} on the same day for one college or company` : "No drives clash", href: "/admin/drives?view=conflicts" },
        { title: "Publishing Rules", note: j.approvalOn ? "New jobs need approval, unless set otherwise per employer" : "New jobs go live without approval, unless set otherwise per employer", href: "/admin/settings/platform#approvals" },
      ]}
    />
  );
}
