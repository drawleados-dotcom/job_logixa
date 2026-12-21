import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, KpiCard } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDate } from "@/lib/utils";

export default async function AdminInternships() {
  await requirePortal("SUPER_ADMIN");
  const [items, by] = await Promise.all([
    db.internshipPlacement.findMany({ orderBy: { updatedAt: "desc" }, take: 200, include: { student: { select: { user: { select: { name: true } } } }, college: { select: { name: true } } } }),
    db.internshipPlacement.groupBy({ by: ["status"], _count: true }),
  ]);
  return (
    <>
      <PageHeader title="Internship monitoring" back={{ href: "/admin/students", label: "Student Management" }} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">{["PENDING_APPROVAL", "APPROVED", "ONGOING", "COMPLETED", "TERMINATED", "REJECTED"].map((s) => <KpiCard key={s} label={s.replace("_", " ").toLowerCase()} value={by.find((b) => b.status === s)?._count ?? 0} />)}</div>
      <Card><Table><THead><TR><TH>Student</TH><TH>Role</TH><TH>Company</TH><TH>College</TH><TH>Progress</TH><TH>Status</TH><TH>Start</TH></TR></THead>
        <TBody>{items.map((i) => <TR key={i.id}><TD>{i.student.user.name}</TD><TD>{i.title}</TD><TD>{i.companyName}</TD><TD>{i.college?.name ?? "—"}</TD><TD>{i.progress}%</TD><TD><StatusBadge status={i.status} /></TD><TD>{formatDate(i.startDate)}</TD></TR>)}</TBody>
      </Table></Card>
    </>
  );
}
