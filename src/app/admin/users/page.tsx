import type { Prisma, UserRole, UserStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { ActionButton } from "@/components/app/action-button";
import { userStatusAction } from "@/server/actions/admin";
import { formatDate } from "@/lib/utils";
import { DeleteStudentButton } from "@/components/app/delete-student";

const PAGE = 30;
export default async function AdminUsers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const where: Prisma.UserWhereInput = { ...(sp.role ? { role: sp.role as UserRole } : {}), ...(sp.status ? { status: sp.status as UserStatus } : {}), ...(sp.q ? { OR: [{ name: { contains: sp.q, mode: "insensitive" } }, { email: { contains: sp.q, mode: "insensitive" } }] } : {}) };
  const [users, total] = await Promise.all([db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { memberships: { include: { org: { select: { name: true } } } } } }), db.user.count({ where })]);
  return (
    <>
      <PageHeader title="Users & permissions" description="Suspend or reactivate any account; suspension revokes all sessions immediately. Student accounts can also be deleted permanently. Super Admins are provisioned via the CLI." />
      <FilterBar action="/admin/users">
        <FilterInput label="Search" name="q" defaultValue={sp.q} />
        <FilterSelect label="Role" name="role" defaultValue={sp.role} options={["STUDENT", "COMPANY", "COLLEGE", "PLATFORM_ADMIN", "SUPER_ADMIN"].map((v) => ({ value: v, label: v.replace("_", " ").toLowerCase() }))} />
        <FilterSelect label="Status" name="status" defaultValue={sp.status} options={["ACTIVE", "INVITED", "SUSPENDED"].map((v) => ({ value: v, label: v.toLowerCase() }))} />
      </FilterBar>
      <Card><Table>
        <THead><TR><TH>User</TH><TH>Role</TH><TH>Organization</TH><TH>Status</TH><TH>Verified</TH><TH>Last login</TH><TH></TH></TR></THead>
        <TBody>{users.map((u) => (
          <TR key={u.id}>
            <TD><div className="font-medium">{u.name}</div><div className="text-xs text-muted-foreground">{u.email}</div></TD>
            <TD>{u.role.replace("_", " ").toLowerCase()}</TD>
            <TD>{u.memberships.map((m) => `${m.org.name} (${m.role.toLowerCase()})`).join(", ") || "—"}</TD>
            <TD><StatusBadge status={u.status} /></TD><TD>{u.emailVerifiedAt ? "Yes" : "No"}</TD><TD>{formatDate(u.lastLoginAt)}</TD>
            <TD><div className="flex items-center justify-end gap-1">
              {!["SUPER_ADMIN", "PLATFORM_ADMIN"].includes(u.role) && (u.status === "SUSPENDED" ? <ActionButton size="sm" variant="outline" action={userStatusAction.bind(null, u.id, "ACTIVE")}>Reactivate</ActionButton> : <ActionButton size="sm" variant="ghost" className="text-destructive" confirm={`Suspend ${u.email}?`} action={userStatusAction.bind(null, u.id, "SUSPENDED")}>Suspend</ActionButton>)}
              {u.role === "STUDENT" && <DeleteStudentButton userId={u.id} name={u.name} email={u.email} />}
            </div></TD>
          </TR>
        ))}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/users" /></Card>
    </>
  );
}
