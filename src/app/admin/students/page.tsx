import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { userStatusAction } from "@/server/actions/admin";
import { AcademicOverride } from "./override";
import { DeleteStudentButton } from "@/components/app/delete-student";
import { getActor } from "@/lib/auth/current";
import { BulkSelect, BulkDeleteBar, SelectAll, RowSelect } from "@/components/app/bulk-delete";

const PAGE = 30;
export default async function AdminStudents({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const where: Prisma.StudentProfileWhereInput = { ...(sp.q ? { user: { OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { email: { contains: sp.q, mode: "insensitive" } }] } } : {}), ...(sp.placement ? { placementStatus: sp.placement as never } : {}) };
  const [rows, total] = await Promise.all([db.studentProfile.findMany({ where, skip: (page - 1) * PAGE, take: PAGE, orderBy: { createdAt: "desc" }, include: { user: true, college: { select: { name: true } }, _count: { select: { applications: true } } } }), db.studentProfile.count({ where })]);
  const isSuper = (await getActor())?.role === "SUPER_ADMIN";
  return (
    <>
      <PageHeader title="Students" description={`${total} student accounts`} />
      <FilterBar action="/admin/students"><FilterInput label="Search" name="q" defaultValue={sp.q} /><FilterSelect label="Placement" name="placement" defaultValue={sp.placement} options={[{ value: "PLACED", label: "Placed" }, { value: "UNPLACED", label: "Unplaced" }]} /></FilterBar>
      <Card><BulkSelect>{isSuper && <BulkDeleteBar kind="user" noun="student" />}<Table><THead><TR>{isSuper && <TH className="w-10"><SelectAll ids={rows.map((s) => s.userId)} /></TH>}<TH>Student</TH><TH>College</TH><TH>Link</TH><TH>Applications</TH><TH>Placement</TH><TH>Academics</TH><TH>Account</TH><TH></TH></TR></THead>
        <TBody>{rows.map((s) => <TR key={s.id}>{isSuper && <TD><RowSelect id={s.userId} label={s.user.name} /></TD>}<TD><div className="font-medium">{s.user.name}</div><div className="text-xs text-muted-foreground">{s.user.email}</div></TD><TD>{s.college?.name ?? "—"}</TD><TD><StatusBadge status={s.collegeLinkStatus} /></TD><TD>{s._count.applications}</TD><TD><StatusBadge status={s.placementStatus} /></TD><TD><span className="text-xs">{s.academicVerifiedAt ? "Verified" : "Not verified"}</span>{isSuper && <AcademicOverride studentId={s.id} verified={!!s.academicVerifiedAt} />}</TD><TD><StatusBadge status={s.user.status} /></TD>
          <TD><div className="flex items-center justify-end gap-1">
            {s.user.status === "SUSPENDED" ? <ActionButton size="sm" variant="outline" action={userStatusAction.bind(null, s.userId, "ACTIVE")}>Reactivate</ActionButton> : <ActionButton size="sm" variant="ghost" className="text-destructive" confirm="Suspend student?" action={userStatusAction.bind(null, s.userId, "SUSPENDED")}>Suspend</ActionButton>}
            <DeleteStudentButton userId={s.userId} name={s.user.name} email={s.user.email} applications={s._count.applications} placed={s.placementStatus === "PLACED"} />
          </div></TD></TR>)}</TBody>
      </Table></BulkSelect><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/students" /></Card>
    </>
  );
}
